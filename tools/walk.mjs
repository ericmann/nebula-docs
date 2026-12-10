// Runs a live walk: node tools/walk.mjs <name> loads tools/walks/<name>.mjs and runs its exported `steps` in order.
// A walk module exports `steps`: an array of { name, run: async (ctx) => string | void } where ctx = { page, base, browser, context }.
// Prints one line per step (ok/FAIL, name, short detail; never a secret or a query string) and a final count.
// Exit 0 when all pass, 1 on a failure (or no such walk), 4 without a session.
import { existsSync } from "node:fs";
import { resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { openSession } from "./lib/browser.mjs";

const name = process.argv[2];
const file = name ? resolve("tools/walks", `${name}.mjs`) : null;
if (!file || !existsSync(file)) {
  console.log(`no such walk: ${name ?? "(none given)"}`);
  process.exit(1);
}
const walk = await import(pathToFileURL(file).href);
const steps = walk.steps ?? [];

function clean(text) {
  return String(text ?? "")
    .replace(/https?:\/\/\S+/g, (u) => u.split("?")[0])
    .replace(/\?\S*/g, "")
    .replace(/\s+/g, " ")
    .slice(0, 160);
}

const session = await openSession(walk.viewport ? { viewport: walk.viewport } : {});
if (!session) {
  console.log("Session: UNAVAILABLE (human)");
  process.exit(4);
}
let passed = 0;
let failed = 0;
try {
  for (const step of steps) {
    try {
      const detail = await step.run(session);
      passed++;
      console.log(`ok   ${step.name}${detail ? ` - ${clean(detail)}` : ""}`);
    } catch (error) {
      failed++;
      console.log(`FAIL ${step.name} - ${clean(error && error.message ? error.message : error)}`);
      if (walk.stopOnFailure !== false) break;
    }
  }
} finally {
  await session.browser.close();
}
console.log(`${passed} passed, ${failed} failed, ${steps.length - passed - failed} not run`);
process.exit(failed > 0 ? 1 : 0);
