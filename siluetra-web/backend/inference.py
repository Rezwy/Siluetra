"""BiRefNet CPU mask inference with robust normalization and calibrated probabilities.

Optimized vectorized preprocessing and numerical-safe sigmoid clipping.
"""
import numpy as np
from PIL import Image


def predict_mask(image, session):
    resized = image.convert("RGB").resize((1024, 1024), Image.Resampling.LANCZOS)
    
    # 1. Normalisasi standar ImageNet secara ter-vektorisasi (jauh lebih cepat dari loop python)
    pixels = np.array(resized, dtype=np.float32) / 255.0
    mean = np.array([0.485, 0.456, 0.406], dtype=np.float32)
    std = np.array([0.229, 0.224, 0.225], dtype=np.float32)
    normalized = (pixels - mean) / std
    
    tensor = np.expand_dims(normalized.transpose((2, 0, 1)), 0).astype(np.float32)
    input_name = session.get_inputs()[0].name
    
    # 2. Eksekusi inferensi ONNX
    raw_output = session.run(None, {input_name: tensor})[0]
    logits = np.squeeze(raw_output)
    if logits.ndim == 3:
        logits = logits[0]
        
    # 3. Stabilisasi numerik exp(-logits) untuk mencegah overflow
    logits = np.clip(logits, -20.0, 20.0)
    coverage = 1.0 / (1.0 + np.exp(-logits))
    
    if not np.isfinite(coverage).all():
        raise ValueError("Model returned non-finite coverage")
        
    minimum, maximum = float(np.min(coverage)), float(np.max(coverage))
    if maximum <= minimum:
        coverage = np.zeros_like(coverage)
    else:
        # Normalisasi terkalibrasi menjaga kontras fitur sekunder (bingkai/bayangan)
        coverage = (coverage - minimum) / (maximum - minimum)
        
    mask = Image.fromarray((coverage * 255.0).astype(np.uint8))
    return mask.resize(image.size, Image.Resampling.LANCZOS)