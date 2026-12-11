#!/usr/bin/env node
// Writes the film's timing from the narration (SPEC 6.9 "Structure"), so picture and voice cannot drift.
//   - Each scene of script.json lasts its narration plus AIR_SECONDS, with the voice starting VOICE_LEAD in.
//   - Narration comes from assets/narration/<scene id>.json ({ duration, words: [{ word, start, end }] }). When any
//     scene has none, every voice is estimated from its word count at ESTIMATE_WORDS_PER_SECOND, words are spread
//     evenly, and the build is marked provisional (no audio is mounted).
//   - {fact:name} tokens are filled from facts.json; a scene whose fact is missing uses its number-free fallback.
//   - video/timeline.json holds every scene's timing, copy, shots and word cues for the compositions to read.
//   - video/index.html gets the root's data-duration, one host per scene that has compositions/<id>.html, and one
//     <audio> per scene's narration (when not provisional), between the build markers.
// The output is a pure function of its inputs: no clock, no randomness, keys in a fixed order.
// Usage: node video/tools/build.mjs           write video/timeline.json and video/index.html
//        node video/tools/build.mjs --check   exit 1 when either differs from what would be written
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const videoDir = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const indexPath = join(videoDir, "index.html");
const timelinePath = join(videoDir, "timeline.json");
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

export function hostBlock(tl, hasComposition) {
  const lines = [];
  for (const s of tl.scenes) {
    if (!hasComposition(s.id)) continue;
    lines.push(
      `      <div id="${s.id}" data-composition-id="${s.id}" data-composition-src="compositions/${s.id}.html" data-start="${s.start}" data-duration="${s.duration}" data-track-index="1" data-track-kind="graphics" data-width="1920" data-height="1080"></div>`,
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
  const hasComposition = (id) => existsSync(join(videoDir, "compositions", `${id}.html`));
  const html = readFileSync(indexPath, "utf8");
  const nextHtml = writeIndex(html, tl, hasComposition);
  const nextTimeline = JSON.stringify(tl, null, 2) + "\n";
  const currentTimeline = existsSync(timelinePath) ? readFileSync(timelinePath, "utf8") : "";
  const label = `${tl.scenes.length} scenes, ${tl.total} s${tl.provisional ? " (provisional: estimated from word counts)" : ""}`;
  if (check) {
    if (nextHtml !== html || nextTimeline !== currentTimeline) {
      console.error("build: video/index.html or video/timeline.json is out of date (run npm run video:build)");
      process.exit(1);
    }
    console.log(`build: up to date, ${label}`);
    process.exit(0);
  }
  if (nextHtml !== html) writeFileSync(indexPath, nextHtml);
  if (nextTimeline !== currentTimeline) writeFileSync(timelinePath, nextTimeline);
  console.log(`build: ${label}`);
}
