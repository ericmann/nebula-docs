// Runs the Spacefast CLI with .flight/env loaded, so tasks never handle the secrets themselves.
// Usage: node tools/sf.mjs <sf arguments...>
import { spawnSync } from "node:child_process";
import { existsSync, readFileSync } from "node:fs";

const env = { ...process.env };
if (existsSync(".flight/env")) {
  for (const line of readFileSync(".flight/env", "utf8").split("\n")) {
    const at = line.indexOf("=");
    if (at > 0 && !line.startsWith("#")) env[line.slice(0, at).trim()] = line.slice(at + 1).trim();
  }
}
if (!existsSync(".spacefast/space.json")) {
  console.error("tools/sf.mjs: this checkout is not linked to a Space (.spacefast/space.json is missing). Do not publish a new Space; halt the run.");
  process.exit(3);
}
const result = spawnSync("sf", process.argv.slice(2), { env, stdio: "inherit" });
process.exit(result.status ?? 1);
