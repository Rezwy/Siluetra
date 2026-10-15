import { randomBytes } from "node:crypto";
import { readFile, writeFile } from "node:fs/promises";
const path = new URL("../.env.local", import.meta.url);
let content = await readFile(path, "utf8").catch(error => { if (error.code === "ENOENT") return ""; throw error; });
for (const [key, value] of Object.entries({
  SILUETRA_SESSION_SECRET: randomBytes(32).toString("hex"),
  SILUETRA_ACCESS_CODES: `'${JSON.stringify({ owner: randomBytes(24).toString("base64url") })}'`,
})) {
  const expression = new RegExp(`^${key}=(.*)$`, "m");
  const existing = content.match(expression)?.[1].trim().replace(/^['"]|['"]$/g, "");
  if (!existing || existing === "{}") {
    content = expression.test(content) ? content.replace(expression, `${key}=${value}`) : `${content}\n${key}=${value}\n`;
  }
}
await writeFile(path, content, { mode: 0o600 });
console.log("Konfigurasi beta tersimpan di .env.local. Gunakan kode owner dari SILUETRA_ACCESS_CODES untuk masuk. Nilai rahasia tidak dicetak.");
