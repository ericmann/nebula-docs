// Runs the daily maintenance tick once on the live Space (docs/SPEC.md 6.8 "Cron") and shows the route refuses a
// request without the secret. CRON_KEY is read from .flight/env into memory and passed to `sf crons run` as one
// argument of a spawned process (never a shell string). It is never printed, logged or written: the tool prints only
// the two status codes. Without a CRON_KEY in .flight/env it prints "Cron: NOT RUN (human)" and exits 0; it never
// sets a Space variable.
import { spawnSync } from "node:child_process";
import { existsSync, readFileSync } from "node:fs";
import { openSession } from "./lib/browser.mjs";

const PATH = "/api/cron/daily/scheduled";

function cronKey() {
  if (!existsSync(".flight/env")) return "";
  for (const line of readFileSync(".flight/env", "utf8").split("\n")) {
    const m = /^\s*CRON_KEY\s*=\s*(.*)\s*$/.exec(line);
    if (m) return m[1].replace(/^["']|["']$/g, "");
  }
  return "";
}

const key = cronKey();
if (key === "") {
  console.log("Cron: NOT RUN (human) - no CRON_KEY in .flight/env");
  process.exit(0);
}

// 1. The tick, with the bearer header, through the platform's runner.
const run = spawnSync("node", ["tools/sf.mjs", "crons", "run", PATH, "--header", `authorization: Bearer ${key}`, "--json"], { encoding: "utf8" });
const out = `${run.stdout ?? ""}`;
const status = /"status"\s*:\s*(\d{3})/.exec(out)?.[1] ?? (run.status === 0 ? "ok" : "failed");
console.log(`with the key: ${status}`);

// 2. The same path with no header: the route must answer 404.
const session = await openSession();
if (!session) {
  console.log("without a key: not checked (Session: UNAVAILABLE (human))");
  process.exit(status === "204" ? 0 : 1);
}
const res = await session.context.request.get(session.base + PATH, { maxRedirects: 0 });
console.log(`without a key: ${res.status()}`);
await session.browser.close();
process.exit(status === "204" && res.status() === 404 ? 0 : 1);
