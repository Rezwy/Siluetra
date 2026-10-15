"""BiRefNet CPU mask inference without importing rembg's matting/JIT stack.

Pre/postprocessing follows rembg 2.0.85 (MIT); see third_party/rembg-LICENSE.txt.
Keep float64 normalization followed by float32 conversion to match the reference.
"""
import numpy as np
from PIL import Image


def predict_mask(image, session):
    resized = image.convert("RGB").resize((1024, 1024), Image.Resampling.LANCZOS)
    pixels = np.array(resized)
    pixels = pixels / max(np.max(pixels), 1e-6)
    normalized = np.zeros((1024, 1024, 3))
    for channel, (mean, std) in enumerate(zip((.485, .456, .406), (.229, .224, .225))):
        normalized[:, :, channel] = (pixels[:, :, channel] - mean) / std
    tensor = np.expand_dims(normalized.transpose((2, 0, 1)), 0).astype(np.float32)
    logits = session.run(None, {session.get_inputs()[0].name: tensor})[0][:, 0, :, :]
    coverage = 1 / (1 + np.exp(-logits))
    minimum, maximum = np.min(coverage), np.max(coverage)
    if not np.isfinite(coverage).all():
        raise ValueError("Model returned non-finite coverage")
    if maximum <= minimum:
        coverage = np.zeros_like(coverage)
    else:
        coverage = (coverage - minimum) / (maximum - minimum)
    mask = Image.fromarray((np.squeeze(coverage) * 255).astype("uint8"))
    return mask.resize(image.size, Image.Resampling.LANCZOS)
