export function siteUrl(): string | undefined {
  const raw = process.env.SILUETRA_SITE_URL;
  if (!raw) return undefined;
  const url = new URL(raw);
  if (url.protocol !== "https:" || url.username || url.password || url.pathname !== "/" || url.search || url.hash) throw new Error("SILUETRA_SITE_URL must be an HTTPS origin");
  return url.origin;
}
