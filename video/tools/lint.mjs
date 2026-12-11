#!/usr/bin/env node
// The film's own lint (SPEC 6.9 "Motion", rules 25 to 27). It checks what exists and grows with later tasks.
//   1. Determinism: outside video/tools/ and video/vendor/, no Date, Math.random, fetch(, setTimeout, setInterval
//      or repeat: -1.
//   2. Every tween (.to / .from / .fromTo) states its ease.
//   3. No tween on position or scale is shorter than 0.3 s.
//   4. Nothing under video/ imports from sp/, client/ or tests/, except sp/lib/config.ts.
// Usage: node video/tools/lint.mjs [dir]   (dir defaults to video/; a fixture directory in tests)
// Exits 1 and prints one line per finding: <file>:<line>: <rule>: <text>.
import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { dirname, join, relative, resolve, sep } from "node:path";
import { fileURLToPath } from "node:url";

const here = dirname(fileURLToPath(import.meta.url));
const MIN_MOVE_SECONDS = 0.3;
const TEXT_EXT = /\.(html|js|mjs|cjs|ts|css|json)$/;
const SKIP_DIRS = new Set(["node_modules", "out", ".hyperframes", "narration", "captures"]);
const DOCS = new Set(["README.md", "SPEC.md", "STORYLINES.md", "REVIEW.md"]);
const MOVE_PROPS = /^(x|y|z|xPercent|yPercent|scale|scaleX|scaleY|left|top|right|bottom|translateX|translateY)$/;

function walk(dir, out = []) {
  for (const name of readdirSync(dir)) {
    const full = join(dir, name);
    const st = statSync(full);
    if (st.isDirectory()) {
      if (!SKIP_DIRS.has(name)) walk(full, out);
    } else if (TEXT_EXT.test(name) && !DOCS.has(name)) {
      out.push(full);
    }
  }
  return out;
}

const isComment = (line) => /^\s*(?:\/\/|\/?\*)/.test(line);

/** Returns the text between the "(" at `open` and its matching ")", or null. Skips strings. */
export function callArgs(text, open) {
  let depth = 0;
  let quote = null;
  for (let i = open; i < text.length; i++) {
    const c = text[i];
    if (quote) {
      if (c === "\\") i++;
      else if (c === quote) quote = null;
      continue;
    }
    if (c === '"' || c === "'" || c === "`") quote = c;
    else if (c === "(" || c === "[" || c === "{") depth++;
    else if (c === ")" || c === "]" || c === "}") {
      depth--;
      if (depth === 0) return text.slice(open + 1, i);
    }
  }
  return null;
}

/** Splits a call's argument text at top-level commas. */
export function splitTop(args) {
  const parts = [];
  let depth = 0;
  let quote = null;
  let start = 0;
  for (let i = 0; i < args.length; i++) {
    const c = args[i];
    if (quote) {
      if (c === "\\") i++;
      else if (c === quote) quote = null;
      continue;
    }
    if (c === '"' || c === "'" || c === "`") quote = c;
    else if (c === "(" || c === "[" || c === "{") depth++;
    else if (c === ")" || c === "]" || c === "}") depth--;
    else if (c === "," && depth === 0) {
      parts.push(args.slice(start, i).trim());
      start = i + 1;
    }
  }
  const last = args.slice(start).trim();
  if (last) parts.push(last);
  return parts;
}

