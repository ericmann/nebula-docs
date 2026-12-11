// Operator preflight: checks the provisioning docs/SPEC.md section 5 says must exist before a flight.
// Usage: node tools/check-starter.mjs      Prints one line per item and exits 1 if a required one is missing.
// Reads no secret values: for variables and files it reports presence only.
import { existsSync, readFileSync } from "node:fs";
import { spawnSync } from "node:child_process";

const required = [
  "package.json", "tsconfig.json", "eslint.config.js", "spacefast.config.ts", "spacepress.config.ts",
  "tools/sf.mjs", "tools/session.mjs", "tools/compiler-mem.mjs", "tools/lib/browser.mjs", "tools/walk.mjs",
  "docs/SPEC.md", "docs/TDD.md", "docs/mock/README.md",
  "docs/platform/sextant-digest.md", "docs/platform/sextant-compiler-memory.md",
  "node_modules/spacefast/package.json", ".spacefast/space.json",
];
const optional = [".flight/env", "docs/platform/sextant-video/tools/capture.mjs", "LICENSE"];
const ignored = ["node_modules/", ".spacefast/", ".flight/", "sp/_generated/", "sp/dist/"];

let missing = 0;
const line = (ok, what, note = "") => console.log(`${ok ? "ok     " : "MISSING"} ${what}${note ? "  (" + note + ")" : ""}`);

for (const file of required) {
  const ok = existsSync(file);
  if (!ok) missing++;
  line(ok, file, file === ".spacefast/space.json" && !ok ? "link the checkout to a new private Space" : file.startsWith("node_modules") && !ok ? "run npm install" : "");
}
for (const file of optional) console.log(`${existsSync(file) ? "ok     " : "absent "} ${file}  (optional)`);

const gitignore = existsSync(".gitignore") ? readFileSync(".gitignore", "utf8").split("\n").map((l) => l.trim()) : [];
for (const entry of ignored) {
  const ok = gitignore.includes(entry) || gitignore.includes(entry.replace(/\/$/, "")) || gitignore.includes("/" + entry);
  if (!ok) missing++;
  line(ok, `.gitignore lists ${entry}`);
}

const hasKey = Boolean(process.env.ELEVENLABS_API_KEY);
console.log(`${hasKey ? "ok     " : "absent "} ELEVENLABS_API_KEY in the environment  (needed in Phase 10 only)`);
const envFile = existsSync(".flight/env") ? readFileSync(".flight/env", "utf8") : "";
console.log(`${/^CRON_KEY=.+/m.test(envFile) ? "ok     " : "absent "} CRON_KEY in .flight/env  (needed for the cron run only)`);

const sf = spawnSync("sf", ["--version"], { encoding: "utf8" });
const sfOk = sf.status === 0;
if (!sfOk) missing++;
line(sfOk, "the sf command is on PATH", sfOk ? sf.stdout.trim().slice(0, 40) : "install the Spacefast CLI");

const branch = spawnSync("git", ["rev-parse", "--abbrev-ref", "HEAD"], { encoding: "utf8" }).stdout.trim();
console.log(`branch: ${branch || "(not a git checkout)"}`);
console.log(missing === 0 ? "Starter is complete." : `${missing} required item(s) missing.`);
process.exit(missing === 0 ? 0 : 1);
