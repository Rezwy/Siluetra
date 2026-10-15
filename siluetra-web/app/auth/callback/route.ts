import { NextResponse } from "next/server";
import { publicAccessConfigured } from "@/lib/access-mode";
import { createRouteAuthClient } from "@/lib/supabase-server";
import { verifiedGoogleAccount } from "@/lib/supabase-auth";

export async function GET(request: Request) {
  const url = new URL(request.url);
  const code = url.searchParams.get("code");
  const destination = new URL("/?auth_error=1#account", url.origin);
  if (publicAccessConfigured() && code && code.length <= 4096 && !url.searchParams.has("error")) {
    try {
      const client = await createRouteAuthClient();
      const { error } = await client.auth.exchangeCodeForSession(code);
      if (!error && await verifiedGoogleAccount(client)) {
        destination.search = "";
      } else if (!error) {
        await client.auth.signOut({ scope: "local" });
      }
    } catch { /* Provider errors and auth codes are never returned or logged. */ }
  }
  const response = NextResponse.redirect(destination, 303);
  response.headers.set("Cache-Control", "private, no-store");
  response.headers.set("Referrer-Policy", "no-referrer");
  return response;
}
