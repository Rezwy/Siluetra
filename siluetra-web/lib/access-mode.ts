export function publicAccessEnabled() {
  return process.env.SILUETRA_AUTH_MODE === "public";
}

export function publicAccessConfigured() {
  if (!publicAccessEnabled()) return false;
  try { return Boolean(supabaseAuthConfig()); } catch { return false; }
}

export function supabaseAuthConfig() {
  const rawUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
  if (!rawUrl || !key) return null;
  const url = new URL(rawUrl);
  if (url.protocol !== "https:" || url.username || url.password || url.pathname !== "/" || url.search || url.hash || !key.startsWith("sb_publishable_")) {
    throw new Error("Invalid Supabase authentication configuration");
  }
  return { url: url.origin, key };
}