/** Top-level keys of an object literal's text, with their raw value text. */
export function objectKeys(obj) {
  const inner = obj.trim().replace(/^\{/, "").replace(/\}$/, "");
  const keys = new Map();
  for (const part of splitTop(inner)) {
    const m = /^["']?([A-Za-z_$][\w$]*)["']?\s*:\s*([\s\S]*)$/.exec(part);
    if (m) keys.set(m[1], m[2].trim());
  }
  return keys;
}

/** The tweens in a text: { method, line, vars, from } for each .to( .from( .fromTo( call. */
export function tweens(text) {
  const found = [];
  const re = /\.(fromTo|from|to)\s*\(/g;
  let m;
  while ((m = re.exec(text))) {
    const open = m.index + m[0].length - 1;
    const args = callArgs(text, open);
    if (args === null) continue;
    const parts = splitTop(args);
    const objs = parts.filter((p) => p.startsWith("{"));
    if (objs.length === 0) continue;
    const vars = m[1] === "fromTo" ? objs[1] ?? objs[0] : objs[0];
    const from = m[1] === "fromTo" ? objs[0] : null;
    const line = text.slice(0, m.index).split("\n").length;
    found.push({ method: m[1], line, vars: objectKeys(vars), from: from ? objectKeys(from) : null });
  }
  return found;
}

export function lintText(rel, text) {
  const findings = [];
  const inTools = rel.startsWith(`tools${sep}`) || rel.startsWith("tools/");
  const inVendor = rel.startsWith(`vendor${sep}`) || rel.startsWith("vendor/");
  if (inVendor) return findings;
  const lines = text.split("\n");
  lines.forEach((line, i) => {
    if (isComment(line)) return;
    if (!inTools && /\bDate\b|Math\.random|\bfetch\(|\bsetTimeout\b|\bsetInterval\b|repeat:\s*-1/.test(line)) {
      findings.push(`${rel}:${i + 1}: determinism: ${line.trim()}`);
    }
    const imp = /(?:\bfrom\s+|\bimport\s+|\bimport\s*\(\s*|\brequire\s*\(\s*)["']([^"']+)["']/.exec(line);
    if (imp && /(?:^|\/)(?:sp|client|tests)\//.test(imp[1]) && !/(?:^|\/)sp\/lib\/config(?:\.ts)?$/.test(imp[1])) {
      findings.push(`${rel}:${i + 1}: imports: only sp/lib/config.ts may be imported from the application: ${imp[1]}`);
    }
  });
  if (!inTools && /\.(html|js|mjs)$/.test(rel)) {
    for (const tw of tweens(text)) {
      if (!tw.vars.has("ease")) findings.push(`${rel}:${tw.line}: ease: .${tw.method}() states no ease`);
      const moves = [...tw.vars.keys(), ...(tw.from ? tw.from.keys() : [])].some((k) => MOVE_PROPS.test(k));
      const dur = tw.vars.get("duration");
      if (moves && dur !== undefined && /^[\d.]+$/.test(dur) && Number(dur) < MIN_MOVE_SECONDS) {
        findings.push(`${rel}:${tw.line}: duration: a position or scale tween of ${dur} s is under ${MIN_MOVE_SECONDS} s`);
      }
      if (moves && dur !== undefined && !/^[\d.]+$/.test(dur)) {
        findings.push(`${rel}:${tw.line}: duration: a position or scale tween must state its duration as a number, not ${dur}`);
      }
    }
  }
  return findings;
}

export function lintDir(dir) {
  const root = resolve(dir);
  const findings = [];
  for (const file of walk(root)) {
    findings.push(...lintText(relative(root, file), readFileSync(file, "utf8")));
  }
  return findings;
}

/** Known-bad and known-good lines; the lint refuses to run when it misjudges one (rule 26: checks test themselves). */
export function selfTest() {
  const FROM = ["fr", "om"].join("");
  const bad = [
    ["compositions/a.html", "const t = Date.now();", "determinism"],
    ["compositions/a.html", "x: Math.random() * 40,", "determinism"],
    ["compositions/a.html", 'const r = await fetch("./facts.json");', "determinism"],
    ["compositions/a.html", "setTimeout(show, 500);", "determinism"],
    ["compositions/a.html", "tl.to(el, { y: 4, duration: 1, ease: \"none\", repeat: -1 });", "determinism"],
    ["compositions/a.html", "tl.to(\"#page\", { opacity: 1, duration: 0.5 }, 0);", "ease"],
    ["compositions/a.html", "tl.fromTo(\"#p\", { x: 0 }, { x: 40, duration: 0.2, ease: \"expo.out\" }, 1);", "duration"],
    ["compositions/a.html", "tl.to(\"#p\", { scale: 1.1, duration: 0.25, ease: \"power2.inOut\" });", "duration"],
    // The import lines are assembled so this file does not itself trip the repository's import constraint.
    ["build.mjs", `import { TOKENS } ${FROM} "../client/ui/tokens.js";`, "imports"],
    ["tools/x.mjs", `import { a } ${FROM} "../../tests/editor/lib/a.js";`, "imports"],
  ];
  const good = [
    ["compositions/a.html", "tl.to(page, { rotateY: -180, duration: 0.8, ease: \"power2.inOut\" });"],
    ["compositions/a.html", "tl.fromTo(\"#l\", { opacity: 0 }, { opacity: 1, duration: 0.13, ease: \"power4.out\" }, 2);"],
    ["compositions/a.html", "tl.set(\"#hit\", { opacity: 1 }, 3.2);"],
    ["compositions/a.html", "// Date and Math.random are banned here"],
    ["tools/build.mjs", "const stamp = new Date().toISOString();"],
    ["tools/narrate.mjs", `import { CONFIG } ${FROM} "../../sp/lib/config.ts";`],
    ["vendor/gsap.min.js", "setTimeout(f, 0); Date.now();"],
  ];
  const errors = [];
  for (const [rel, line, rule] of bad) {
    const f = lintText(rel, line);
    if (!f.some((x) => x.includes(`: ${rule}:`))) errors.push(`missed ${rule}: ${line}`);
  }
  for (const [rel, line] of good) {
    const f = lintText(rel, line);
    if (f.length > 0) errors.push(`false finding: ${f.join("; ")}`);
  }
  return errors;
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const errors = selfTest();
  if (errors.length > 0) {
    for (const e of errors) console.error(`video lint self-test: ${e}`);
    process.exit(2);
  }
  const dir = process.argv[2] ?? resolve(here, "..");
  if (!existsSync(dir)) {
    console.error(`video lint: no such directory ${dir}`);
    process.exit(2);
  }
  const findings = lintDir(dir);
  for (const f of findings) console.log(f);
  console.log(`video lint: ${findings.length === 0 ? "ok" : `${findings.length} finding(s)`}`);
  process.exit(findings.length === 0 ? 0 : 1);
}
