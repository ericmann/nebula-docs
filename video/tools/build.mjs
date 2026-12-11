#!/usr/bin/env node
// Writes the film's timing from the narration (SPEC 6.9 "Structure"), so picture and voice cannot drift.
//   - Each scene of script.json lasts its narration plus AIR_SECONDS, with the voice starting VOICE_LEAD in.
//   - Narration comes from assets/narration/<scene id>.json ({ duration, words: [{ word, start, end }] }). When any
//     scene has none, every voice is estimated from its word count at ESTIMATE_WORDS_PER_SECOND, words are spread
//     evenly, and the build is marked provisional (no audio is mounted).
//   - {fact:name} tokens are filled from facts.json; a scene whose fact is missing uses its number-free fallback.
//   - video/timeline.json holds every scene's timing, copy, shots and word cues for the compositions to read.
//   - video/index.html gets the root's data-duration, one host per scene that has a scene file, and one <audio> per
//     scene's narration (when not provisional), between the build markers. A scene's file is
//     compositions/ch<NN>/<id>.html (NN its chapter, two digits), or compositions/<id>.html.
//   - video/lib/film-data.js sets window.NDFilm: every scene of the timeline, the measured boxes of every capture
//     (from assets/captures/<shot>.json, when captured; a close-up carries its PNG's own pixel size), the capture
//     source and motion.maxFreezeSeconds. Scenes read copy and timing from it, since a composition may not fetch
//     (rule 27).
// The output is a pure function of its inputs: no clock, no randomness, keys in a fixed order.
// Usage: node video/tools/build.mjs           write video/timeline.json and video/index.html
//        node video/tools/build.mjs --check   exit 1 when either differs from what would be written
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const videoDir = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const indexPath = join(videoDir, "index.html");
const timelinePath = join(videoDir, "timeline.json");
const dataPath = join(videoDir, "lib", "film-data.js");
const capturesDir = join(videoDir, "assets", "captures");
const check = process.argv.includes("--check");

/** Air around each scene's voice: VOICE_LEAD before it, the rest after. */
export const AIR_SECONDS = 1;
export const VOICE_LEAD = 0.25;
/** The rate used to estimate a voice before narration exists (a normal speaking rate, 150 words a minute). */
export const ESTIMATE_WORDS_PER_SECOND = 2.5;
const FACT = /\{fact:([A-Za-z]+)\}/g;
const START = "<!-- build:start -->";
const END = "<!-- build:end -->";

export const round = (n) => Math.round(n * 1000) / 1000;

/** The copy shown for a scene: tokens filled from facts, or the fallback when any is missing. */
export function fillFacts(scene, facts) {
  let missing = false;
  const text = scene.text.replace(FACT, (_, name) => {
    if (typeof facts[name] !== "number") {
      missing = true;
      return "";
    }
    return String(facts[name]);
  });
  if (!missing) return { text, usedFallback: false };
  if (!scene.fallback) throw new Error(`build: scene ${scene.id} names a missing fact and has no fallback`);
  return { text: scene.fallback, usedFallback: true };
}

/** Evenly spaced word cues for an estimated voice. */
export function estimateWords(text, duration) {
  const words = text.split(/\s+/).filter(Boolean);
  const step = duration / Math.max(words.length, 1);
  return words.map((word, i) => ({ word, start: round(i * step), end: round((i + 1) * step) }));
}

function narrationOf(id) {
  const path = join(videoDir, "assets", "narration", `${id}.json`);
  if (!existsSync(path)) return null;
  const meta = JSON.parse(readFileSync(path, "utf8"));
  if (typeof meta.duration !== "number" || !Array.isArray(meta.words)) return null;
  return { duration: round(meta.duration), words: meta.words.map((w) => ({ word: w.word, start: round(w.start), end: round(w.end) })) };
}

export function timeline(script, facts, narrations) {
  const provisional = script.some((s) => !narrations[s.id]);
  const scenes = [];
  let t = 0;
  for (const s of script) {
    const { text, usedFallback } = fillFacts(s, facts);
    const spoken = usedFallback ? text : s.say ?? text;
    const real = provisional ? null : narrations[s.id];
    const voice = real ? real.duration : round(spoken.split(/\s+/).filter(Boolean).length / ESTIMATE_WORDS_PER_SECOND);
    const words = real ? real.words : estimateWords(text, voice);
    const duration = round(voice + AIR_SECONDS);
    scenes.push({
      id: s.id,
      chapter: s.chapter,
      start: round(t),
      duration,
      voiceStart: VOICE_LEAD,
      voice,
      text,
      shots: s.shots,
      words,
    });
    t = round(t + duration);
  }
  return { provisional, total: t, scenes };
}

/** The scene file's path under video/, chapter folder first; null when the scene has none yet. */
export function sceneFile(scene, exists) {
  const chapterPath = `compositions/ch${String(scene.chapter).padStart(2, "0")}/${scene.id}.html`;
  if (exists(chapterPath)) return chapterPath;
  const flatPath = `compositions/${scene.id}.html`;
  return exists(flatPath) ? flatPath : null;
}

