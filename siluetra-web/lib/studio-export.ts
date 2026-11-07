/** E-commerce studio export: solid background + contact/drop shadow. 100% client-side canvas 2D. */

export type StudioShadow = "none" | "contact" | "drop" | "both";

export const STUDIO_BACKGROUNDS = [
  { id: "transparent", label: "Transparan", color: null },
  { id: "white", label: "Putih", color: "#ffffff" },
  { id: "cream", label: "Krem", color: "#f6efe3" },
  { id: "pink", label: "Pastel pink", color: "#fbe4ea" },
  { id: "mint", label: "Pastel mint", color: "#def3e8" },
  { id: "sky", label: "Pastel biru", color: "#e0eefb" },
  { id: "gray", label: "Abu muda", color: "#eceef1" },
] as const;

export interface StudioOptions {
  /** CSS color, or null for transparent. */
  background: string | null;
  shadow: StudioShadow;
  /** 0..1 */
  intensity: number;
}

export function isStudioActive(o: StudioOptions): boolean {
  return o.background !== null || o.shadow !== "none";
}

/** Find the alpha bounding box using a downscaled copy (cheap on large images). */
function subjectBounds(img: HTMLImageElement) {
  const w = img.naturalWidth;
  const h = img.naturalHeight;
  const s = Math.min(1, 256 / Math.max(w, h));
  const tw = Math.max(1, Math.round(w * s));
  const th = Math.max(1, Math.round(h * s));
  const c = document.createElement("canvas");
  c.width = tw;
  c.height = th;
  const ctx = c.getContext("2d", { willReadFrequently: true });
  if (!ctx) return { left: 0, right: w, top: 0, bottom: h };
  ctx.drawImage(img, 0, 0, tw, th);
  const d = ctx.getImageData(0, 0, tw, th).data;
  let l = tw, r = -1, t = th, b = -1;
  for (let y = 0; y < th; y++) {
    for (let x = 0; x < tw; x++) {
      if (d[(y * tw + x) * 4 + 3] > 24) {
        if (x < l) l = x;
        if (x > r) r = x;
        if (y < t) t = y;
        if (y > b) b = y;
      }
    }
  }
  c.width = c.height = 1;
  if (r < 0) return { left: 0, right: w, top: 0, bottom: h };
  return {
    left: l / s,
    right: Math.min(w, (r + 1) / s),
    top: t / s,
    bottom: Math.min(h, (b + 1) / s),
  };
}

/**
 * Cast only the shadow of `img` onto ctx. The image is drawn far off-canvas and
 * its shadow offset back, so only the blurred shadow lands on the canvas.
 * `squashY` flattens the silhouette vertically around `pivotY` (contact shadow).
 */
function castShadow(
  ctx: CanvasRenderingContext2D,
  img: HTMLImageElement,
  opts: {
    color: string;
    blur: number;
    offsetY: number;
    squashY: number;
    pivotY: number;
  },
) {
  const far = img.naturalWidth + opts.blur * 4 + 2000;
  ctx.save();
  ctx.setTransform(1, 0, 0, opts.squashY, 0, opts.pivotY * (1 - opts.squashY));
  ctx.shadowColor = opts.color;
  ctx.shadowBlur = opts.blur;
  ctx.shadowOffsetX = far;
  ctx.shadowOffsetY = opts.offsetY;
  ctx.drawImage(img, -far, 0);
  ctx.restore();
}

export async function composeStudio(
  subject: HTMLImageElement,
  options: StudioOptions,
  signal?: AbortSignal,
): Promise<Blob> {
  const width = subject.naturalWidth;
  const height = subject.naturalHeight;
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  try {
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("Canvas tidak tersedia.");

    if (options.background) {
      ctx.fillStyle = options.background;
      ctx.fillRect(0, 0, width, height);
    }

    if (options.shadow !== "none") {
      const k = Math.max(0, Math.min(1, options.intensity));
      const size = Math.max(width, height);
      const box = subjectBounds(subject);
      const subjH = Math.max(1, box.bottom - box.top);

      if (options.shadow === "drop" || options.shadow === "both") {
        castShadow(ctx, subject, {
          color: `rgba(0,0,0,${(0.12 + 0.3 * k).toFixed(3)})`,
          blur: size * 0.02,
          offsetY: size * 0.012,
          squashY: 1,
          pivotY: 0,
        });
      }
      if (options.shadow === "contact" || options.shadow === "both") {
        // Flattened, blurred silhouette hugging the subject's base.
        const squash = Math.min(0.18, Math.max(0.05, (size * 0.02) / subjH));
        castShadow(ctx, subject, {
          color: `rgba(0,0,0,${(0.25 + 0.55 * k).toFixed(3)})`,
          blur: size * 0.014,
          offsetY: 0,
          squashY: squash,
          pivotY: box.bottom,
        });
      }
    }

    signal?.throwIfAborted();
    ctx.drawImage(subject, 0, 0);

    return await new Promise<Blob>((resolve, reject) =>
      canvas.toBlob(
        (b) =>
          b ? resolve(b) : reject(new Error("Gagal membuat gambar studio.")),
        "image/png",
      ),
    );
  } finally {
    canvas.width = canvas.height = 1;
  }
}
