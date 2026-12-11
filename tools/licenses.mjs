// Rule 24: every production dependency's license is on the allowed list. Reads package-lock.json; exits 1 naming
// each package that fails. An SPDX OR expression passes when one side is allowed.
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";

const ALLOWED = new Set(["MIT", "ISC", "BSD-2-Clause", "BSD-3-Clause", "Apache-2.0", "MPL-2.0", "OFL-1.1", "GPL-2.0-or-later", "GPL-3.0-or-later"]);

// "A OR B" passes when either side passes; a side "C AND D" passes when every part is allowed.
function allowed(license) {
  if (!license) return false;
  const text = String(license).replace(/[()]/g, " ").trim();
  return text.split(/\s+OR\s+/i).some((side) => side.split(/\s+AND\s+/i).every((part) => ALLOWED.has(part.trim())));
}

const lock = JSON.parse(readFileSync("package-lock.json", "utf8"));
const failures = [];
let checked = 0;
for (const [path, meta] of Object.entries(lock.packages ?? {})) {
  if (path === "" || meta.dev || meta.devOptional) continue;
  if (!path.startsWith("node_modules/")) continue;
  let license = meta.license;
  if (!license) {
    const pj = join(path, "package.json");
    if (existsSync(pj)) license = JSON.parse(readFileSync(pj, "utf8")).license;
  }
  checked++;
  if (!allowed(license)) failures.push(`${path.slice("node_modules/".length)}: ${license ?? "no license"}`);
}
if (failures.length > 0) {
  for (const f of failures) console.log(`licenses: not allowed: ${f}`);
  process.exit(1);
}
console.log(`licenses: ${checked} production packages, all allowed`);
