import test from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";

test("request report separates demand, busy responses and admitted failures", () => {
  const input = [
    { event: "siluetra_request", outcome: "success", admitted: true, durationMs: 100, status: 200 },
    { event: "siluetra_request", outcome: "upstream_failed", admitted: true, durationMs: 300, status: 502 },
    { event: "siluetra_request", outcome: "busy", admitted: false, durationMs: 5, status: 429 },
    { event: "siluetra_request", outcome: "auth_required", admitted: false, durationMs: 2, status: 401 },
  ].map(row => JSON.stringify(row)).join("\n");
  const result = spawnSync(process.execPath, ["scripts/report-requests.mjs"], { input, encoding: "utf8" });
  assert.equal(result.status, 0);
  const report = JSON.parse(result.stdout);
  assert.equal(report.requests, 4);
  assert.equal(report.demand, 3);
  assert.equal(report.admitted, 2);
  assert.equal(report.successRateOfAdmitted, 50);
  assert.equal(report.busyRateOfDemand, 33.3);
  assert.deepEqual(report.durationMs, { p50: 100, p95: 300 });
});
