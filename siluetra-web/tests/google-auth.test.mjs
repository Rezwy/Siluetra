import test from "node:test";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { createCookieAuthClient, googleAccount, verifiedGoogleAccount } from "../lib/supabase-auth.ts";
import { supabaseAuthConfig } from "../lib/access-mode.ts";
import { inferenceRules } from "../lib/usage-limits.ts";

const user = {
  id: "f0106818-e6b5-4b90-9e80-29aae14a1e81", aud: "authenticated", role: "authenticated",
  email: "tester@example.com", email_confirmed_at: "2026-10-15T00:00:00Z", created_at: "2026-10-15T00:00:00Z",
  app_metadata: { provider: "google", providers: ["google"] }, user_metadata: {},
  identities: [{ id: "google-identity", identity_id: "google-identity", user_id: "f0106818-e6b5-4b90-9e80-29aae14a1e81", provider: "google", created_at: "2026-10-15T00:00:00Z", updated_at: "2026-10-15T00:00:00Z" }],
};

test("only verified Google identities receive a stable account quota, regardless of email changes", () => {
  assert.equal(googleAccount(null), null);
  assert.equal(googleAccount({ ...user, email_confirmed_at: null }), null);
  assert.equal(googleAccount({ ...user, identities: [], user_metadata: { provider: "google", email_verified: true } }), null);
  const a = googleAccount(user);
  const b = googleAccount({ ...user, email: "updated@example.com" });
  assert.equal(a.identity, b.identity);
  assert.deepEqual(inferenceRules(a.identity), inferenceRules(b.identity));
  assert.notDeepEqual(inferenceRules(a.identity)[0], inferenceRules("supabase:another-user")[0]);
});

test("authorization validates the user at the provider instead of trusting a cached session", async () => {
  const client = { auth: { getUser: async () => ({ data: { user }, error: null }), getSession: () => { throw new Error("must not trust local session"); } } };
  assert.equal((await verifiedGoogleAccount(client)).identity, `supabase:${user.id}`);
  client.auth.getUser = async () => ({ data: { user: null }, error: { status: 401 } });
  assert.equal(await verifiedGoogleAccount(client), null);
  client.auth.getUser = async () => ({ data: { user: null }, error: { status: 503 } });
  await assert.rejects(verifiedGoogleAccount(client), /verification unavailable/);
});

test("OAuth uses a PKCE verifier in protected cookies and validates the exchanged user server-side", async () => {
  const stored = new Map();
  const writes = [];
  let challenge;
  let userChecks = 0;
  const token = `${Buffer.from(JSON.stringify({ alg: "HS256", typ: "JWT" })).toString("base64url")}.${Buffer.from(JSON.stringify({ sub: user.id, exp: Math.floor(Date.now() / 1000) + 3600 })).toString("base64url")}.test-signature`;
  const fetchImpl = async (input, init) => {
    const url = new URL(String(input));
    if (url.pathname.endsWith("/token")) {
      const body = JSON.parse(init.body);
      assert.equal(body.auth_code, "test-code");
      assert.equal(createHash("sha256").update(body.code_verifier).digest("base64url"), challenge);
      return Response.json({ access_token: token, refresh_token: "test-refresh-token", expires_in: 3600, token_type: "bearer", user });
    }
    assert.equal(url.pathname, "/auth/v1/user");
    assert.equal(new Headers(init.headers).get("authorization"), `Bearer ${token}`);
    userChecks++;
    return Response.json(user);
  };
  const client = createCookieAuthClient({ url: "https://auth-test.supabase.co", key: "sb_publishable_test" }, {
    getAll: () => [...stored].map(([name, value]) => ({ name, value })),
    setAll: values => { for (const value of values) { stored.set(value.name, value.value); writes.push(value); } },
  }, true, fetchImpl);
  const { data, error } = await client.auth.signInWithOAuth({ provider: "google", options: { redirectTo: "https://siluetra.vercel.app/auth/callback", skipBrowserRedirect: true } });
  assert.equal(error, null);
  const authorize = new URL(data.url);
  assert.equal(authorize.searchParams.get("provider"), "google");
  assert.equal(authorize.searchParams.get("redirect_to"), "https://siluetra.vercel.app/auth/callback");
  assert.equal(authorize.searchParams.get("code_challenge_method"), "s256");
  challenge = authorize.searchParams.get("code_challenge");
  assert.ok(challenge);
  const exchanged = await client.auth.exchangeCodeForSession("test-code");
  assert.equal(exchanged.error, null);
  assert.equal((await verifiedGoogleAccount(client)).identity, `supabase:${user.id}`);
  assert.ok(userChecks >= 1);
  assert.ok(writes.some(item => item.name.includes("code-verifier")));
  assert.ok(writes.some(item => item.name.endsWith("auth-token") && item.value));
  for (const { options } of writes) {
    assert.equal(options.httpOnly, true);
    assert.equal(options.sameSite, "lax");
    assert.equal(options.secure, true);
  }
  client.auth.stopAutoRefresh();
});

test("auth config rejects credential-bearing URLs and secret keys in the publishable field", () => {
  const priorUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const priorKey = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
  try {
    process.env.NEXT_PUBLIC_SUPABASE_URL = "https://example.supabase.co";
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY = "sb_publishable_test";
    assert.equal(supabaseAuthConfig().url, "https://example.supabase.co");
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY = "sb_secret_not-for-browser";
    assert.throws(supabaseAuthConfig);
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY = "sb_publishable_test";
    process.env.NEXT_PUBLIC_SUPABASE_URL = "https://user:secret@example.supabase.co";
    assert.throws(supabaseAuthConfig);
  } finally {
    if (priorUrl === undefined) delete process.env.NEXT_PUBLIC_SUPABASE_URL; else process.env.NEXT_PUBLIC_SUPABASE_URL = priorUrl;
    if (priorKey === undefined) delete process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY; else process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY = priorKey;
  }
});

test("googleAccount extracts only https Google avatar URLs from user metadata", () => {
  assert.equal(googleAccount(user).avatarUrl, null);
  assert.equal(
    googleAccount({ ...user, user_metadata: { avatar_url: "https://lh3.googleusercontent.com/a/photo" } }).avatarUrl,
    "https://lh3.googleusercontent.com/a/photo",
  );
  assert.equal(
    googleAccount({ ...user, user_metadata: { picture: "https://lh3.googleusercontent.com/a/fallback" } }).avatarUrl,
    "https://lh3.googleusercontent.com/a/fallback",
  );
  assert.equal(
    googleAccount({ ...user, user_metadata: { avatar_url: "javascript:alert(1)", picture: "http://insecure.example/a.png" } }).avatarUrl,
    null,
  );
});
