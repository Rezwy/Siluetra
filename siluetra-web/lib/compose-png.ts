import { applyAlphaMask } from "./alpha-mask";
import { assertImageSize, stripeRegions } from "./image-limits";

/** Keep only two narrow RGBA arrays alive, rather than two full-size pixel buffers. */
export async function composePng(original: HTMLImageElement, mask: HTMLImageElement, signal: AbortSignal): Promise<Blob> {
  const width = original.naturalWidth, height = original.naturalHeight;
  assertImageSize(width, height);
  const output = document.createElement("canvas");
  const strip = document.createElement("canvas");
  output.width = width; output.height = height;
  strip.width = width; strip.height = Math.min(128, height);
  try {
    const ctx = output.getContext("2d", { willReadFrequently: true });
    const maskCtx = strip.getContext("2d", { willReadFrequently: true });
    if (!ctx || !maskCtx) throw new Error("Canvas tidak tersedia.");
    ctx.drawImage(original, 0, 0);
    for (const region of stripeRegions(width, height)) {
      signal.throwIfAborted();
      maskCtx.clearRect(0, 0, strip.width, strip.height);
      // Draw the entire scaled mask with an offset, avoiding seams from per-strip resampling.
      maskCtx.drawImage(mask, 0, -region.y, width, height);
      const pixels = ctx.getImageData(0, region.y, width, region.height);
      const coverage = maskCtx.getImageData(0, 0, width, region.height);
      applyAlphaMask(pixels.data, coverage.data);
      ctx.putImageData(pixels, 0, region.y);
      // Allow input/cancellation and rendering between strips, including background tabs.
      await new Promise<void>(resolve => setTimeout(resolve, 0));
    }
    signal.throwIfAborted();
    return await new Promise<Blob>((resolve, reject) => output.toBlob(blob => blob ? resolve(blob) : reject(new Error("Gagal membuat PNG. Coba gambar yang lebih kecil.")), "image/png"));
  } finally {
    output.width = output.height = strip.width = strip.height = 1;
  }
}
