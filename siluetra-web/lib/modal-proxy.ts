const MAX_JSON_BYTES = 3 * 1024 * 1024;
const MAX_RESPONSE_BYTES = 4 * 1024 * 1024;
const BASE64 = /^(?:[A-Za-z0-9+/]{4})*(?:[A-Za-z0-9+/]{2}==|[A-Za-z0-9+/]{3}=)?$/;

type ProxyOptions = {
  endpoint?: string;
  tokenId?: string;
  tokenSecret?: string;
  fetchImpl?: typeof fetch;
  timeoutMs?: number;
  beforeInference?: () => Promise<Response | undefined>;
  onUpstreamResponse?: () => void;
};

class PayloadTooLarge extends Error {}

async function readLimited(stream: ReadableStream<Uint8Array> | null, limit: number): Promise<string> {
  if (!stream) return "";
  const reader = stream.getReader();
  const chunks: Uint8Array[] = [];
  let size = 0;
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      size += value.byteLength;
      if (size > limit) {
        await reader.cancel();
        throw new PayloadTooLarge();
      }
      chunks.push(value);
    }
  } finally {
    reader.releaseLock();
  }
  return Buffer.concat(chunks).toString("utf8");
}

function reply(body: object, status = 200) {
  return Response.json(body, { status, headers: { "Cache-Control": "no-store" } });
}
function error(message: string, status: number) {
  return reply({ status: "error", message }, status);
}
function isBase64(value: unknown): value is string {
  return typeof value === "string" && value.length > 0 && value.length % 4 === 0 && BASE64.test(value);
}

export async function proxyImage(request: Request, options: ProxyOptions): Promise<Response> {
  const origin = request.headers.get("origin");
  if (origin && origin !== new URL(request.url).origin) return error("Permintaan tidak diizinkan.", 403);
  if (!request.headers.get("content-type")?.startsWith("application/json")) return error("Gunakan permintaan JSON.", 415);
  if (Number(request.headers.get("content-length")) > MAX_JSON_BYTES) return error("Gambar pratinjau terlalu besar.", 413);

  let payload: unknown;
  try {
    payload = JSON.parse(await readLimited(request.body, MAX_JSON_BYTES));
  } catch (cause) {
    return cause instanceof PayloadTooLarge ? error("Gambar pratinjau terlalu besar.", 413) : error("Data gambar tidak valid.", 400);
  }
  const image = payload && typeof payload === "object" && "image_base64" in payload ? payload.image_base64 : undefined;
  if (!isBase64(image)) return error("Data gambar tidak valid.", 400);
  const bytes = Buffer.from(image, "base64");
  // The browser sends a downscaled JPEG; reject other content before starting inference.
  if (bytes.length < 3 || bytes[0] !== 0xff || bytes[1] !== 0xd8 || bytes[2] !== 0xff) return error("Gambar pratinjau harus berupa JPEG.", 400);

  let endpoint: URL;
  try {
    endpoint = new URL(options.endpoint || "");
    if (endpoint.protocol !== "https:" || endpoint.username || endpoint.password) throw new Error();
  } catch {
    return error("Layanan pemrosesan belum terhubung.", 503);
  }
  if (!options.tokenId || !options.tokenSecret) return error("Konfigurasi layanan belum lengkap.", 503);
  const blocked = await options.beforeInference?.();
  if (blocked) return blocked;
  const headers: Record<string, string> = { "Content-Type": "application/json", Accept: "application/json" };
  if (options.tokenId && options.tokenSecret) {
    headers["Modal-Key"] = options.tokenId;
    headers["Modal-Secret"] = options.tokenSecret;
  }
  const timeout = AbortSignal.timeout(options.timeoutMs ?? 180_000);
  try {
    const upstream = await (options.fetchImpl ?? fetch)(endpoint, {
      method: "POST",
      headers,
      body: JSON.stringify({ image_base64: image }),
      signal: AbortSignal.any([timeout, request.signal]),
      cache: "no-store",
      redirect: "error",
    });
    options.onUpstreamResponse?.();
    if (!upstream.ok) {
      await upstream.body?.cancel();
      if (upstream.status === 401 || upstream.status === 403) return error("Layanan pemrosesan belum terhubung dengan benar.", 503);
      if (upstream.status === 429) return error("Layanan sedang sibuk. Coba lagi sebentar.", 429);
      return error("Layanan gagal memproses gambar. Silakan coba lagi.", 502);
    }
    const data: unknown = JSON.parse(await readLimited(upstream.body, MAX_RESPONSE_BYTES));
    if (!data || typeof data !== "object" || !("status" in data) || data.status !== "success" ||
        !("mask_base64" in data) || !isBase64(data.mask_base64) ||
        !("mask_mime" in data) || data.mask_mime !== "image/png" ||
        !("mask_channel" in data) || data.mask_channel !== "luminance") {
      return error("Hasil pemrosesan tidak valid. Silakan coba lagi.", 502);
    }
    const mask = Buffer.from(data.mask_base64, "base64");
    if (!mask.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]))) {
      return error("Hasil pemrosesan tidak valid. Silakan coba lagi.", 502);
    }
    return reply({ status: "success", mask_base64: data.mask_base64, mask_mime: "image/png", mask_channel: "luminance" });
  } catch (cause) {
    const nested = cause instanceof Error ? cause.cause : undefined;
    console.error("Modal inference request failed", {
      error: cause instanceof Error ? cause.name : "UnknownError",
      code: nested && typeof nested === "object" && "code" in nested ? nested.code : undefined,
      timedOut: timeout.aborted,
      cancelled: request.signal.aborted,
    });
    if (timeout.aborted) return error("Pemrosesan terlalu lama. Silakan coba lagi.", 504);
    if (request.signal.aborted) return error("Pemrosesan dibatalkan.", 499);
    return error("Layanan tidak dapat dihubungi. Silakan coba lagi.", 502);
  }
}
