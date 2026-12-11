// The film's own lint (SPEC 6.8, SPEC 7 "video:check"): the script against its budget and its shots, and the motion
// rules a pattern can check in every composition. Prints one line per problem; exits 1 when there is any, else 0.
// Usage: node video/tools/lint.mjs [--root <video dir>]
import { spawnSync } from "node:child_process";
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const here = dirname(fileURLToPath(import.meta.url));
const args = process.argv.slice(2);
const rootAt = args.indexOf("--root");
const root = rootAt >= 0 && args[rootAt + 1] ? resolve(args[rootAt + 1]) : resolve(here, "..");

const problems = [];
function fail(where, what) {
  problems.push(`${where}: ${what}`);
}

function readJson(name) {
  const path = join(root, name);
  if (!existsSync(path)) {
    fail(name, "missing");
    return null;
  }
  try {
    return JSON.parse(readFileSync(path, "utf8"));
  } catch (error) {
    fail(name, `not JSON (${error.message})`);
    return null;
  }
}

// ---------------------------------------------------------------------------
// Script and shots

const film = readJson("film.config.json");
const script = readJson("script.json");
const shotsFile = readJson("shots.json");

const shotIds = new Set();
if (shotsFile) {
  if (!Array.isArray(shotsFile.shots)) fail("shots.json", '"shots" is not a list');
  else
    for (const shot of shotsFile.shots) {
      if (!shot || typeof shot.id !== "string" || shot.id === "") fail("shots.json", "a shot has no id");
      else if (shotIds.has(shot.id)) fail("shots.json", `shot "${shot.id}" is listed twice`);
      else shotIds.add(shot.id);
    }
}

if (script) {
  if (!Array.isArray(script.scenes)) fail("script.json", '"scenes" is not a list');
  else {
    let spoken = 0;
    const seen = new Set();
    for (const [i, scene] of script.scenes.entries()) {
      const name = scene && typeof scene.id === "string" && scene.id !== "" ? scene.id : `scene ${i + 1}`;
      for (const key of ["id", "chapter", "text", "source"]) {
        const v = scene ? scene[key] : undefined;
        const empty = v === undefined || v === null || (typeof v === "string" && v.trim() === "") || (Array.isArray(v) && v.length === 0);
        if (empty) fail(`script.json ${name}`, `lacks "${key}"`);
      }
      if (scene && typeof scene.id === "string") {
        if (seen.has(scene.id)) fail(`script.json ${name}`, "id is used twice");
        seen.add(scene.id);
      }
      const said = scene && typeof scene.say === "string" && scene.say.trim() !== "" ? scene.say : scene && typeof scene.text === "string" ? scene.text : "";
      spoken += said.length;
      const shots = scene && Array.isArray(scene.shots) ? scene.shots : [];
      if (shots.length === 0) fail(`script.json ${name}`, "has no shot");
      for (const s of shots) if (!shotIds.has(s)) fail(`script.json ${name}`, `names shot "${s}", which is not in shots.json`);
    }
    const max = film && film.narration ? film.narration.maxScriptChars : undefined;
    if (typeof max !== "number") fail("film.config.json", "narration.maxScriptChars is missing");
    else if (spoken > max) fail("script.json", `spoken text is ${spoken} characters, over narration.maxScriptChars (${max})`);
  }
}

// ---------------------------------------------------------------------------
// Motion rules in the compositions

/** The text of a balanced {...} starting at `start` (quotes and nesting respected), or null. */
function objectAt(src, start) {
  if (src[start] !== "{") return null;
  let depth = 0;
  let quote = "";
  for (let i = start; i < src.length; i++) {
    const ch = src[i];
    if (quote !== "") {
      if (ch === "\\") i++;
      else if (ch === quote) quote = "";
      continue;
    }
    if (ch === '"' || ch === "'" || ch === "`") quote = ch;
    else if (ch === "{") depth++;
    else if (ch === "}") {
      depth--;
      if (depth === 0) return src.slice(start, i + 1);
    }
  }
  return null;
}

/** The top-level argument texts of a call whose "(" is at `open`. */
function callArgs(src, open) {
  const out = [];
  let depth = 0;
  let quote = "";
  let from = open + 1;
  for (let i = open; i < src.length; i++) {
    const ch = src[i];
    if (quote !== "") {
      if (ch === "\\") i++;
      else if (ch === quote) quote = "";
      continue;
    }
    if (ch === '"' || ch === "'" || ch === "`") quote = ch;
    else if (ch === "(" || ch === "{" || ch === "[") depth++;
    else if (ch === ")" || ch === "}" || ch === "]") {
      depth--;
      if (depth === 0) {
        out.push(src.slice(from, i).trim());
        return out;
      }
    } else if (ch === "," && depth === 1) {
      out.push(src.slice(from, i).trim());
      from = i + 1;
    }
  }
  return out;
}

