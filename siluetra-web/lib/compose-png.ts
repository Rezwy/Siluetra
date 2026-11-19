import { applyAlphaMask, defringeRgba } from "./alpha-mask";
import { assertImageSize, stripeRegions } from "./image-limits";

type ChromaType = "green" | "blue" | "none";

const STRIPE_CHUNK_HEIGHT = 512;

function defringeRadius(width: number, height: number) {
  return Math.min(8, Math.max(2, Math.round(Math.max(width, height) / 350)));
}

function defringeStripe(source: ImageData, width: number, offset: number, rowsOut: number, radius: number): ImageData {
  const out = new ImageData(width, rowsOut);
  defringeRgba(source.data, out.data, width, source.height, offset, rowsOut, radius);
  return out;
}

function detectChromaBackground(img: HTMLImageElement): ChromaType {
  const thumb = document.createElement("canvas");
  thumb.width = 32;
  thumb.height = 32;
  const ctx = thumb.getContext("2d", { willReadFrequently: true });
  if (!ctx) return "none";

  ctx.drawImage(img, 0, 0, 32, 32);
  const data = ctx.getImageData(0, 0, 32, 32).data;

  let greenCount = 0;
  let blueCount = 0;
  let totalPerimeter = 0;

  for (let y = 0; y < 32; y++) {
    for (let x = 0; x < 32; x++) {
      if (y === 0 || y === 31 || x === 0 || x === 31) {
        totalPerimeter++;
        const i = (y * 32 + x) * 4;
        const r = data[i];
        const g = data[i + 1];
        const b = data[i + 2];

        if (g > 65 && g - r > 30 && g - b > 30) {
          greenCount++;
        } else if (b > 65 && b - r > 30 && b - g > 30) {
          blueCount++;
        }
      }
    }
  }

  if (greenCount / totalPerimeter > 0.6) return "green";
  if (blueCount / totalPerimeter > 0.6) return "blue";
  return "none";
}

/** Keep only two narrow RGBA arrays alive, rather than two full-size pixel buffers. */
export async function composePng(
  original: HTMLImageElement,
  mask: HTMLImageElement,
  signal: AbortSignal,
): Promise<Blob> {
  const width = original.naturalWidth;
  const height = original.naturalHeight;
  assertImageSize(width, height);

  const chroma = detectChromaBackground(original);
  // Defringe hanya untuk latar biasa; mode chroma-key sudah punya despill sendiri.
  const radius = chroma === "none" ? defringeRadius(width, height) : 0;

  const output = document.createElement("canvas");
  const strip = document.createElement("canvas");
  const sourceStrip = document.createElement("canvas");
  output.width = width;
  output.height = height;
  strip.width = width;
  sourceStrip.width = width;
  // Alokasi strip ditingkatkan ke 512px untuk meminimalkan re-alokasi context kanvas
  strip.height = Math.min(STRIPE_CHUNK_HEIGHT, height);
  sourceStrip.height = strip.height;

  try {
    const ctx = output.getContext("2d", { willReadFrequently: true });
    const maskCtx = strip.getContext("2d", { willReadFrequently: true });
    const sourceCtx = sourceStrip.getContext("2d", { willReadFrequently: true });
    if (!ctx || !maskCtx || !sourceCtx) throw new Error("Canvas tidak tersedia.");

    let processedHeightSinceYield = 0;

    for (const region of stripeRegions(width, height)) {
      signal.throwIfAborted();
      // Baris konteks di atas/bawah stripe agar defringe tidak terputus di batas stripe.
      const top = Math.max(0, region.y - radius);
      const bottom = Math.min(height, region.y + region.height + radius);
      const rows = bottom - top;

      sourceCtx.clearRect(0, 0, sourceStrip.width, sourceStrip.height);
      sourceCtx.drawImage(original, 0, top, width, rows, 0, 0, width, rows);
      maskCtx.clearRect(0, 0, strip.width, strip.height);
      maskCtx.drawImage(mask, 0, -top, width, height);
      const pixels = sourceCtx.getImageData(0, 0, width, rows);
      const coverage = maskCtx.getImageData(0, 0, width, rows);

      if (chroma !== "none") {
        const p = pixels.data;
        const c = coverage.data;

        for (let i = 0; i < p.length; i += 4) {
          const r = p[i];
          const g = p[i + 1];
          const b = p[i + 2];

          let diff = 0;
          let maxOther = 0;

          if (chroma === "green") {
            maxOther = Math.max(r, b);
            diff = g - maxOther;
          } else {
            maxOther = Math.max(r, g);
            diff = b - maxOther;
          }

          let chromaAlpha = 0;
          if (diff <= 5) {
            chromaAlpha = 255;
          } else if (diff < 25) {
            chromaAlpha = Math.round((1 - (diff - 5) / 20) * 255);
          }

          const finalMaskVal = Math.max(c[i], chromaAlpha);
          c[i] = finalMaskVal;
          c[i + 1] = finalMaskVal;
          c[i + 2] = finalMaskVal;

          if (finalMaskVal > 0 && diff > 0) {
            if (chroma === "green") {
              p[i + 1] = Math.round((r + b) / 2);
            } else {
              p[i + 2] = Math.round((r + g) / 2);
            }
          }
        }
      }

      applyAlphaMask(pixels.data, coverage.data);
      const offset = region.y - top;
      const stripe =
        radius > 0
          ? defringeStripe(pixels, width, offset, region.height, radius)
          : pixels;
      ctx.putImageData(stripe, 0, region.y);

      // Throttling: Beri jeda ke UI thread hanya setiap ~512px, bukan di tiap stripe kecil
      processedHeightSinceYield += region.height;
      if (processedHeightSinceYield >= STRIPE_CHUNK_HEIGHT) {
        processedHeightSinceYield = 0;
        await new Promise<void>((resolve) => setTimeout(resolve, 0));
      }
    }

    signal.throwIfAborted();
    return await new Promise<Blob>((resolve, reject) =>
      output.toBlob(
        (blob) =>
          blob
            ? resolve(blob)
            : reject(
              new Error("Gagal membuat PNG. Coba gambar yang lebih kecil."),
            ),
        "image/png",
      ),
    );
  } finally {
    output.width = output.height = strip.width = strip.height = 1;
    sourceStrip.width = sourceStrip.height = 1;
  }
}