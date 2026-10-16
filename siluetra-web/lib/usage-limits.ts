import { createHash, randomUUID } from "node:crypto";

type Rule = { key: string; limit: number; seconds: number };
type Entry = { count: number; expires: number };
const local = new Map<string, Entry>();
// Check every rule before mutating any counter. EVAL makes admission atomic across instances.
export const ADMIT_SCRIPT = `
for i=1,#KEYS do
  if tonumber(redis.call('GET',KEYS[i]) or '0') >= tonumber(ARGV[(i-1)*2+1]) then
    return {0,math.max(1,redis.call('TTL',KEYS[i]))}
  end
end
for i=1,#KEYS do
  local count=redis.call('INCR',KEYS[i])
  if count==1 then redis.call('EXPIRE',KEYS[i],ARGV[(i-1)*2+2]) end
end
return {1,0}`;

async function redis(command: (string | number)[]) {
  const raw = process.env.UPSTASH_REDIS_REST_URL;
  const token = process.env.UPSTASH_REDIS_REST_TOKEN;
  if (!raw || !token) throw new Error("Quota store unavailable");
  const url = new URL(raw);
  if (url.protocol !== "https:" || url.username || url.password || url.search || url.hash) throw new Error("Invalid quota store");
  const response = await fetch(url, { method: "POST", headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" }, body: JSON.stringify(command), cache: "no-store", redirect: "error", signal: AbortSignal.timeout(5000) });
  if (!response.ok) throw new Error("Quota store unavailable");
  const data = await response.json();
  if (data.error || !("result" in data)) throw new Error("Quota store rejected command");
  return data.result;
}
function isLocalDevelopment() {
  return process.env.NODE_ENV === "development" && !process.env.UPSTASH_REDIS_REST_URL && !process.env.UPSTASH_REDIS_REST_TOKEN;
}
export async function admit(rules: Rule[], now = Date.now()): Promise<number> {
  if (isLocalDevelopment()) {
    for (const [key, entry] of local) if (entry.expires <= now) local.delete(key);
    for (const rule of rules) {
      const entry = local.get(rule.key);
      if (entry && entry.count >= rule.limit) return Math.max(1, Math.ceil((entry.expires - now) / 1000));
    }
    for (const rule of rules) {
      const entry = local.get(rule.key);
      local.set(rule.key, { count: (entry?.count || 0) + 1, expires: entry?.expires || now + rule.seconds * 1000 });
    }
    return 0;
  }
  const result = await redis(["EVAL", ADMIT_SCRIPT, rules.length, ...rules.map(rule => rule.key), ...rules.flatMap(rule => [rule.limit, rule.seconds])]);
  if (!Array.isArray(result) || result.length !== 2 || ![0, 1].includes(result[0]) || !Number.isFinite(result[1])) throw new Error("Invalid quota response");
  return result[0] === 1 ? 0 : Math.max(1, result[1]);
}
function limit(name: string, fallback: number, maximum: number) {
  const value = Number(process.env[name] || fallback);
  if (!Number.isInteger(value) || value < 1 || value > maximum) throw new Error("Invalid quota configuration");
  return value;
}
export function inferenceRules(identity: string): Rule[] {
  const id = createHash("sha256").update(identity).digest("hex");
  const limits = publicQuotaLimits();
  return [
    { key: `siluetra:user-minute:${id}`, limit: 2, seconds: 60 },
    { key: `siluetra:user-day:${id}`, limit: limits.perAccount, seconds: 86400 },
    { key: "siluetra:global-day", limit: limits.global, seconds: 86400 },
  ];
}
export function publicQuotaLimits() {
  return { perAccount: limit("SILUETRA_USER_DAILY_LIMIT", 10, 100), global: limit("SILUETRA_GLOBAL_DAILY_LIMIT", 30, 1000) };
}
export async function quotaSnapshot(identity: string, now = Date.now()) {
  const rules = inferenceRules(identity).slice(1);
  let values: number[];
  if (isLocalDevelopment()) {
    values = rules.flatMap(rule => {
      const entry = local.get(rule.key);
      return entry && entry.expires > now ? [entry.count, Math.ceil((entry.expires - now) / 1000)] : [0, 0];
    });
  } else {
    values = await redis(["EVAL", "local r={} for i=1,#KEYS do table.insert(r,tonumber(redis.call('GET',KEYS[i]) or '0')) table.insert(r,math.max(0,redis.call('TTL',KEYS[i]))) end return r", rules.length, ...rules.map(rule => rule.key)]);
  }
  if (!Array.isArray(values) || values.length !== 4 || values.some(value => !Number.isInteger(value) || value < 0)) throw new Error("Invalid quota snapshot");
  const snapshot = (index: number) => ({ remaining: Math.max(0, rules[index].limit - values[index * 2]), limit: rules[index].limit, resetsAt: values[index * 2 + 1] ? now + values[index * 2 + 1] * 1000 : null });
  return { account: snapshot(0), shared: snapshot(1) };
}
export async function acquireInference(): Promise<{ release: (() => Promise<void>) | null; retryAfter: number }> {
  const key = "siluetra:inference-lease";
  const token = randomUUID();
  if (isLocalDevelopment()) {
    const remaining = (local.get(key)?.expires || 0) - Date.now();
    if (remaining > 0) return { release: null, retryAfter: Math.ceil(remaining / 1000) };
    const entry = { count: 1, expires: Date.now() + 600_000 };
    local.set(key, entry);
    return { retryAfter: 0, release: async () => { if (local.get(key) === entry) local.delete(key); } };
  }
  const result = await redis(["EVAL", "if redis.call('SET',KEYS[1],ARGV[1],'NX','EX',600) then return 0 end return math.max(1,redis.call('TTL',KEYS[1]))", 1, key, token]);
  if (!Number.isInteger(result) || result < 0) throw new Error("Invalid lease response");
  if (result > 0) return { release: null, retryAfter: result };
  return { retryAfter: 0, release: async () => { await redis(["EVAL", "if redis.call('GET',KEYS[1])==ARGV[1] then return redis.call('DEL',KEYS[1]) end return 0", 1, key, token]); } };
}
export function limitedResponse(seconds: number, message = "Batas permintaan tercapai. Silakan coba lagi nanti.") {
  return Response.json({ status: "error", message, retry_after: seconds }, { status: 429, headers: { "Retry-After": String(seconds), "Cache-Control": "no-store" } });
}
