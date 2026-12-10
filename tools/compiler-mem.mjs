// Measures the server compiler's peak memory: runs the TypedPress wasm the way `sf check` captures sources and prints
// one line, "compiler-mem: peak <MB> MB of 4096, <seconds> s, ok" (or the diagnostics). The compiler is wasm32, so it
// fails with a bare "unreachable" at 4096 MB; see docs/spikes/compiler-memory.md and the digest's "Compiler memory budget".
// Usage: node tools/compiler-mem.mjs [project root, default .]
// Reads no secret and needs no sign-in: it only compiles the local tree.
import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";

const root = path.resolve(process.argv[2] ?? ".");
const chunks = path.join(root, "node_modules", "spacefast", "dist", "chunks");
const chunk = readdirSync(chunks)
  .filter((name) => name.endsWith(".js"))
  .find((name) => readFileSync(path.join(chunks, name), "utf8").includes("async function captureSpacePressSources"));
if (!chunk) {
  console.error("compiler-mem: no spacefast chunk exports captureSpacePressSources; the CLI changed");
  process.exit(2);
}

let memory = null;
const Instance = WebAssembly.Instance;
WebAssembly.Instance = function (module, imports) {
  const instance = new Instance(module, imports);
  memory = instance.exports.memory;
  return instance;
};

const started = process.hrtime.bigint();
let outcome;
let failed = false;
try {
  const cli = await import(pathToFileURL(path.join(chunks, chunk)).href);
  const detected = await cli.detectSpacePressProject(root);
  const result = await cli.captureSpacePressSources(root, detected);
  failed = !result.ok;
  outcome = result.ok ? "ok" : JSON.stringify(result.diagnostics).slice(0, 600);
} catch (error) {
  failed = true;
  outcome = "THROWN " + error.message;
}
const seconds = Number(process.hrtime.bigint() - started) / 1e9;
const peak = memory ? Math.round(memory.buffer.byteLength / 1048576) : 0;
console.log(`compiler-mem: peak ${peak} MB of 4096, ${seconds.toFixed(1)} s, ${outcome}`);
process.exit(failed ? 1 : 0);
