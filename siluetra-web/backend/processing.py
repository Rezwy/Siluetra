"""Image contract shared by the Modal endpoint and local contract tests."""

import base64
import binascii
from io import BytesIO

from PIL import Image, UnidentifiedImageError

MAX_BODY_BYTES = 3 * 1024 * 1024
MAX_DIMENSION = 1024


def decode_input(payload: object) -> Image.Image:
    if not isinstance(payload, dict):
        raise ValueError("Expected an object containing image_base64.")
    encoded = payload.get("image_base64")
    if not isinstance(encoded, str) or not encoded or len(encoded) > MAX_BODY_BYTES:
        raise ValueError("Invalid image_base64.")
    try:
        raw = base64.b64decode(encoded, validate=True)
    except (ValueError, binascii.Error) as exc:
        raise ValueError("Invalid base64 image.") from exc
    try:
        with Image.open(BytesIO(raw)) as image:
            if image.format != "JPEG":
                raise ValueError("Only downscaled JPEG input is accepted.")
            if not (1 <= image.width <= MAX_DIMENSION and 1 <= image.height <= MAX_DIMENSION):
                raise ValueError("Input dimensions must not exceed 1024 pixels.")
            image.load()
            return image.convert("RGB")
    except (UnidentifiedImageError, OSError, Image.DecompressionBombError) as exc:
        raise ValueError("Image cannot be decoded.") from exc


def encode_mask(mask: Image.Image, size: tuple[int, int]) -> dict:
    if mask.size != size:
        raise ValueError("Model returned an unexpected mask size.")
    output = BytesIO()
    mask.convert("L").save(output, format="PNG")
    return {
        "status": "success",
        "mask_base64": base64.b64encode(output.getvalue()).decode("ascii"),
        "mask_mime": "image/png",
        "mask_channel": "luminance",
    }
