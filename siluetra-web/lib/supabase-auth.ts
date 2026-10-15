import { createServerClient, type CookieMethodsServer } from "@supabase/ssr";
import type { SupabaseClient, User } from "@supabase/supabase-js";

export function createCookieAuthClient(
  config: { url: string; key: string },
  cookies: CookieMethodsServer,
  secure: boolean,
  fetchImpl: typeof fetch = fetch,
) {
  return createServerClient(config.url, config.key, {
    cookies,
    cookieOptions: { path: "/", httpOnly: true, sameSite: "lax", secure },
    global: { fetch: fetchImpl },
  });
}

// Only server-validated users may become quota identities. Never trust a user
// decoded from a cookie, getSession(), or client-supplied profile metadata.
export function googleAccount(user: User | null) {
  if (!user?.id || !user.email || !user.email_confirmed_at || !user.identities?.some(identity => identity.provider === "google")) return null;
  return { identity: `supabase:${user.id}`, email: user.email };
}

export async function verifiedGoogleAccount(client: SupabaseClient) {
  const { data, error } = await client.auth.getUser();
  if (error) {
    if (error.name === "AuthSessionMissingError" || error.status === 400 || error.status === 401 || error.status === 403) return null;
    throw new Error("Account verification unavailable");
  }
  return googleAccount(data.user);
}
