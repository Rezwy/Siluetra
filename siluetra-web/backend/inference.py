"""BiRefNet CPU mask inference with aspect-ratio letterboxing and alpha refinement.

Key enhancements:
1. Letterbox Padding: Preserves true aspect ratios (16:9, portrait, square) without squashing.
2. Alpha Contrast & Noise-Floor Cutoff: Eliminates semitransparent background haze with smoothstep curves.
3. Connected Component Filter: Removes small isolated noise / watermark islands while keeping main subjects safe.
"""
import numpy as np
from PIL import Image

try:
    from scipy.ndimage import label
    HAVE_SCIPY = True
except ImportError:
    HAVE_SCIPY = False


def refine_alpha(
    coverage: np.ndarray,
    low_thresh: float = 0.18,
    high_thresh: float = 0.88,
) -> np.ndarray:
    """Membersihkan kabut probabilitas rendah (noise floor) dan mengunci area solid subjek.
    
    Menggunakan kurva smoothstep (Hermite interpolation) agar anti-aliasing pada helai
    rambut atau kontur tepi tetap halus tanpa transisi kasar (hard jagged edges).
    """
    # 1. Pemotongan noise & penajaman kontras alpha
    stretched = np.clip((coverage - low_thresh) / (high_thresh - low_thresh), 0.0, 1.0)
    
    # 2. Kurva smoothstep: 3*x^2 - 2*x^3
    alpha = stretched * stretched * (3.0 - 2.0 * stretched)
    
    # 3. Hapus pulau artefak kecil terpisah (watermark/logo TV/stray noise)
    if HAVE_SCIPY:
        binary = alpha > 0.15
        labeled, num_features = label(binary)
        if num_features > 1:
            counts = np.bincount(labeled.ravel())
            if len(counts) > 1:
                # Label 0 adalah latar belakang
                largest_area = np.max(counts[1:])
                # Ambang batas aman: buang pulau terpencil yang < 0.5% ukuran objek utama
                # Nilai 0.005 menjaga objek produk ganda (misal sepasang sepatu/aksesori) tetap aman
                min_keep_area = max(40, largest_area * 0.005)
                for lab in range(1, num_features + 1):
                    if counts[lab] < min_keep_area:
                        alpha[labeled == lab] = 0.0

    return alpha


def predict_mask(image: Image.Image, session) -> Image.Image:
    orig_w, orig_h = image.size
    
    # 1. Letterbox Scaling: Pertahankan rasio aspek asli (hindari gambar penyok/squashed)
    scale = 1024.0 / max(orig_w, orig_h)
    new_w = min(1024, max(1, round(orig_w * scale)))
    new_h = min(1024, max(1, round(orig_h * scale)))
    
    resized = image.convert("RGB").resize((new_w, new_h), Image.Resampling.LANCZOS)
    
    # Buat kanvas 1024x1024 dengan padding abu-abu netral (128, 128, 128)
    canvas = Image.new("RGB", (1024, 1024), (128, 128, 128))
    pad_left = (1024 - new_w) // 2
    pad_top = (1024 - new_h) // 2
    canvas.paste(resized, (pad_left, pad_top))
    
    # 2. Normalisasi standar ImageNet secara ter-vektorisasi
    pixels = np.array(canvas, dtype=np.float32) / 255.0
    mean = np.array([0.485, 0.456, 0.406], dtype=np.float32)
    std = np.array([0.229, 0.224, 0.225], dtype=np.float32)
    normalized = (pixels - mean) / std
    
    tensor = np.expand_dims(normalized.transpose((2, 0, 1)), 0).astype(np.float32)
    input_name = session.get_inputs()[0].name
    
    # 3. Eksekusi inferensi ONNX
    raw_output = session.run(None, {input_name: tensor})[0]
    logits = np.squeeze(raw_output)
    if logits.ndim == 3:
        logits = logits[0]
        
    # 4. Stabilisasi numerik sigmoid
    logits = np.clip(logits, -20.0, 20.0)
    coverage = 1.0 / (1.0 + np.exp(-logits))
    
    if not np.isfinite(coverage).all():
        raise ValueError("Model returned non-finite coverage")
        
    # 5. Unpad: Potong kembali masker dari area kanvas letterbox
    unpadded_coverage = coverage[pad_top : pad_top + new_h, pad_left : pad_left + new_w]
    
    # 6. Post-processing: Lenyapkan kabut dan tajamkan masker
    refined_coverage = refine_alpha(unpadded_coverage)
    
    # 7. Konversi ke mask 8-bit dan kembalikan ke dimensi asli
    mask = Image.fromarray((np.clip(refined_coverage, 0.0, 1.0) * 255.0).astype(np.uint8))
    return mask.resize((orig_w, orig_h), Image.Resampling.LANCZOS)
