import { proxyImage } from "@/lib/modal-proxy";
import { randomUUID } from "node:crypto";
import { sameOrigin, sessionIdentity } from "@/lib/beta-access";
import { acquireInference, admit, inferenceRules, limitedResponse } from "@/lib/usage-limits";

export const maxDuration = 240;

export async function POST(request: Request) {
  const started = performance.now();
  const requestId = randomUUID();
  let release: (() => Promise<void>) | null = null;
  let admitted = false;
  let upstreamResponded = false;
  let response = Response.json({ status: "error", message: "Layanan belum tersedia." }, { status: 503 });
  try {
    const identity = sessionIdentity(request);
    if (!sameOrigin(request)) response = Response.json({ status: "error", message: "Permintaan tidak diizinkan." }, { status: 403 });
    else if (!identity) response = Response.json({ status: "error", message: "Masukkan kode akses beta untuk memproses gambar." }, { status: 401 });
    else response = await proxyImage(request, {
      endpoint: process.env.SILUETRA_MODAL_URL,
      tokenId: process.env.MODAL_PROXY_TOKEN_ID,
      tokenSecret: process.env.MODAL_PROXY_TOKEN_SECRET,
      onUpstreamResponse: () => { upstreamResponded = true; },
      beforeInference: async () => {
        const lease = await acquireInference();
        release = lease.release;
        if (!release) return limitedResponse(lease.retryAfter, "Layanan sedang memproses gambar lain atau menunggu pemulihan. Coba lagi nanti.");
        const retry = await admit(inferenceRules(identity));
        if (retry) return limitedResponse(retry);
        admitted = true;
      },
    });
  } catch {
    response = Response.json({ status: "error", message: "Pengamanan kuota belum tersedia. Coba lagi nanti." }, { status: 503 });
  } finally {
    // Hold the lease after timeout/cancellation: a disconnected HTTP client does not
    // guarantee that remote inference stopped. The lease expires after ten minutes.
    if (release && (!admitted || upstreamResponded)) {
      try { await (release as () => Promise<void>)(); } catch { console.error("siluetra_quota_release_failed", { requestId }); }
    }
  }
  const durationMs = Math.round(performance.now() - started);
  response.headers.set("X-Request-Id", requestId);
  response.headers.set("Server-Timing", `request;dur=${durationMs}`);
  response.headers.set("Cache-Control", "no-store");
  console.info(JSON.stringify({ event: "siluetra_request", requestId, status: response.status, durationMs, admitted }));
  return response;
}