/** Top-level keys of an object literal's text. */
function topKeys(obj) {
  const keys = new Map();
  let depth = 0;
  let quote = "";
  let token = "";
  let i = 1;
  let key = null;
  let valueStart = -1;
  const flush = (end) => {
    if (key !== null) keys.set(key, obj.slice(valueStart, end).trim());
    key = null;
  };
  for (; i < obj.length - 1; i++) {
    const ch = obj[i];
    if (quote !== "") {
      if (ch === "\\") i++;
      else if (ch === quote) quote = "";
      if (depth === 0 && key === null) token += ch;
      continue;
    }
    if (ch === '"' || ch === "'" || ch === "`") {
      quote = ch;
      if (depth === 0 && key === null) token += ch;
      continue;
    }
    if (ch === "{" || ch === "[" || ch === "(") depth++;
    else if (ch === "}" || ch === "]" || ch === ")") depth--;
    if (depth !== 0) continue;
    if (ch === ":" && key === null) {
      key = token.trim().replace(/^["'`]|["'`]$/g, "");
      token = "";
      valueStart = i + 1;
    } else if (ch === ",") {
      flush(i);
      token = "";
    } else if (key === null) token += ch;
  }
  flush(obj.length - 1);
  return keys;
}

const POSITION_OR_SCALE = new Set(["x", "y", "xPercent", "yPercent", "left", "top", "right", "bottom", "scale", "scaleX", "scaleY", "translateX", "translateY"]);
const GSAP_DEFAULT_DURATION = 0.5;

function lintTweens(file, src) {
  const re = /\.(to|from|fromTo)\s*\(/g;
  let m = re.exec(src);
  while (m !== null) {
    const open = m.index + m[0].length - 1;
    const kind = m[1];
    const line = src.slice(0, m.index).split("\n").length;
    m = re.exec(src);
    const argsText = callArgs(src, open);
    const varsText = kind === "fromTo" ? argsText[2] : argsText[1];
    if (!varsText || !varsText.startsWith("{")) continue;
    const vars = objectAt(varsText, 0);
    if (vars === null) continue;
    const keys = topKeys(vars);
    if (kind === "fromTo") {
      const fromVars = argsText[1] && argsText[1].startsWith("{") ? objectAt(argsText[1], 0) : null;
      if (fromVars) for (const [k] of topKeys(fromVars)) if (!keys.has(k)) keys.set(k, "");
    }
    const where = `${file}:${line}`;
    const easeText = keys.get("ease");
    if (easeText === undefined) {
      fail(where, `a .${kind}() tween has no ease`);
      continue;
    }
    const ease = easeText.replace(/^["'`]|["'`]$/g, "");
    if (/bounce|elastic|back/i.test(ease)) fail(where, `ease "${ease}" bounces or overshoots`);
    const durationText = keys.get("duration");
    const duration = durationText === undefined ? GSAP_DEFAULT_DURATION : Number(durationText);
    if (!Number.isFinite(duration)) continue;
    if (ease === "none" && duration < 4) fail(where, `ease "none" on a ${duration} s tween (only a drift of 4 s or more may be linear)`);
    let moves = false;
    for (const [k] of keys) if (POSITION_OR_SCALE.has(k)) moves = true;
    if (moves && duration < 0.3) fail(where, `a position or scale tween of ${duration} s (at least 0.3 s)`);
  }
}

function compositionFiles() {
  const files = [];
  if (existsSync(join(root, "index.html"))) files.push("index.html");
  const dir = join(root, "compositions");
  const walk = (rel) => {
    for (const name of readdirSync(join(root, rel)).sort()) {
      const path = join(rel, name);
      if (name.endsWith(".html")) files.push(path);
      else if (!name.includes(".") && existsSync(join(root, path))) {
        try {
          walk(path);
        } catch {
          // not a directory
        }
      }
    }
  };
  if (existsSync(dir)) walk("compositions");
  return files;
}

for (const file of compositionFiles()) lintTweens(file, readFileSync(join(root, file), "utf8"));

// ---------------------------------------------------------------------------
// The root's timing is written by build.mjs from the narration; it must be current.

if (existsSync(join(root, "tools", "build.mjs")) && existsSync(join(root, "narration.lock.json"))) {
  const run = spawnSync(process.execPath, [join(root, "tools", "build.mjs"), "--check"], { encoding: "utf8" });
  if (run.status !== 0) fail("index.html", (run.stderr || run.stdout || "build.mjs --check failed").trim());
}

// ---------------------------------------------------------------------------

for (const p of problems) console.log(`lint: ${p}`);
console.log(problems.length === 0 ? "lint: ok" : `lint: ${problems.length} problem${problems.length === 1 ? "" : "s"}`);
process.exit(problems.length === 0 ? 0 : 1);
