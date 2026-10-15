// Run: node --env-file=.env.local scripts/smoke-beta.mjs [--inference]
// Never prints access codes, cookies, image payloads, or provider credentials.
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
const origin = "http://localhost:3000";
const codes = JSON.parse(process.env.SILUETRA_ACCESS_CODES || "{}");
const code = Object.values(codes)[0];
assert.ok(code, "Run node scripts/configure-beta.mjs first");
// This fixture is 512 × 279, within the same <=1024 contract as browser preprocessing.
const image = (await readFile(new URL("../public/stitch-sample-1.jpg", import.meta.url))).toString("base64");
const post = (path, body, cookie, requestOrigin = origin) => fetch(`${origin}${path}`, {
  method: "POST", headers: { Origin: requestOrigin, "Content-Type": "application/json", ...(cookie ? { Cookie: cookie } : {}) }, body: JSON.stringify(body), signal: AbortSignal.timeout(200_000),
});
assert.equal((await post("/api/remove-background", { image_base64: image })).status, 401);
assert.equal((await post("/api/remove-background", {}, undefined, "https://other.example")).status, 403);
assert.equal((await post("/api/session", { code: "incorrect-code" })).status, 401);
const login = await post("/api/session", { code });
assert.equal(login.status, 200);
const cookie = login.headers.get("set-cookie")?.split(";")[0];
assert.ok(cookie);
assert.equal((await (await fetch(`${origin}/api/session`, { headers: { Cookie: cookie } })).json()).authenticated, true);
assert.equal((await post("/api/remove-background", { image_base64: "bad" }, cookie)).status, 400);
if (process.argv.includes("--capacity")) {
  const results = await Promise.all([0, 1].map(async () => {
    const started = performance.now();
    const response = await post("/api/remove-background", { image_base64: image }, cookie);
    const data = await response.json();
    return { status: response.status, durationMs: Math.round(performance.now() - started), retryAfter: response.headers.get("retry-after"), maskValid: data.status === "success" && data.mask_mime === "image/png" };
  }));
  assert.deepEqual(results.map(item => item.status).sort(), [200, 429]);
  assert.ok(results.find(item => item.status === 200).maskValid);
  assert.ok(Number(results.find(item => item.status === 429).retryAfter) > 0);
  console.log(JSON.stringify({ event: "beta_capacity_smoke", results }));
} else if (process.argv.includes("--inference")) {
  const started = performance.now();
  const result = await post("/api/remove-background", { image_base64: image }, cookie);
  assert.equal(result.status, 200, `Inference failed with HTTP ${result.status}; retry-after ${result.headers.get("retry-after")}; request ${result.headers.get("x-request-id")}`);
  const data = await result.json();
  assert.equal(data.status, "success");
  assert.equal(data.mask_mime, "image/png");
  assert.equal(data.mask_channel, "luminance");
  assert.ok(Buffer.from(data.mask_base64, "base64").subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10])));
  console.log(JSON.stringify({ event: "beta_live_smoke", status: result.status, durationMs: Math.round(performance.now() - started), requestId: result.headers.get("x-request-id"), serverTiming: result.headers.get("server-timing") }));
}
const logout = await fetch(`${origin}/api/session`, { method: "DELETE", headers: { Origin: origin, Cookie: cookie } });
assert.equal(logout.status, 200);
assert.match(logout.headers.get("set-cookie"), /Max-Age=0/);
console.log("Beta smoke passed: unauthorized, origin, login, invalid input, session and logout.");
