"""Deploy from the repository root: python -m modal deploy backend/modal_app.py."""

import json
import logging

import modal
from fastapi import Request
from fastapi.responses import JSONResponse

MODEL_NAME = "birefnet-general"


def download_model():
    # Bake verified model weights into the image; no download on each request.
    from rembg.sessions.birefnet_general import BiRefNetSessionGeneral

    BiRefNetSessionGeneral.download_models()


image = (
    modal.Image.debian_slim(python_version="3.12")
    .apt_install("libgl1", "libglib2.0-0")
    .pip_install("rembg[cpu]==2.0.85", "fastapi==0.143.0", "Pillow==12.3.0")
    .env({"OMP_NUM_THREADS": "4"})
    .run_function(download_model)
    .add_local_python_source("backend")
)
app = modal.App("siluetra-background-remover", image=image)
logger = logging.getLogger(__name__)


@app.cls(cpu=4, memory=16384, min_containers=0, max_containers=1, scaledown_window=60, timeout=120, startup_timeout=600)
class BackgroundRemover:
    @modal.enter()
    def load_model(self):
        from rembg import new_session

        self.session = new_session(MODEL_NAME, providers=["CPUExecutionProvider"])

    @modal.fastapi_endpoint(method="POST", requires_proxy_auth=True)
    async def process(self, request: Request):
        from backend.processing import MAX_BODY_BYTES, decode_input, encode_mask
        from rembg import remove
        from starlette.concurrency import run_in_threadpool

        chunks = bytearray()
        async for chunk in request.stream():
            chunks.extend(chunk)
            if len(chunks) > MAX_BODY_BYTES:
                return JSONResponse({"status": "error", "message": "Request too large."}, status_code=413)
        try:
            original = decode_input(json.loads(chunks))
        except (ValueError, UnicodeDecodeError):
            return JSONResponse({"status": "error", "message": "Invalid image input."}, status_code=400)

        try:
            # Return soft grayscale coverage, not a thresholded silhouette or lossy WEBP.
            mask = await run_in_threadpool(remove, original, session=self.session, only_mask=True)
            return JSONResponse(encode_mask(mask, original.size), headers={"Cache-Control": "no-store"})
        except Exception:
            logger.exception("Background removal failed")  # Never log image payloads.
            return JSONResponse({"status": "error", "message": "Image processing failed."}, status_code=500)
