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

function safeAvatarUrl(metadata: Record<string, unknown> | undefined): string | null {
  if (!metadata) return null;
  for (const candidate of [metadata.avatar_url, metadata.picture]) {
    if (typeof candidate !== "string") continue;
    const trimmed = candidate.trim();
    if (!trimmed) continue;
    try {
      const parsed = new URL(trimmed);
      if (parsed.protocol === "https:") return parsed.toString();
    } catch {
      /* ignore malformed avatar URLs */
    }
  }
  return null;
}

// Only server-validated users may become quota identities. Never trust a user
// decoded from a cookie, getSession(), or client-supplied profile metadata.
export function googleAccount(user: User | null) {
  if (!user?.id || !user.email || !user.email_confirmed_at || !user.identities?.some(identity => identity.provider === "google")) return null;
  return {
    identity: `supabase:${user.id}`,
    email: user.email,
    avatarUrl: safeAvatarUrl(user.user_metadata as Record<string, unknown> | undefined),
  };
}

export async function verifiedGoogleAccount(client: SupabaseClient) {
  const { data, error } = await client.auth.getUser();
  if (error) {
    if (error.name === "AuthSessionMissingError" || error.status === 400 || error.status === 401 || error.status === 403) return null;
    throw new Error("Account verification unavailable");
  }
  return googleAccount(data.user);
}
