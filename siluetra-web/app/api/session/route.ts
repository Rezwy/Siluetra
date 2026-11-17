import { identifyCode, issueSession, sameOrigin, sessionCookie, sessionIdentity } from "@/lib/beta-access";
import { admit, limitedResponse, quotaSnapshot } from "@/lib/usage-limits";
import { publicAccessConfigured, publicAccessEnabled } from "@/lib/access-mode";
import { createRouteAuthClient } from "@/lib/supabase-server";
import { verifiedGoogleAccount } from "@/lib/supabase-auth";

function reply(body: object, status = 200, cookie?: string) {
  return Response.json(body, { status, headers: { "Cache-Control": "private, no-store", ...(cookie ? { "Set-Cookie": cookie } : {}) } });
}
export async function GET(request: Request) {
  if (publicAccessEnabled()) {
    if (!publicAccessConfigured()) return reply({ message: "Login Google belum tersedia." }, 503);
    try {
      const account = await verifiedGoogleAccount(await createRouteAuthClient());
      let usage = null;
      if (account) { try { usage = await quotaSnapshot(account.identity); } catch { /* Auth remains valid when the usage display is unavailable. Inference still fails closed. */ } }
      return reply({
        authenticated: Boolean(account),
        mode: "public",
        email: account?.email ?? null,
        avatarUrl: account?.avatarUrl ?? null,
        usage,
      });
    } catch { return reply({ message: "Tidak dapat memeriksa akun. Coba lagi." }, 503); }
  }
  return reply({ authenticated: Boolean(sessionIdentity(request)) });
}
export async function POST(request: Request) {
  if (publicAccessEnabled()) return reply({ message: "Gunakan akun Siluetra." }, 405);
  if (!sameOrigin(request)) return reply({ message: "Permintaan tidak diizinkan." }, 403);
  if (!request.headers.get("content-type")?.startsWith("application/json")) return reply({ message: "Gunakan JSON." }, 415);
  try {
    const retry = await admit([{ key: "siluetra:login", limit: 30, seconds: 600 }]);
    if (retry) return limitedResponse(retry, "Terlalu banyak percobaan masuk. Coba lagi nanti.");
    const reader = request.body?.getReader();
    if (!reader) return reply({ message: "Kode tidak valid." }, 400);
    const parts: Uint8Array[] = [];
    let size = 0;
    try {
      while (true) {
        const { value, done } = await reader.read();
        if (done) break;
        size += value.length;
        if (size > 2048) { await reader.cancel(); return reply({ message: "Data terlalu besar." }, 413); }
        parts.push(value);
      }
    } finally { reader.releaseLock(); }
    let data;
    try { data = JSON.parse(Buffer.concat(parts).toString("utf8")); } catch { return reply({ message: "Data tidak valid." }, 400); }
    if (typeof data?.code !== "string" || data.code.length > 256) return reply({ message: "Kode tidak valid." }, 400);
    const id = identifyCode(data.code);
    if (!id) return reply({ message: "Kode akses tidak cocok." }, 401);
    return reply({ authenticated: true }, 200, sessionCookie(issueSession(id), process.env.NODE_ENV === "production"));
  } catch {
    return reply({ message: "Akses beta belum tersedia. Hubungi pengelola." }, 503);
  }
}
export async function DELETE(request: Request) {
  if (!sameOrigin(request)) return reply({ message: "Permintaan tidak diizinkan." }, 403);
  if (publicAccessEnabled()) {
    if (!publicAccessConfigured()) return reply({ message: "Login Google belum tersedia." }, 503);
    try {
      const client = await createRouteAuthClient();
      const { error } = await client.auth.signOut({ scope: "local" });
      if (error) return reply({ message: "Gagal keluar. Coba lagi." }, 503);
      return reply({ authenticated: false });
    } catch { return reply({ message: "Gagal keluar. Coba lagi." }, 503); }
  }
  return reply({ authenticated: false }, 200, sessionCookie("", process.env.NODE_ENV === "production"));
}
