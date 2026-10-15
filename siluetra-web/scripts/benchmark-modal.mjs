// Administrative evaluation: calls the protected Modal endpoint directly, outside public user quotas.
// node --env-file=.env.local scripts/benchmark-modal.mjs baseline
import { readFile, writeFile, mkdir } from "node:fs/promises";
const label = process.argv[2];
if (!/^[a-z0-9-]{1,30}$/.test(label || "")) throw new Error("Provide a run label, e.g. baseline");
const root = new URL("../evaluation/", import.meta.url);
const fixtures = JSON.parse(await readFile(new URL("manifest.json", root), "utf8"));
const destination = new URL(`results/${label}/`, root);
await mkdir(destination, { recursive: true });
const endpoint = process.argv[3] || process.env.SILUETRA_MODAL_URL;
const key = process.env.MODAL_PROXY_TOKEN_ID, secret = process.env.MODAL_PROXY_TOKEN_SECRET;
if (!endpoint || !key || !secret || !endpoint.startsWith("https://")) throw new Error("Modal configuration required");
const rows = [];
for (const fixture of fixtures) {
  const started = performance.now();
  let row = { id: fixture.id, label };
  try {
    const image = await readFile(new URL(`fixtures/${fixture.id}.jpg`, root));
    const response = await fetch(endpoint, { method: "POST", headers: { "Content-Type": "application/json", "Modal-Key": key, "Modal-Secret": secret }, body: JSON.stringify({ image_base64: image.toString("base64") }), signal: AbortSignal.timeout(240_000), redirect: "error" });
    row = { ...row, status: response.status, totalMs: Math.round(performance.now() - started), instance: response.headers.get("x-siluetra-instance"), invocation: Number(response.headers.get("x-siluetra-invocation")) || null, modelLoadMs: Number(response.headers.get("x-siluetra-model-load-ms")) || null, serverTiming: response.headers.get("server-timing") };
    if (response.ok) {
      const data = await response.json();
      if (data.status !== "success" || data.mask_mime !== "image/png" || data.mask_channel !== "luminance") throw new Error("Invalid mask contract");
      await writeFile(new URL(`${fixture.id}-mask.png`, destination), Buffer.from(data.mask_base64, "base64"));
    }
  } catch (error) { row = { ...row, status: row.status || 0, totalMs: Math.round(performance.now() - started), error: error.name }; }
  rows.push(row);
  await writeFile(new URL("measurements.json", destination), JSON.stringify(rows, null, 2) + "\n");
  console.log(JSON.stringify(row));
}
const successful = rows.filter(row => row.status === 200).map(row => row.totalMs).sort((a, b) => a - b);
const quantile = fraction => successful[Math.max(0, Math.ceil(successful.length * fraction) - 1)] ?? null;
console.log(JSON.stringify({ label, count: rows.length, successes: successful.length, medianMs: quantile(.5), p95NearestRankMs: quantile(.95), note: "Small diagnostic sample; first/new-instance calls are not warm latency. Not a production p95 benchmark." }));
