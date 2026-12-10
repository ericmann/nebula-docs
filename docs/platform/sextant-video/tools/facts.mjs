// The flight's own counts for chapter 9 (SPEC 6.8 row 9), read at run time and never typed by hand:
// tasks done (in total and by phase) from docs/PROGRESS.md, the test count from `npm test -- --run`, and the review
// rounds from the build pipeline's state file named by --state (its "round"); without --state the last count in
// video/facts.json is kept. Writes video/facts.json; scenes read their counts from it.
// Usage: node video/tools/facts.mjs [--no-tests] [--state <file>]   (--no-tests keeps the last test count)
import { spawnSync } from "node:child_process";
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const videoDir = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const repo = resolve(videoDir, "..");
const out = join(videoDir, "facts.json");
const previous = existsSync(out) ? JSON.parse(readFileSync(out, "utf8")) : {};

const progress = readFileSync(join(repo, "docs", "PROGRESS.md"), "utf8");
const byPhase = {};
let tasks = 0;
let blocked = 0;
let total = 0;
for (const line of progress.split("\n")) {
  const m = line.match(/^- \[(.)\] ([A-Z]+\d*)-\d+/);
  if (!m) continue;
  total += 1;
  if (m[1] === "x") {
    tasks += 1;
    byPhase[m[2]] = (byPhase[m[2]] || 0) + 1;
  } else if (m[1] === "!") blocked += 1;
}

let tests = previous.tests ?? null;
let testFiles = previous.testFiles ?? null;
if (!process.argv.includes("--no-tests")) {
  const run = spawnSync("npm", ["test", "--", "--run"], { cwd: repo, encoding: "utf8" });
  const text = (run.stdout || "") + (run.stderr || "");
  const t = text.match(/Tests\s+(\d+) passed/);
  const f = text.match(/Test Files\s+(\d+) passed/);
  if (run.status !== 0 || !t) {
    console.error("facts: npm test -- --run did not pass; no test count written");
    process.exit(1);
  }
  tests = Number(t[1]);
  testFiles = f ? Number(f[1]) : null;
}

let reviewRounds = previous.reviewRounds ?? 0;
const stateAt = process.argv.indexOf("--state");
const statePath = stateAt >= 0 && process.argv[stateAt + 1] ? resolve(process.argv[stateAt + 1]) : null;
if (statePath !== null && existsSync(statePath)) {
  const state = JSON.parse(readFileSync(statePath, "utf8"));
  reviewRounds = Number(state.round) || 0;
}

const facts = { tasks, tasksPlanned: total, tasksBlocked: blocked, byPhase, tests, testFiles, reviewRounds };
writeFileSync(out, JSON.stringify(facts, null, 2) + "\n");
console.log(`facts: ${tasks} of ${total} tasks done, ${tests} tests, ${reviewRounds} review rounds`);
