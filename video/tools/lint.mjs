#!/usr/bin/env node
// The film's own lint (SPEC 6.9 "Motion", rules 25 to 27). It checks what exists and grows with later tasks.
//   1. Determinism: outside video/tools/ and video/vendor/, no Date, Math.random, fetch(, setTimeout, setInterval
//      or repeat: -1.
//   2. Every tween (.to / .from / .fromTo) states its ease.
//   3. No tween on position or scale is shorter than 0.3 s.
//   4. Nothing under video/ imports from sp/, client/ or tests/, except sp/lib/config.ts.
//   5. script.json: schema, character budget, banned words, 12 to 30 words a scene, every chapter 1 to 10 present,
//      a length at a normal speaking rate inside length.minSeconds..maxSeconds, no typed number in chapter 9.
//   6. shots.json: schema, story order, known capture steps, and every shot script.json names is listed.
//   7. sound.json: a bed only when one is recorded as present, every event names a scene of script.json and a sound
//      with takes, and every <audio> in index.html has an id (one without is left out of the mix).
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
const NAMED_EASE = /^(?:none|linear|(?:power[0-4]|sine|expo|circ|quad|cubic|quart|quint|strong)(?:\.(?:in|out|inOut))?)$/;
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
  if (/^compositions[\\/].*\.html$/.test(rel) && /assets\/captures\//.test(text) && !/NDCamera\.follow\(|\.drift\(|\.glide\(/.test(text)) {
    findings.push(`${rel}:1: camera: a scene that shows a capture attaches a camera move (NDCamera.follow, drift or glide)`);
  }
  if (!inTools && /\.(html|js|mjs)$/.test(rel)) {
    for (const tw of tweens(text)) {
      if (!tw.vars.has("ease")) findings.push(`${rel}:${tw.line}: ease: .${tw.method}() states no ease`);
      const moves = [...tw.vars.keys(), ...(tw.from ? tw.from.keys() : [])].some((k) => MOVE_PROPS.test(k));
      const dur = tw.vars.get("duration");
      if (moves && dur !== undefined && /^[\d.]+$/.test(dur) && Number(dur) < MIN_MOVE_SECONDS) {
        findings.push(`${rel}:${tw.line}: duration: a position or scale tween of ${dur} s is under ${MIN_MOVE_SECONDS} s`);
      }
      const ease = tw.vars.get("ease");
      if (ease !== undefined) {
        const m = /^["']([A-Za-z0-9.]+)(?:\([^)]*\))?["']$/.exec(ease);
        if (!m) findings.push(`${rel}:${tw.line}: ease: name the ease as a string, not ${ease}`);
        else if (/^(back|elastic|bounce)/i.test(m[1])) findings.push(`${rel}:${tw.line}: ease: ${m[1]} overshoots; nothing may overshoot by more than 2%`);
        else if (!NAMED_EASE.test(m[1])) findings.push(`${rel}:${tw.line}: ease: ${m[1]} is not a named ease`);
      }
      // dur(...) is the shared floor of video/lib/paper.js: Math.max(MIN_MOVE, seconds), MIN_MOVE = 0.3.
      const localFloor = /function dur\(\w+\)\s*\{\s*return Math\.max\(MIN_MOVE,/.test(text) && /MIN_MOVE = 0\.3;/.test(text);
      const guarded =
        dur !== undefined && ((/^dur\(/.test(dur) && localFloor) || (/^(?:P|NDPaper|window\.NDPaper)\.dur\(/.test(dur) && /window\.NDPaper/.test(text) && paperFloor.ok));
      if (moves && dur !== undefined && !/^[\d.]+$/.test(dur) && !guarded) {
        findings.push(`${rel}:${tw.line}: duration: a position or scale tween must state its duration as a number, not ${dur}`);
      }
    }
  }
  return findings;
}

// ---- The script (SPEC 6.9 "Script"; P10-03) ----

/** Words a TTS voice reads in a second at a normal rate (150 words a minute), and the pause between scenes. */
export const WORDS_PER_SECOND = 2.5;
export const SCENE_GAP_SECONDS = 0.5;
const SCENE_KEYS = new Set(["id", "chapter", "text", "say", "fallback", "shots"]);
const FACT = /\{fact:[A-Za-z]+\}/g;
const BANNED = [
  [/\brevolution(?:ary|ize|ise)\b/i, "revolutionary"],
  [/\bunlock/i, "unlock"],
  [/\bseamless/i, "seamless"],
  [/\bsupercharge/i, "supercharge"],
  [/\bgame[- ]?changer/i, "game-changer"],
  [/\beffortless/i, "effortless"],
  [/\bin seconds\b/i, "in seconds"],
  [/\b(?:best|fastest|easiest|simplest|greatest|ultimate|world-class|most powerful|unmatched|unbeatable)\b/i, "superlative"],
  [/\breplace(?:s|ment for)? (?:Microsoft )?Word\b/i, "replaces Word"],
  [/\b(?:January|February|March|April|May|June|July|August|September|October|November|December)\b/, "a date"],
  [/\b(?:19|20)\d\d\b/, "a year"],
  [/\$\s?\d|\bprice|\bpricing\b|\bper month\b|\bfree of charge\b/i, "a price"],
  [/\bcustomers?\b/i, "a customer"],
];

export function wordsOf(text) {
  return text.replace(FACT, "N").split(/\s+/).filter(Boolean).length;
}

/** Findings for a parsed script against the film config; `name` labels each line. */
export function lintScriptData(scenes, config, name = "script.json") {
  const out = [];
  const bad = (msg) => out.push(`${name}: script: ${msg}`);
  if (!Array.isArray(scenes)) {
    bad("the script is an ordered list of scenes");
    return out;
  }
  const ids = new Set();
  let lastChapter = 0;
  let chars = 0;
  let words = 0;
  const chapters = new Set();
  scenes.forEach((sc, i) => {
    const at = `scene ${i + 1}${sc && sc.id ? ` (${sc.id})` : ""}`;
    if (!sc || typeof sc !== "object") return bad(`${at}: not an object`);
    for (const k of Object.keys(sc)) if (!SCENE_KEYS.has(k)) bad(`${at}: unknown key ${k}`);
    if (typeof sc.id !== "string" || !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(sc.id)) bad(`${at}: id must be lower-case words joined by "-"`);
    else if (ids.has(sc.id)) bad(`${at}: duplicate id`);
    else ids.add(sc.id);
    if (!Number.isInteger(sc.chapter) || sc.chapter < 1 || sc.chapter > 10) bad(`${at}: chapter must be 1 to 10`);
    else {
      if (sc.chapter < lastChapter) bad(`${at}: chapter ${sc.chapter} comes after chapter ${lastChapter}`);
      lastChapter = Math.max(lastChapter, sc.chapter);
      chapters.add(sc.chapter);
    }
    if (typeof sc.text !== "string" || sc.text.trim() === "") return bad(`${at}: text is required`);
    if (sc.say !== undefined && (typeof sc.say !== "string" || sc.say.trim() === "")) bad(`${at}: say must be text when present`);
    if (sc.fallback !== undefined && typeof sc.fallback !== "string") bad(`${at}: fallback must be text when present`);
    if (!Array.isArray(sc.shots) || sc.shots.some((x) => typeof x !== "string" || x === "")) bad(`${at}: shots must be a list of shot ids`);
    const spoken = sc.say ?? sc.text;
    const variants = [sc.text, spoken, ...(sc.fallback ? [sc.fallback] : [])];
    for (const v of variants) {
      const n = wordsOf(v);
      if (n < 12 || n > 30) bad(`${at}: ${n} words; a scene has 12 to 30`);
      for (const [re, label] of BANNED) if (re.test(v)) bad(`${at}: banned (${label}): ${v}`);
      if (/tracked changes/i.test(v) && !/\b(?:no|not|never)\b/i.test(v)) bad(`${at}: tracked changes are mentioned only to say they are not here`);
      if (sc.chapter > 1 && v.includes("?")) bad(`${at}: no questions after chapter 1`);
    }
    const facts = sc.text.match(FACT) ?? [];
    if (facts.length > 0 && !sc.fallback) bad(`${at}: a scene with {fact:...} needs a fallback without numbers`);
    if (sc.fallback && FACT.test(sc.fallback)) bad(`${at}: the fallback may not use {fact:...}`);
    FACT.lastIndex = 0;
    if (sc.chapter === 9) {
      for (const v of [sc.text, sc.fallback ?? ""]) {
        if (/\d/.test(v.replace(FACT, ""))) bad(`${at}: chapter 9 never types a number; use a {fact:...} token`);
      }
    }
    chars += Math.max(...variants.map((v) => v.length));
    words += wordsOf(spoken);
  });
  for (let c = 1; c <= 10; c++) if (!chapters.has(c)) bad(`chapter ${c} has no scene`);
  const max = config?.narration?.maxScriptChars;
  if (typeof max !== "number") bad("film.config.json has no narration.maxScriptChars");
  else if (chars > max) bad(`${chars} characters, over narration.maxScriptChars ${max}`);
  const seconds = words / WORDS_PER_SECOND + SCENE_GAP_SECONDS * scenes.length;
  const lo = config?.length?.minSeconds;
  const hi = config?.length?.maxSeconds;
  if (typeof lo !== "number" || typeof hi !== "number") bad("film.config.json has no length.minSeconds/maxSeconds");
  else if (seconds < lo || seconds > hi) bad(`about ${seconds.toFixed(0)} s at a normal rate, outside ${lo} to ${hi} s`);
  return out;
}

export function lintScript(videoDir) {
  const path = join(videoDir, "script.json");
  if (!existsSync(path)) return [];
  let scenes;
  try {
    scenes = JSON.parse(readFileSync(path, "utf8"));
  } catch (err) {
    return [`script.json: script: not valid JSON: ${err.message}`];
  }
  const config = JSON.parse(readFileSync(join(videoDir, "film.config.json"), "utf8"));
  return lintScriptData(scenes, config);
}

// ---- The shot list (SPEC 6.9 "Capture"; P10-05) ----

const SHOT_KEYS = new Set(["id", "persona", "path", "steps", "after", "targets", "writes", "fullPage", "closeUp", "note", "navigate", "static"]);

/** Findings for the shot list against the script; `steps` is the set of step names the capture tool knows. */
export function lintShotsData(scenes, file, steps, name = "shots.json") {
  const out = [];
  const bad = (msg) => out.push(`${name}: shots: ${msg}`);
  const shots = file && Array.isArray(file.shots) ? file.shots : null;
  if (!shots) {
    bad('the shot list is { "shots": [...] }');
    return out;
  }
  const ids = new Set();
  let lastChapter = 0;
  shots.forEach((sh, i) => {
    const at = `shot ${i + 1}${sh && sh.id ? ` (${sh.id})` : ""}`;
    if (!sh || typeof sh !== "object") return bad(`${at}: not an object`);
    for (const k of Object.keys(sh)) if (!SHOT_KEYS.has(k)) bad(`${at}: unknown key ${k}`);
    const m = typeof sh.id === "string" ? /^ch(\d+)-[a-z0-9]+(?:-[a-z0-9]+)*$/.exec(sh.id) : null;
    if (!m) bad(`${at}: id must be ch<chapter>-<words>`);
    else {
      if (ids.has(sh.id)) bad(`${at}: duplicate id`);
      ids.add(sh.id);
      const ch = Number(m[1]);
      if (ch < lastChapter) bad(`${at}: chapter ${ch} comes after chapter ${lastChapter} (story order)`);
      lastChapter = Math.max(lastChapter, ch);
    }
    if (!(sh.persona === null || typeof sh.persona === "string")) bad(`${at}: persona is a display name or null (the home account)`);
    if (typeof sh.path !== "string" || !sh.path.startsWith("/")) bad(`${at}: path must start with /`);
    if (typeof sh.writes !== "boolean") bad(`${at}: writes must be true or false`);
    if (sh.targets === null || typeof sh.targets !== "object" || Object.values(sh.targets).some((v) => typeof v !== "string" || v === "")) bad(`${at}: targets maps names to selectors`);
    else if (Object.keys(sh.targets).length === 0) bad(`${at}: name at least one target for the camera`);
    for (const list of [sh.steps, sh.after ?? []]) {
      if (!Array.isArray(list)) {
        bad(`${at}: steps must be a list`);
        continue;
      }
      for (const st of list) {
        if (!st || typeof st.do !== "string") bad(`${at}: a step without "do"`);
        else if (steps && !steps.has(st.do)) bad(`${at}: unknown step "${st.do}"`);
      }
    }
  });
  if (Array.isArray(scenes)) {
    for (const sc of scenes) {
      for (const shotId of Array.isArray(sc.shots) ? sc.shots : []) {
        if (!ids.has(shotId)) bad(`scene ${sc.id} names shot ${shotId}, which shots.json does not list`);
      }
    }
  }
  return out;
}

export function lintShots(videoDir) {
  const path = join(videoDir, "shots.json");
  if (!existsSync(path)) return [];
  let file;
  try {
    file = JSON.parse(readFileSync(path, "utf8"));
  } catch (err) {
    return [`shots.json: shots: not valid JSON: ${err.message}`];
  }
  const scriptPath = join(videoDir, "script.json");
  const scenes = existsSync(scriptPath) ? JSON.parse(readFileSync(scriptPath, "utf8")) : [];
  const toolPath = join(videoDir, "tools", "capture.mjs");
  const steps = existsSync(toolPath) ? new Set([...readFileSync(toolPath, "utf8").matchAll(/case "([A-Za-z]+)":/g)].map((m) => m[1])) : null;
  return lintShotsData(scenes, file, steps);
}

export function lintSoundData(sound, scenes, html, name = "sound.json") {
  const bad = [];
  if (!sound || typeof sound !== "object") return [`${name}: sound: not an object`];
  if (!sound.bed || typeof sound.bed.present !== "boolean") bad.push(`${name}: sound: bed.present must be true or false`);
  const takes = sound.takes ?? {};
  for (const [k, list] of Object.entries(takes)) {
    if (!Array.isArray(list) || list.length === 0) bad.push(`${name}: sound: takes.${k} lists no take`);
    else for (const t of list) if (typeof t.file !== "string" || !(t.volume > 0 && t.volume <= 1)) bad.push(`${name}: sound: takes.${k} needs a file and a volume in (0, 1]`);
  }
  const ids = new Set(scenes.map((s) => s.id));
  for (const [i, ev] of (sound.events ?? []).entries()) {
    if (!ids.has(ev.scene)) bad.push(`${name}: sound: events[${i}] names no scene of script.json (${ev.scene})`);
    if (!takes[ev.sound]) bad.push(`${name}: sound: events[${i}] names a sound with no takes (${ev.sound})`);
    if (!ev.at === !ev.run) bad.push(`${name}: sound: events[${i}] needs exactly one of at or run`);
  }
  for (const m of html.matchAll(/<audio\b[^>]*>/g)) if (!/\sid="[^"]+"/.test(m[0])) bad.push(`index.html: sound: an <audio> without an id is left out of the mix: ${m[0].slice(0, 80)}`);
  return bad;
}

export function lintSound(videoDir) {
  const path = join(videoDir, "sound.json");
  if (!existsSync(path)) return [];
  let sound;
  try {
    sound = JSON.parse(readFileSync(path, "utf8"));
  } catch (err) {
    return [`sound.json: sound: not valid JSON: ${err.message}`];
  }
  const scriptPath = join(videoDir, "script.json");
  const scenes = existsSync(scriptPath) ? JSON.parse(readFileSync(scriptPath, "utf8")) : [];
  const indexPath = join(videoDir, "index.html");
  const html = existsSync(indexPath) ? readFileSync(indexPath, "utf8") : "";
  return lintSoundData(sound, scenes, html);
}

/** Whether video/lib/paper.js defines the 0.3 s floor its dur() promises (set by lintDir). */
export const paperFloor = { ok: false };

export function lintDir(dir) {
  const root = resolve(dir);
  const paperPath = join(root, "lib", "paper.js");
  const paper = existsSync(paperPath) ? readFileSync(paperPath, "utf8") : "";
  paperFloor.ok = /function dur\(\w+\)\s*\{\s*return Math\.max\(MIN_MOVE,/.test(paper) && /MIN_MOVE = 0\.3;/.test(paper);
  const findings = [];
  for (const file of walk(root)) {
    findings.push(...lintText(relative(root, file), readFileSync(file, "utf8")));
  }
  if (existsSync(join(root, "film.config.json"))) findings.push(...lintScript(root));
  findings.push(...lintShots(root));
  findings.push(...lintSound(root));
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
    ["compositions/a.html", "tl.to(\"#p\", { y: 10, duration: 0.6, ease: \"back.out(1.7)\" });", "ease"],
    ["compositions/a.html", "tl.to(\"#p\", { y: 10, duration: 0.6, ease: \"elastic.out\" });", "ease"],
    ["compositions/a.html", "tl.to(\"#p\", { y: 10, duration: 0.6, ease: myEase });", "ease"],
    ["compositions/a.html", "tl.to(\"#p\", { y: 10, duration: 0.6, ease: \"wobble\" });", "ease"],
    ["compositions/a.html", "tl.to(\"#p\", { y: 10, duration: dur(0.1), ease: \"expo.out\" });", "duration"],
    // The import lines are assembled so this file does not itself trip the repository's import constraint.
    ["compositions/c2.html", '<img src="assets/captures/ch2-ruler.png" />', "camera"],
    ["build.mjs", `import { TOKENS } ${FROM} "../client/ui/tokens.js";`, "imports"],
    ["tools/x.mjs", `import { a } ${FROM} "../../tests/editor/lib/a.js";`, "imports"],
  ];
  const good = [
    ["compositions/a.html", "tl.to(page, { rotateY: -180, duration: 0.8, ease: \"power2.inOut\" });"],
    ["compositions/a.html", "tl.fromTo(\"#l\", { opacity: 0 }, { opacity: 1, duration: 0.13, ease: \"power4.out\" }, 2);"],
    ["compositions/a.html", "tl.set(\"#hit\", { opacity: 1 }, 3.2);"],
    ["lib/paper.js", "var MIN_MOVE = 0.3;\nfunction dur(seconds) {\n  return Math.max(MIN_MOVE, seconds);\n}\ntl.fromTo(s, { y: 9 }, { y: 0, duration: dur(seconds || 0.9), ease: \"expo.out\" }, at);"],
    ["compositions/a.html", "// Date and Math.random are banned here"],
    ["compositions/c2.html", '<img src="assets/captures/ch2-ruler.png" />\nNDCamera.follow(tl, "#cam", img, cues, 0, 9, 2.5);'],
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
  // The script checks: a valid short script, then one fault at a time.
  const cfg = { narration: { maxScriptChars: 100000 }, length: { minSeconds: 0, maxSeconds: 100000 } };
  const line = "You type a title, a heading and a first paragraph, and the text sets on the page as it prints.";
  const valid = Array.from({ length: 10 }, (_, i) => ({ id: `c${i + 1}-a`, chapter: i + 1, text: line, shots: [] }));
  if (lintScriptData(valid, cfg).length > 0) errors.push(`false script finding: ${lintScriptData(valid, cfg).join("; ")}`);
  const faults = [
    ["chapter 10 has no scene", (s) => s.slice(0, 9)],
    ["words", (s) => (s[2].text = "Too short to be a scene.", s)],
    ["banned (seamless)", (s) => (s[3].text = "A seamless way to " + line, s)],
    ["banned (superlative)", (s) => (s[3].text = "The best way: " + line, s)],
    ["no questions after chapter 1", (s) => (s[4].text = line.replace(/\.$/, "?"), s)],
    ["tracked changes", (s) => (s[5].text = "Tracked changes show every edit you make, and " + line, s)],
    ["never types a number", (s) => (s[8].text = "It finished 180 tasks. " + line, s)],
    ["needs a fallback", (s) => (s[8].text = "It finished {fact:tasksDone} tasks. " + line, s)],
    ["unknown key", (s) => ((s[0].voice = "other"), s)],
    ["duplicate id", (s) => ((s[1].id = s[0].id), s)],
    ["over narration.maxScriptChars", (s) => s, { narration: { maxScriptChars: 50 }, length: cfg.length }],
    ["outside", (s) => s, { narration: cfg.narration, length: { minSeconds: 360, maxSeconds: 480 } }],
  ];
  // The shot checks: a valid list for the valid script above, then one fault at a time.
  const shotList = { shots: [{ id: "ch2-a", persona: null, path: "/home/", steps: [{ do: "goto" }], targets: { page: "main" }, writes: false }] };
  const withShot = structuredClone(valid);
  withShot[1].shots = ["ch2-a"];
  const known = new Set(["goto"]);
  if (lintShotsData(withShot, shotList, known).length > 0) errors.push(`false shot finding: ${lintShotsData(withShot, shotList, known).join("; ")}`);
  const shotFaults = [
    ["does not list", (l, sc) => ((sc[2].shots = ["ch3-missing"]), l)],
    ["unknown step", (l) => ((l.shots[0].steps = [{ do: "teleport" }]), l)],
    ["story order", (l) => (l.shots.push({ ...l.shots[0], id: "ch1-b" }), l)],
    ["writes must be", (l) => (delete l.shots[0].writes, l)],
    ["at least one target", (l) => ((l.shots[0].targets = {}), l)],
  ];
  for (const [want, mutate] of shotFaults) {
    const sc = structuredClone(withShot);
    const f = lintShotsData(sc, mutate(structuredClone(shotList), sc), known);
    if (!f.some((x) => x.includes(want))) errors.push(`shot check missed "${want}"`);
  }
  // The sound checks: a valid sound list for the valid script above, then one fault at a time.
  const soundOk = { bed: { present: false }, takes: { click: [{ file: "c.mp3", volume: 0.3 }] }, events: [{ scene: valid[1].id, sound: "click", at: [null, 1] }] };
  const htmlOk = '<audio id="vo-a" src="a.mp3"></audio>';
  if (lintSoundData(soundOk, valid, htmlOk).length > 0) errors.push(`false sound finding: ${lintSoundData(soundOk, valid, htmlOk).join("; ")}`);
  const soundFaults = [
    ["bed.present", (x) => ((x.bed = {}), x), htmlOk],
    ["names no scene", (x) => ((x.events[0].scene = "c99-none"), x), htmlOk],
    ["sound with no takes", (x) => ((x.events[0].sound = "boom"), x), htmlOk],
    ["exactly one of at or run", (x) => ((x.events[0].run = { count: 1 }), x), htmlOk],
    ["without an id", (x) => x, '<audio src="b.mp3"></audio>'],
  ];
  for (const [want, mutate, html] of soundFaults) {
    const f = lintSoundData(mutate(structuredClone(soundOk)), valid, html);
    if (!f.some((x) => x.includes(want))) errors.push(`sound check missed "${want}"`);
  }
  for (const [want, mutate, c] of faults) {
    const scenes = mutate(structuredClone(valid));
    const f = lintScriptData(scenes, c ?? cfg);
    if (!f.some((x) => x.includes(want))) errors.push(`script check missed "${want}"`);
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
  const scriptPath = join(dir, "script.json");
  if (existsSync(scriptPath)) {
    const scenes = JSON.parse(readFileSync(scriptPath, "utf8"));
    if (Array.isArray(scenes)) {
      const words = scenes.reduce((n, sc) => n + wordsOf(sc.say ?? sc.text ?? ""), 0);
      const secs = words / WORDS_PER_SECOND + SCENE_GAP_SECONDS * scenes.length;
      console.log(`video lint: script ${scenes.length} scenes, ${words} words, about ${secs.toFixed(0)} s`);
    }
  }
  console.log(`video lint: ${findings.length === 0 ? "ok" : `${findings.length} finding(s)`}`);
  process.exit(findings.length === 0 ? 0 : 1);
}
