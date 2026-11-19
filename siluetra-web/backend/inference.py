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


# Penyesuaian adaptif untuk piksel bermirip warna latar belakang yang masih ragu.
BG_LOW_THRESH = 0.55      # ambang bawah efektif bagi piksel yang warnanya sama dengan latar
BG_COLOR_NEAR = 14.0      # jarak RGB <= ini dianggap identik dengan warna latar
BG_COLOR_FAR = 52.0       # jarak RGB >= ini dianggap bukan warna latar
BG_FG_OVERLAP_LIMIT = 0.35  # jika subjek yakin sudah banyak berwarna latar, nonaktifkan adaptasi


def _dominant_colors(pixels: np.ndarray, min_fraction: float, min_count: int, limit: int = 6) -> np.ndarray:
    """Warna dominan (rata-rata per bin kuantisasi 16 level) dari kumpulan piksel RGB uint8."""
    total = pixels.shape[0]
    if total < min_count:
        return np.empty((0, 3), dtype=np.float32)
    if total > 200_000:
        pixels = pixels[:: total // 200_000 + 1]
        total = pixels.shape[0]
    quantized = pixels >> 4
    keys = (quantized[:, 0].astype(np.int32) << 8) | (quantized[:, 1].astype(np.int32) << 4) | quantized[:, 2].astype(np.int32)
    _, inverse, counts = np.unique(keys, return_inverse=True, return_counts=True)
    inverse = inverse.ravel()
    order = np.argsort(counts)[::-1][:limit]
    colors = []
    for index in order:
        if counts[index] < max(min_count, min_fraction * total):
            break
        colors.append(pixels[inverse == index].mean(axis=0))
    if not colors:
        return np.empty((0, 3), dtype=np.float32)
    return np.asarray(colors, dtype=np.float32)


def background_colors(reference: np.ndarray, coverage: np.ndarray) -> np.ndarray:
    """Perkirakan warna latar dari piksel yang diyakini latar oleh model (termasuk tepi gambar)."""
    height, width = coverage.shape
    border = max(2, round(min(height, width) * 0.01))
    ring = np.zeros((height, width), dtype=bool)
    ring[:border, :] = True
    ring[-border:, :] = True
    ring[:, :border] = True
    ring[:, -border:] = True

    confident = _dominant_colors(reference[coverage < 0.1], min_fraction=0.05, min_count=200)
    edge = _dominant_colors(reference[ring & (coverage < 0.5)], min_fraction=0.02, min_count=30)
    return np.concatenate([confident, edge], axis=0)


def background_similarity(reference: np.ndarray, coverage: np.ndarray) -> np.ndarray | None:
    """Peta 0..1 seberapa mirip tiap piksel dengan warna latar; None jika adaptasi tidak aman."""
    if reference.ndim != 3 or reference.shape[2] != 3 or reference.shape[:2] != coverage.shape:
        return None
    colors = background_colors(reference, coverage)
    if colors.shape[0] == 0:
        return None

    rgb = reference.astype(np.float32)
    nearest = np.full(coverage.shape, np.inf, dtype=np.float32)
    for color in colors:
        distance = np.sqrt(((rgb - color) ** 2).sum(axis=2))
        np.minimum(nearest, distance, out=nearest)
    similarity = np.clip((BG_COLOR_FAR - nearest) / (BG_COLOR_FAR - BG_COLOR_NEAR), 0.0, 1.0)

    # Subjek putih di latar putih tidak bisa dibedakan lewat warna: jangan mengikis subjek.
    solid = coverage > 0.9
    if solid.sum() >= 50:
        overlap = float((similarity[solid] > 0.5).mean())
        similarity = similarity * (1.0 - min(1.0, overlap / BG_FG_OVERLAP_LIMIT))
    return similarity.astype(np.float32)


def refine_alpha(
    coverage: np.ndarray,
    low_thresh: float = 0.18,
    high_thresh: float = 0.88,
    reference: np.ndarray | None = None,
) -> np.ndarray:
    """Membersihkan kabut probabilitas rendah (noise floor) dan mengunci area solid subjek.
    
    Menggunakan kurva smoothstep (Hermite interpolation) agar anti-aliasing pada helai
    rambut atau kontur tepi tetap halus tanpa transisi kasar (hard jagged edges).

    Jika ``reference`` (RGB uint8, bentuk sama dengan ``coverage``) diberikan, ambang bawah
    dinaikkan secara adaptif untuk piksel yang warnanya mirip latar belakang dan model
    kurang yakin (mis. patch langit/putih yang terjepit di antara objek).
    """
    # 1. Pemotongan noise & penajaman kontras alpha
    if coverage.size == 0 or float(np.max(coverage)) <= float(np.min(coverage)):
        return np.zeros_like(coverage, dtype=np.float32)

    low: float | np.ndarray = low_thresh
    if reference is not None:
        similarity = background_similarity(reference, coverage)
        if similarity is not None:
            low = low_thresh + (BG_LOW_THRESH - low_thresh) * similarity
    stretched = np.clip((coverage - low) / np.maximum(high_thresh - low, 1e-6), 0.0, 1.0)
    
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
    
    # 6. Post-processing: Lenyapkan kabut dan tajamkan masker (adaptif terhadap warna latar)
    refined_coverage = refine_alpha(unpadded_coverage, reference=np.asarray(resized, dtype=np.uint8))
    
    # 7. Konversi ke mask 8-bit dan kembalikan ke dimensi asli
    mask = Image.fromarray((np.clip(refined_coverage, 0.0, 1.0) * 255.0).astype(np.uint8))
    return mask.resize((orig_w, orig_h), Image.Resampling.LANCZOS)
