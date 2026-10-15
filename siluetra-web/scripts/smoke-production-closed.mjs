// Against a temporary `npm run start -- --port 3001`, without Redis credentials.
import assert from "node:assert/strict";
import { issueSession } from "../lib/beta-access.ts";
const origin = "http://localhost:3001";
assert.ok(!process.env.UPSTASH_REDIS_REST_URL && !process.env.UPSTASH_REDIS_REST_TOKEN, "This test requires missing Redis configuration");
const id = Object.keys(JSON.parse(process.env.SILUETRA_ACCESS_CODES || "{}"))[0];
assert.ok(id);
const result = await fetch(`${origin}/api/remove-background`, {
  method: "POST", headers: { Origin: origin, "Content-Type": "application/json", Cookie: `siluetra_beta=${issueSession(id)}` },
  body: JSON.stringify({ image_base64: "/9j/AA==" }),
});
assert.equal(result.status, 503);
assert.match((await result.json()).message, /kuota/);
const login = await fetch(`${origin}/api/session`, { method: "POST", headers: { Origin: origin, "Content-Type": "application/json" }, body: JSON.stringify({ code: "invalid" }) });
assert.equal(login.status, 503);
console.log("Production smoke passed: missing Redis blocks both login and inference with HTTP 503.");
