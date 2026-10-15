import { readFileSync } from "node:fs";

const source = process.argv[2] ? readFileSync(process.argv[2], "utf8") : readFileSync(0, "utf8");
const rows = [];
for (const line of source.split(/\r?\n/)) {
  if (!line.trim()) continue;
  try {
    const outer = JSON.parse(line);
    const event = typeof outer.message === "string" ? JSON.parse(outer.message) : outer;
    if (event.event === "siluetra_request" && Number.isFinite(event.durationMs)) rows.push(event);
  } catch { /* Ignore unrelated platform log lines. */ }
}
if (!rows.length) {
  process.stderr.write("Tidak ada log siluetra_request yang valid.\n");
  process.exitCode = 1;
} else {
  const counts = {};
  for (const row of rows) counts[row.outcome || `status_${row.status}`] = (counts[row.outcome || `status_${row.status}`] || 0) + 1;
  const admitted = rows.filter(row => row.admitted);
  const durations = admitted.map(row => row.durationMs).sort((a, b) => a - b);
  const percentile = p => durations.length ? durations[Math.ceil(durations.length * p) - 1] : null;
  const demand = rows.filter(row => ["success", "upstream_failed", "busy", "quota_limited", "service_failed"].includes(row.outcome));
  const report = {
    requests: rows.length,
    demand: demand.length,
    admitted: admitted.length,
    successRateOfAdmitted: admitted.length ? Number((100 * (counts.success || 0) / admitted.length).toFixed(1)) : null,
    busyRateOfDemand: demand.length ? Number((100 * (counts.busy || 0) / demand.length).toFixed(1)) : null,
    durationMs: { p50: percentile(0.5), p95: percentile(0.95) },
    outcomes: counts,
  };
  process.stdout.write(`${JSON.stringify(report, null, 2)}\n`);
}