export function hostBlock(tl, hasComposition) {
  const lines = [];
  for (const s of tl.scenes) {
    const src = sceneFile(s, hasComposition);
    if (!src) continue;
    lines.push(
      `      <div id="${s.id}" data-composition-id="${s.id}" data-composition-src="${src}" data-start="${s.start}" data-duration="${s.duration}" data-track-index="1" data-track-kind="graphics" data-width="1920" data-height="1080"></div>`,
    );
  }
  if (!tl.provisional) {
    for (const s of tl.scenes) {
      lines.push(
        `      <audio id="vo-${s.id}" class="clip" src="assets/narration/${s.id}.mp3" data-start="${round(s.start + s.voiceStart)}" data-duration="${s.voice}" data-track-index="2" data-volume="1"></audio>`,
      );
    }
  }
  return lines.join("\n");
}

export function writeIndex(html, tl, hasComposition) {
  if (!html.includes(START) || !html.includes(END)) throw new Error("build: video/index.html has no build markers");
  const block = hostBlock(tl, hasComposition);
  const head = html.slice(0, html.indexOf(START) + START.length);
  const tail = html.slice(html.indexOf(END));
  let next = head + "\n" + (block ? block + "\n" : "") + "      " + tail;
  next = next.replace(/(<div\s+id="root"[^>]*?data-duration=")[^"]*(")/, `$1${tl.total}$2`);
  return next;
}

/** A capture's measurements, without selectors or steps: what a scene needs to move the camera. */
export function shotData(meta) {
  const box = (b) => ({ x: b.x, y: b.y, width: b.width, height: b.height });
  const targets = {};
  for (const name of Object.keys(meta.targets ?? {}).sort()) targets[name] = box(meta.targets[name]);
  const out = {
    file: `assets/captures/${meta.id}.png`,
    image: { width: meta.image.width, height: meta.image.height },
    dsf: meta.deviceScaleFactor,
    page: meta.page,
    targets,
    caret: meta.caret ? box(meta.caret) : null,
    frames: (meta.frames ?? []).map((f) => ({ file: `assets/captures/${f.file}`, label: f.label, caret: f.caret ? box(f.caret) : null })),
  };
  if (meta.closeUp) {
    const size = pngSize(join(capturesDir, meta.closeUp.file));
    out.closeUp = { file: `assets/captures/${meta.closeUp.file}`, width: meta.closeUp.width, height: meta.closeUp.height, image: size };
  }
  return out;
}

/** A PNG's pixel size from its header, or null when the file is absent. */
export function pngSize(path) {
  if (!existsSync(path)) return null;
  const head = readFileSync(path).subarray(16, 24);
  return { width: head.readUInt32BE(0), height: head.readUInt32BE(4) };
}

/** The text of video/lib/film-data.js. */
export function filmData(tl, shots, source, maxFreeze) {
  const scenes = {};
  for (const s of tl.scenes) scenes[s.id] = s;
  const data = { source, maxFreeze, total: tl.total, scenes, shots };
  return (
    "// Generated by video/tools/build.mjs from video/timeline.json and the capture measurements. Do not edit.\n" +
    "window.NDFilm = " +
    JSON.stringify(data, null, 1) +
    ";\n"
  );
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const script = JSON.parse(readFileSync(join(videoDir, "script.json"), "utf8"));
  const factsPath = join(videoDir, "facts.json");
  const facts = existsSync(factsPath) ? JSON.parse(readFileSync(factsPath, "utf8")) : {};
  const narrations = {};
  for (const s of script) {
    const n = narrationOf(s.id);
    if (n) narrations[s.id] = n;
  }
  const tl = timeline(script, facts, narrations);
  const hasComposition = (rel) => existsSync(join(videoDir, rel));
  const shotIds = JSON.parse(readFileSync(join(videoDir, "shots.json"), "utf8")).shots.map((sh) => sh.id);
  const shots = {};
  for (const id of shotIds) {
    const p = join(capturesDir, `${id}.json`);
    if (existsSync(p)) shots[id] = shotData(JSON.parse(readFileSync(p, "utf8")));
  }
  const manifestPath = join(capturesDir, "manifest.json");
  const source = existsSync(manifestPath) ? JSON.parse(readFileSync(manifestPath, "utf8")).source ?? null : null;
  const config = JSON.parse(readFileSync(join(videoDir, "film.config.json"), "utf8"));
  const nextData = filmData(tl, shots, source, config.motion.maxFreezeSeconds);
  const currentData = existsSync(dataPath) ? readFileSync(dataPath, "utf8") : "";
  const html = readFileSync(indexPath, "utf8");
  const nextHtml = writeIndex(html, tl, hasComposition);
  const nextTimeline = JSON.stringify(tl, null, 2) + "\n";
  const currentTimeline = existsSync(timelinePath) ? readFileSync(timelinePath, "utf8") : "";
  const label = `${tl.scenes.length} scenes, ${tl.total} s${tl.provisional ? " (provisional: estimated from word counts)" : ""}`;
  if (check) {
    if (nextHtml !== html || nextTimeline !== currentTimeline || nextData !== currentData) {
      console.error("build: video/index.html, video/timeline.json or video/lib/film-data.js is out of date (run npm run video:build)");
      process.exit(1);
    }
    console.log(`build: up to date, ${label}`);
    process.exit(0);
  }
  if (nextHtml !== html) writeFileSync(indexPath, nextHtml);
  if (nextTimeline !== currentTimeline) writeFileSync(timelinePath, nextTimeline);
  if (nextData !== currentData) writeFileSync(dataPath, nextData);
  console.log(`build: ${label}`);
}
