import { createHash, createHmac, timingSafeEqual } from "node:crypto";

export const COOKIE = "siluetra_beta";
const SESSION_SECONDS = 8 * 60 * 60;
function secret() {
  const value = process.env.SILUETRA_SESSION_SECRET;
  if (!value || value.length < 32) throw new Error("Access configuration missing");
  return value;
}
function codes(): Record<string, string> {
  const parsed = JSON.parse(process.env.SILUETRA_ACCESS_CODES || "{}");
  if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) throw new Error("Invalid access codes");
  const entries = Object.entries(parsed);
  if (!entries.length || entries.some(([id, code]) => !/^[a-z0-9_-]{1,40}$/.test(id) || typeof code !== "string" || code.length < 16)) throw new Error("Invalid access codes");
  return parsed;
}
function digest(value: string) { return createHash("sha256").update(value).digest(); }
function sign(value: string) { return createHmac("sha256", secret()).update(value).digest("base64url"); }
export function identifyCode(candidate: string): string | null {
  secret();
  let matched: string | null = null;
  for (const [id, code] of Object.entries(codes())) {
    if (timingSafeEqual(digest(candidate), digest(code))) matched = id;
  }
  return matched;
}
export function issueSession(id: string, now = Date.now()): string {
  const code = codes()[id];
  if (!code) throw new Error("Unknown identity");
  const data = Buffer.from(JSON.stringify({ id, exp: Math.floor(now / 1000) + SESSION_SECONDS, version: digest(code).toString("hex") })).toString("base64url");
  return `${data}.${sign(data)}`;
}
export function sessionIdentity(request: Request, now = Date.now()): string | null {
  const token = request.headers.get("cookie")?.split(";").map(item => item.trim()).find(item => item.startsWith(`${COOKIE}=`))?.slice(COOKIE.length + 1);
  if (!token || token.length > 2048) return null;
  try {
    const [data, signature, extra] = token.split(".");
    if (extra || !data || !signature || !timingSafeEqual(digest(signature), digest(sign(data)))) return null;
    const parsed = JSON.parse(Buffer.from(data, "base64url").toString());
    const code = codes()[parsed.id];
    if (!code || typeof parsed.exp !== "number" || parsed.exp <= now / 1000 || parsed.version !== digest(code).toString("hex")) return null;
    return parsed.id;
  } catch { return null; }
}
export function sessionCookie(value: string, secure: boolean): string {
  return `${COOKIE}=${value}; Path=/; HttpOnly; SameSite=Strict; Max-Age=${value ? SESSION_SECONDS : 0}${secure ? "; Secure" : ""}`;
}
export function sameOrigin(request: Request): boolean {
  return request.headers.get("origin") === new URL(request.url).origin;
}
