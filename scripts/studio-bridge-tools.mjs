// Writes lib/studio-bridge/tools.json, the tool list an AI app gets while the
// user's computer is off, from a `hearken` command:
//
//   node scripts/studio-bridge-tools.mjs [path to hearken]
//
// Run it when Hearken's tools change.
import { spawnSync } from "node:child_process";
import { mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

const input = ["initialize", "tools/list"]
  .map((method, id) => `${JSON.stringify({ jsonrpc: "2.0", id, method, params: {} })}\n`)
  .join("");
const folder = mkdtempSync(join(tmpdir(), "hearken-tools-"));
const run = spawnSync(process.argv[2] ?? "hearken", ["mcp", folder], { input, encoding: "utf8" });
if (run.error) throw run.error;
const answers = run.stdout.trim().split("\n").map((line) => JSON.parse(line));
const result = (id) => answers.find((answer) => answer.id === id).result;
const { instructions } = result(0);
const { tools } = result(1);
writeFileSync(
  new URL("../lib/studio-bridge/tools.json", import.meta.url),
  `${JSON.stringify({ instructions, tools }, null, 2)}\n`,
);
console.log(`${tools.length} tools`);
