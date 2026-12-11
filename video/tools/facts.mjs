#!/usr/bin/env node
// The flight's own counts for chapter 9 (SPEC 6.9: "any count shown is read from docs/PROGRESS.md, the test run and
// .kukulu/state.json at build time by video/tools/facts.mjs, never typed"). Writes video/facts.json, which
// build.mjs uses to fill the script's {fact:...} tokens. A fact that cannot be read is left out, and the scene
// naming it then falls back to its number-free wording.
//   tasksDone, tasksTotal, tasksBlocked   docs/PROGRESS.md checkboxes ([x] done, [!] blocked, any box counts to total)
//   unitTests                             "Tests N passed" from a fresh `npm test -- --run`
//   editorTests                           "N passed" from a fresh `npm run test:editor` (Playwright's list reporter)
//   testsPassing                          unitTests + editorTests, only when both were read
//   reviewRounds                          "round" in .kukulu/state.json
//   tables                                tables declared in sp/schema.ts, not counting the spike tables
// Usage: node video/tools/facts.mjs [--no-tests]   (--no-tests keeps the test counts already in facts.json)
import { spawnSync } from "node:child_process";
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const videoDir = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const repo = resolve(videoDir, "..");
const outPath = join(videoDir, "facts.json");
const previous = existsSync(outPath) ? JSON.parse(readFileSync(outPath, "utf8")) : {};

export function progressFacts(text) {
  let done = 0;
  let total = 0;
  let blocked = 0;
  for (const line of text.split("\n")) {
    const m = /^- \[(.)\] [A-Z]+\d*-\d+/.exec(line);
    if (!m) continue;
    total++;
    if (m[1] === "x") done++;
    else if (m[1] === "!") blocked++;
  }
  return total > 0 ? { tasksDone: done, tasksTotal: total, tasksBlocked: blocked } : {};
}

export function schemaTables(text) {
  const names = [...text.matchAll(/^export const (\w+) = table\(/gm)].map((m) => m[1]);
  const app = names.filter((n) => !/^spike/i.test(n));
  return app.length > 0 ? app.length : null;
}

// ANSI colour codes would split "Tests  616 passed" in a terminal; strip them before matching.
const plain = (s) => s.replace(/\x1b\[[0-9;]*m/g, "");

function run(args) {
  const res = spawnSync("npm", args, { cwd: repo, encoding: "utf8", env: { ...process.env, CI: "1", FORCE_COLOR: "0" } });
  return { ok: res.status === 0, text: plain((res.stdout || "") + (res.stderr || "")) };
}

const facts = {};
const progressPath = join(repo, "docs", "PROGRESS.md");
if (existsSync(progressPath)) Object.assign(facts, progressFacts(readFileSync(progressPath, "utf8")));

if (process.argv.includes("--no-tests")) {
  for (const k of ["unitTests", "editorTests"]) if (typeof previous[k] === "number") facts[k] = previous[k];
} else {
  const unit = run(["test", "--", "--run"]);
  const u = /Tests\s+(\d+)\s+passed/.exec(unit.text);
  if (unit.ok && u) facts.unitTests = Number(u[1]);
  else console.error("facts: npm test -- --run did not pass or printed no total; unitTests left out");
  const editor = run(["run", "test:editor"]);
  const e = /^\s*(\d+)\s+passed\b/m.exec(editor.text);
  if (editor.ok && e) facts.editorTests = Number(e[1]);
  else console.error("facts: npm run test:editor did not pass or printed no total; editorTests left out");
}
if (typeof facts.unitTests === "number" && typeof facts.editorTests === "number") {
  facts.testsPassing = facts.unitTests + facts.editorTests;
}

const statePath = join(repo, ".kukulu", "state.json");
if (existsSync(statePath)) {
  try {
    const round = JSON.parse(readFileSync(statePath, "utf8")).round;
    if (Number.isInteger(round) && round >= 0) facts.reviewRounds = round;
  } catch {
    console.error("facts: .kukulu/state.json is not readable JSON; reviewRounds left out");
  }
}

const schemaPath = join(repo, "sp", "schema.ts");
if (existsSync(schemaPath)) {
  const n = schemaTables(readFileSync(schemaPath, "utf8"));
  if (n !== null) facts.tables = n;
}

// Keys in a fixed order, so the same inputs write the same file.
const ORDER = ["tasksDone", "tasksTotal", "tasksBlocked", "unitTests", "editorTests", "testsPassing", "reviewRounds", "tables"];
const ordered = {};
for (const k of ORDER) if (k in facts) ordered[k] = facts[k];
writeFileSync(outPath, JSON.stringify(ordered, null, 2) + "\n");
console.log(`facts: ${ORDER.map((k) => `${k}=${k in ordered ? ordered[k] : "-"}`).join(" ")}`);
