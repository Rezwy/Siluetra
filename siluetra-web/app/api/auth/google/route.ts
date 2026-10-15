import { publicAccessConfigured } from "@/lib/access-mode";
import { sameOrigin } from "@/lib/beta-access";
import { createRouteAuthClient } from "@/lib/supabase-server";

function reply(body: object, status = 200) {
  return Response.json(body, { status, headers: { "Cache-Control": "private, no-store" } });
}

export async function POST(request: Request) {
  if (!sameOrigin(request)) return reply({ message: "Permintaan tidak diizinkan." }, 403);
  if (!publicAccessConfigured()) return reply({ message: "Login Google belum tersedia." }, 503);
  try {
    const client = await createRouteAuthClient();
    const { data, error } = await client.auth.signInWithOAuth({
      provider: "google",
      options: {
        redirectTo: `${new URL(request.url).origin}/auth/callback`,
        skipBrowserRedirect: true,
        queryParams: { prompt: "select_account" },
      },
    });
    if (error || !data.url) return reply({ message: "Tidak dapat memulai login Google. Coba lagi." }, 503);
    return reply({ url: data.url });
  } catch {
    return reply({ message: "Login Google belum tersedia. Coba lagi nanti." }, 503);
  }
}
