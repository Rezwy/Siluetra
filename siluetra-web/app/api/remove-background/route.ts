import { proxyImage } from "@/lib/modal-proxy";
import { randomUUID } from "node:crypto";
import { sameOrigin, sessionIdentity } from "@/lib/beta-access";
import { acquireInference, admit, inferenceRules, limitedResponse } from "@/lib/usage-limits";
import { publicAccessEnabled, publicAccessConfigured } from "@/lib/access-mode";
import { createRouteAuthClient } from "@/lib/supabase-server";
import { verifiedGoogleAccount } from "@/lib/supabase-auth";

export const maxDuration = 240;

export async function POST(request: Request) {
  const started = performance.now();
  const requestId = randomUUID();
  let release: (() => Promise<void>) | null = null;
  let admitted = false;
  let upstreamResponded = false;
  let outcome = "unavailable";
  let response = Response.json({ status: "error", message: "Layanan belum tersedia." }, { status: 503 });
  try {
    if (!sameOrigin(request)) {
      outcome = "origin_rejected";
      response = Response.json({ status: "error", message: "Permintaan tidak diizinkan." }, { status: 403 });
    } else {
      let identity: string | null = null;
      if (publicAccessEnabled()) {
        if (publicAccessConfigured()) {
          identity = (await verifiedGoogleAccount(await createRouteAuthClient()))?.identity ?? null;
        }
      } else identity = sessionIdentity(request);

      if (!identity) {
        outcome = "auth_required";
        response = Response.json({ status: "error", message: publicAccessEnabled()
          ? "Masuk dengan Google untuk memproses gambar."
          : "Masukkan kode akses beta untuk memproses gambar." }, { status: 401 });
      } else {
        response = await proxyImage(request, {
          endpoint: process.env.SILUETRA_MODAL_URL,
          tokenId: process.env.MODAL_PROXY_TOKEN_ID,
          tokenSecret: process.env.MODAL_PROXY_TOKEN_SECRET,
          onUpstreamResponse: () => { upstreamResponded = true; },
          beforeInference: async () => {
            const lease = await acquireInference();
            release = lease.release;
            if (!release) {
              outcome = "busy";
              return limitedResponse(Math.min(lease.retryAfter, 30), "Layanan sedang memproses gambar lain atau menunggu pemulihan. Coba lagi nanti.");
            }
            const retry = await admit(inferenceRules(identity));
            if (retry) { outcome = "quota_limited"; return limitedResponse(retry); }
            admitted = true;
            outcome = "inference_started";
          },
        });
        if (admitted) outcome = response.ok ? "success" : "upstream_failed";
        else if (outcome === "unavailable") outcome = response.ok ? "success" : "input_rejected";
      }
    }
  } catch {
    outcome = "service_failed";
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
  console.info(JSON.stringify({ event: "siluetra_request", requestId, status: response.status, durationMs, admitted, outcome, accessMode: publicAccessEnabled() ? "public" : "beta" }));
  return response;
}
