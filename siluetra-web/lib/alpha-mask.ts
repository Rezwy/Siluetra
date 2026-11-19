/** Piksel dengan alpha di atas ini dianggap solid dan menjadi sumber warna subjek. */
export const DEFRINGE_SOLID_ALPHA = 240;

/** A grayscale mask: white preserves coverage, black removes it. Keep source transparency. */
export function applyAlphaMask(original: Uint8ClampedArray, mask: Uint8ClampedArray) {
  if (original.length !== mask.length || original.length % 4 !== 0) {
    throw new Error("Ukuran mask tidak cocok dengan gambar asli.");
  }
  for (let i = 0; i < original.length; i += 4) {
    original[i + 3] = Math.round(original[i + 3] * mask[i] / 255);
  }
}

/**
 * Colour decontamination: semi-transparent edge pixels still carry the old background colour.
 * Replace their RGB with a distance-weighted average of nearby solid pixels (`alpha >= 240`).
 */
export function defringeRgba(
  src: Uint8ClampedArray,
  dst: Uint8ClampedArray,
  width: number,
  rowsIn: number,
  offset: number,
  rowsOut: number,
  radius: number,
) {
  dst.set(src.subarray(offset * width * 4, (offset + rowsOut) * width * 4));
  if (radius <= 0) return;

  const step = radius > 4 ? 2 : 1;
  for (let y = 0; y < rowsOut; y++) {
    const sourceY = y + offset;
    for (let x = 0; x < width; x++) {
      const i = (y * width + x) * 4;
      const alpha = dst[i + 3];
      if (alpha === 0 || alpha >= DEFRINGE_SOLID_ALPHA) continue;

      let sumR = 0;
      let sumG = 0;
      let sumB = 0;
      let sumW = 0;
      for (let dy = -radius; dy <= radius; dy += step) {
        const yy = sourceY + dy;
        if (yy < 0 || yy >= rowsIn) continue;
        const rowBase = yy * width;
        for (let dx = -radius; dx <= radius; dx += step) {
          const xx = x + dx;
          if (xx < 0 || xx >= width) continue;
          const j = (rowBase + xx) * 4;
          if (src[j + 3] < DEFRINGE_SOLID_ALPHA) continue;
          const weight = 1 / (1 + dx * dx + dy * dy);
          sumR += src[j] * weight;
          sumG += src[j + 1] * weight;
          sumB += src[j + 2] * weight;
          sumW += weight;
        }
      }
      if (sumW === 0) continue;

      // Semakin transparan, semakin kuat warna latar menodai piksel ini.
      const blend = Math.min(1, (1 - alpha / 255) * 1.6 + 0.1);
      dst[i] = Math.round(dst[i] + (sumR / sumW - dst[i]) * blend);
      dst[i + 1] = Math.round(dst[i + 1] + (sumG / sumW - dst[i + 1]) * blend);
      dst[i + 2] = Math.round(dst[i + 2] + (sumB / sumW - dst[i + 2]) * blend);
    }
  }
}
