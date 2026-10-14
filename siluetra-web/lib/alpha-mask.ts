/** A grayscale mask: white preserves coverage, black removes it. Keep source transparency. */
export function applyAlphaMask(original: Uint8ClampedArray, mask: Uint8ClampedArray) {
  if (original.length !== mask.length || original.length % 4 !== 0) {
    throw new Error("Ukuran mask tidak cocok dengan gambar asli.");
  }
  for (let i = 0; i < original.length; i += 4) {
    original[i + 3] = Math.round(original[i + 3] * mask[i] / 255);
  }
}
