import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { proxyImage as rawProxyImage } from "../lib/modal-proxy.ts";
import { applyAlphaMask, defringeRgba } from "../lib/alpha-mask.ts";

const image_base64 = readFileSync(new URL("../public/stitch-sample-3.jpg", import.meta.url)).toString("base64");
const mask_base64 = "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAAAAAA6fptVAAAACklEQVR4nGP4DwABAQEAG7buVgAAAABJRU5ErkJggg==";
const success = { status: "success", mask_base64, mask_mime: "image/png", mask_channel: "luminance" };
const request = (body = { image_base64 }, headers = {}) => new Request("http://localhost:3000/api/remove-background", {
  method: "POST", headers: { "Content-Type": "application/json", ...headers }, body: JSON.stringify(body),
});
const endpoint = "https://example.modal.run";
const proxyImage = (request, options) => rawProxyImage(request, { tokenId: "test-id", tokenSecret: "test-secret", ...options });

test("forwards the image and private Modal auth; returns only the mask contract", async () => {
  const response = await proxyImage(request(), { endpoint, tokenId: "test-id", tokenSecret: "test-secret", fetchImpl: async (url, init) => {
    assert.equal(String(url), endpoint + "/");
    assert.equal(init.headers["Modal-Key"], "test-id");
    assert.equal(init.headers["Modal-Secret"], "test-secret");
    assert.deepEqual(JSON.parse(init.body), { image_base64 });
    return Response.json({ ...success, private_debug_info: "must not leak" });
  }});
  assert.equal(response.status, 200);
  assert.equal(response.headers.get("cache-control"), "no-store");
  assert.deepEqual(await response.json(), success);
});

test("rejects missing config, invalid data, oversized bodies, and cross-origin requests before inference", async () => {
  const shouldNotFetch = () => { throw new Error("unexpected inference"); };
  assert.equal((await proxyImage(request(), {})).status, 503);
  assert.equal((await proxyImage(request({ image_base64: "invalid" }), { endpoint, fetchImpl: shouldNotFetch })).status, 400);
  assert.equal((await proxyImage(request({ image_base64: "a".repeat(3 * 1024 * 1024) }), { endpoint, fetchImpl: shouldNotFetch })).status, 413);
  assert.equal((await proxyImage(request(undefined, { Origin: "https://other.example" }), { endpoint, fetchImpl: shouldNotFetch })).status, 403);
});

test("does not forward incomplete auth or accept redirects as an inference result", async () => {
  assert.equal((await proxyImage(request(), { endpoint, tokenId: "id", tokenSecret: undefined })).status, 503);
  const response = await proxyImage(request(), { endpoint, fetchImpl: async () => new Response(null, { status: 302 }) });
  assert.equal(response.status, 502);
});

test("maps upstream failure without disclosing server details", async () => {
  const response = await proxyImage(request(), { endpoint, fetchImpl: async () => new Response("private stacktrace", { status: 500 }) });
  assert.equal(response.status, 502);
  assert.doesNotMatch(await response.text(), /private stacktrace/);
  assert.equal((await proxyImage(request(), { endpoint, fetchImpl: async () => new Response(null, { status: 429 }) })).status, 429);
});

test("rejects malformed masks and times out slow inference", async () => {
  assert.equal((await proxyImage(request(), { endpoint, fetchImpl: async () => Response.json({ ...success, mask_channel: "unknown" }) })).status, 502);
  assert.equal((await proxyImage(request(), { endpoint, fetchImpl: async () => Response.json({ ...success, mask_base64: "YWJj" }) })).status, 502);
  const response = await proxyImage(request(), { endpoint, timeoutMs: 1, fetchImpl: async (_url, init) => {
    await new Promise(resolve => setTimeout(resolve, 10));
    init.signal.throwIfAborted();
    return Response.json(success);
  }});
  assert.equal(response.status, 504);
});

test("mask composition preserves RGB and source transparency, including soft edges", () => {
  const original = new Uint8ClampedArray([10, 20, 30, 255, 40, 50, 60, 128, 70, 80, 90, 0]);
  const mask = new Uint8ClampedArray([0, 0, 0, 255, 128, 128, 128, 255, 255, 255, 255, 255]);
  applyAlphaMask(original, mask);
  assert.deepEqual([...original], [10, 20, 30, 0, 40, 50, 60, 64, 70, 80, 90, 0]);
  assert.throws(() => applyAlphaMask(original, new Uint8ClampedArray(4)));
});

test("defringeRgba strips background halo from edge pixels without altering solid or transparent pixels", () => {
  // Baris konteks atas (solid merah), baris tengah (tepi terkena halo putih), baris bawah (latar transparan).
  const src = new Uint8ClampedArray([
    200, 30, 30, 255,   200, 30, 30, 255,
    228, 142, 142, 128, 255, 255, 255, 0,
    255, 255, 255, 0,   255, 255, 255, 0,
  ]);
  const dst = new Uint8ClampedArray(2 * 1 * 4);
  defringeRgba(src, dst, 2, 3, 1, 1, 2);
  // Piksel tepi (128 alpha) ditarik mendekati merah solid, alpha tetap 128.
  assert.ok(dst[0] < 210 && dst[1] < 50 && dst[2] < 50);
  assert.equal(dst[3], 128);
  // Piksel transparan tetap tidak berubah.
  assert.deepEqual([...dst.slice(4, 8)], [255, 255, 255, 0]);
});

test("quota gate runs only after validation and blocks inference without upstream fetch", async () => {
  let checks = 0;
  let fetches = 0;
  const options = { endpoint, beforeInference: async () => { checks++; return Response.json({ message: "quota" }, { status: 429 }); }, fetchImpl: async () => { fetches++; return Response.json(success); } };
  assert.equal((await proxyImage(request({ image_base64: "bad" }), options)).status, 400);
  assert.equal(checks, 0);
  assert.equal((await proxyImage(request(), options)).status, 429);
  assert.equal(checks, 1);
  assert.equal(fetches, 0);
});
