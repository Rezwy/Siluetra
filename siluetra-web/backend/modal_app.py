"""Deploy from the repository root: python -m modal deploy backend/modal_app.py."""

import json
import logging
import os
import time
import uuid
import hashlib
from pathlib import Path
from urllib.request import urlopen

import modal
from fastapi import Request
from fastapi.responses import JSONResponse

MODEL_NAME = os.getenv("SILUETRA_MODEL_NAME", "birefnet-general")
APP_NAME = os.getenv("SILUETRA_MODAL_APP", "siluetra-background-remover")
if MODEL_NAME not in {"birefnet-general", "birefnet-general-lite"}:
    raise ValueError("Unsupported Siluetra model")


def download_model(model_name):
    # Upstream rembg 2.0.85 checksums, plus HTTPS transport. No runtime download.
    models = {
        "birefnet-general": ("BiRefNet-general-epoch_244.onnx", "7a35a0141cbbc80de11d9c9a28f52697"),
        "birefnet-general-lite": ("BiRefNet-general-bb_swin_v1_tiny-epoch_232.onnx", "4fab47adc4ff364be1713e97b7e66334"),
    }
    asset, expected = models[model_name]
    directory = Path("/opt/siluetra")
    directory.mkdir(exist_ok=True)
    digest = hashlib.md5()
    with urlopen(f"https://github.com/danielgatis/rembg/releases/download/v0.0.0/{asset}", timeout=120) as response, (directory / f"{model_name}.onnx").open("wb") as output:
        while chunk := response.read(1024 * 1024):
            output.write(chunk)
            digest.update(chunk)
    if digest.hexdigest() != expected:
        raise ValueError("Model checksum mismatch")


image = (
    modal.Image.debian_slim(python_version="3.12")
    .pip_install("onnxruntime==1.31.0", "numpy==2.5.4", "scipy==1.15.2", "fastapi==0.143.0", "Pillow==12.3.0")
    .env({"OMP_NUM_THREADS": "4", "SILUETRA_MODEL_NAME": MODEL_NAME, "SILUETRA_MODAL_APP": APP_NAME})
    .run_function(download_model, kwargs={"model_name": MODEL_NAME})
    .add_local_file("backend/third_party/rembg-LICENSE.txt", "/opt/siluetra/rembg-LICENSE.txt", copy=True)
    .add_local_python_source("backend")
)
app = modal.App(APP_NAME, image=image)
logger = logging.getLogger(__name__)


@app.cls(cpu=4, memory=16384, min_containers=0, max_containers=1, scaledown_window=60, timeout=120, startup_timeout=600)
class BackgroundRemover:
    @modal.enter()
    def load_model(self):
        import onnxruntime as ort
        import numpy as np

        started = time.perf_counter()
        options = ort.SessionOptions()
        
        # 1. Threading optimal untuk 4 vCPU: Hindari thread oversubscription
        options.intra_op_num_threads = 4
        options.inter_op_num_threads = 1
        options.execution_mode = ort.ExecutionMode.ORT_SEQUENTIAL
        
        # 2. Aktifkan seluruh optimasi graf ONNX (constant folding, operator fusions)
        options.graph_optimization_level = ort.GraphOptimizationLevel.ORT_ENABLE_ALL
        options.enable_cpu_mem_arena = True
        
        self.session = ort.InferenceSession(
            f"/opt/siluetra/{MODEL_NAME}.onnx",
            sess_options=options,
            providers=["CPUExecutionProvider"]
        )
        
        # 3. Warm-up inference: Hilangkan delay alokasi memori pada permintaan pengguna pertama
        try:
            input_name = self.session.get_inputs()[0].name
            dummy_tensor = np.zeros((1, 3, 1024, 1024), dtype=np.float32)
            self.session.run(None, {input_name: dummy_tensor})
        except Exception as e:
            logger.warning("Warm-up inference skipped: %s", e)

        self.load_ms = round((time.perf_counter() - started) * 1000)

    @modal.enter()
    def reset_instance_state(self):
        self.instance_id = uuid.uuid4().hex[:12]
        self.invocations = 0

    @modal.fastapi_endpoint(method="POST", requires_proxy_auth=True)
    async def process(self, request: Request):
        from backend.processing import MAX_BODY_BYTES, decode_input, encode_mask
        from backend.inference import predict_mask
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
            started = time.perf_counter()
            mask = await run_in_threadpool(predict_mask, original, self.session)
            inference_ms = round((time.perf_counter() - started) * 1000)
            self.invocations += 1
            logger.info("inference_complete instance=%s invocation=%d inference_ms=%d model_load_ms=%d", self.instance_id, self.invocations, inference_ms, self.load_ms)
            return JSONResponse(encode_mask(mask, original.size), headers={
                "Cache-Control": "no-store",
                "Server-Timing": f"inference;dur={inference_ms}",
                "X-Siluetra-Instance": self.instance_id,
                "X-Siluetra-Invocation": str(self.invocations),
                "X-Siluetra-Model-Load-Ms": str(self.load_ms),
                "X-Siluetra-Model": MODEL_NAME,
            })
        except Exception:
            logger.exception("Background removal failed")
            return JSONResponse({"status": "error", "message": "Image processing failed."}, status_code=500)