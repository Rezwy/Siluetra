import test from "node:test";
import assert from "node:assert/strict";
import { identifyCode, issueSession, sessionIdentity, sessionCookie, sameOrigin } from "../lib/beta-access.ts";
import { admit, acquireInference, inferenceRules, quotaSnapshot, ADMIT_SCRIPT } from "../lib/usage-limits.ts";

test("signed sessions reject tampering, expiry and rotated codes; identity survives new sessions", () => {
  process.env.SILUETRA_SESSION_SECRET = "s".repeat(64);
  process.env.SILUETRA_ACCESS_CODES = JSON.stringify({ alice: "alice-code-that-is-long", bob: "bob-code-that-is-long" });
  assert.equal(identifyCode("wrong"), null);
  assert.equal(identifyCode("alice-code-that-is-long"), "alice");
  const now = Date.now();
  const token = issueSession("alice", now);
  const request = value => new Request("https://siluetra.example", { headers: { cookie: `siluetra_beta=${value}` } });
  assert.equal(sessionIdentity(request(token), now), "alice");
  assert.equal(sessionIdentity(request(issueSession("alice", now + 1000)), now), "alice");
  assert.equal(sessionIdentity(request(`${token}x`), now), null);
  assert.equal(sessionIdentity(request(token), now + 9 * 3600_000), null);
  process.env.SILUETRA_ACCESS_CODES = JSON.stringify({ alice: "rotated-code-that-is-long" });
  assert.equal(sessionIdentity(request(token), now), null);
  assert.match(sessionCookie(token, true), /HttpOnly; SameSite=Strict/);
  assert.match(sessionCookie(token, true), /Secure/);
  assert.match(sessionCookie("", true), /Max-Age=0/);
  assert.equal(sameOrigin(new Request("https://siluetra.example")), false);
  assert.equal(sameOrigin(new Request("https://siluetra.example", { headers: { origin: "https://evil.example" } })), false);
});

test("quota admission is atomic locally and expiry restores capacity; one inference at a time", async () => {
  process.env.NODE_ENV = "development";
  delete process.env.UPSTASH_REDIS_REST_URL;
  delete process.env.UPSTASH_REDIS_REST_TOKEN;
  const rules = [{ key: "test:minute", limit: 1, seconds: 60 }, { key: "test:day", limit: 2, seconds: 86400 }];
  assert.deepEqual(await Promise.all([admit(rules, 1000), admit(rules, 1000)]), [0, 60]);
  assert.equal(await admit(rules, 61001), 0);
  assert.ok(await admit(rules, 121002) > 0);
  assert.equal(await admit(rules, 86401001), 0);
  assert.deepEqual(inferenceRules("alice"), inferenceRules("alice"));
  const { release } = await acquireInference();
  assert.equal(typeof release, "function");
  const blocked = await acquireInference();
  assert.equal(blocked.release, null);
  assert.ok(blocked.retryAfter > 0);
  await release();
  const next = await acquireInference();
  assert.equal(typeof next.release, "function");
  await next.release();
});

test("production fails closed without Redis; REST uses EVAL with all rules and no credentials in URL", async () => {
  process.env.NODE_ENV = "production";
  await assert.rejects(admit([{ key: "test", limit: 1, seconds: 60 }]));
  process.env.UPSTASH_REDIS_REST_URL = "https://test.upstash.io";
  process.env.UPSTASH_REDIS_REST_TOKEN = "fake-token";
  const originalFetch = globalThis.fetch;
  try {
    globalThis.fetch = async (url, init) => {
      assert.equal(String(url), "https://test.upstash.io/");
      assert.equal(init.headers.Authorization, "Bearer fake-token");
      assert.deepEqual(JSON.parse(init.body), ["EVAL", ADMIT_SCRIPT, 1, "test", 1, 60]);
      return Response.json({ result: [0, 42] });
    };
    assert.equal(await admit([{ key: "test", limit: 1, seconds: 60 }]), 42);
    globalThis.fetch = async () => Response.json({ error: "failed" });
    await assert.rejects(admit([{ key: "test", limit: 1, seconds: 60 }]));
  } finally {
    globalThis.fetch = originalFetch;
    delete process.env.UPSTASH_REDIS_REST_URL;
    delete process.env.UPSTASH_REDIS_REST_TOKEN;
  }
});

 test("quota snapshots do not consume capacity and distinguish account from shared usage", async () => {
  process.env.NODE_ENV = "development";
  delete process.env.UPSTASH_REDIS_REST_URL;
  delete process.env.UPSTASH_REDIS_REST_TOKEN;
  const now = 2000000000000;
  const rules = inferenceRules("snapshot-user").slice(1);
  await admit(rules, now);
  const first = await quotaSnapshot("snapshot-user", now);
  assert.equal(first.account.remaining, first.account.limit - 1);
  assert.deepEqual(await quotaSnapshot("snapshot-user", now), first);
  const other = await quotaSnapshot("another-user", now);
  assert.equal(other.account.remaining, other.account.limit);
  assert.equal(other.shared.remaining, first.shared.remaining);
  assert.equal(first.account.resetsAt, now + 86400000);
  const expired = await quotaSnapshot("snapshot-user", now + 86400001);
  assert.equal(expired.account.remaining, expired.account.limit);
  assert.equal(expired.account.resetsAt, null);
});
