#!/usr/bin/env node
// The film's captions (SPEC 6.9 "Captions"): video/out/nebula-docs-walkthrough.vtt, a soft subtitle track that
// render.mjs muxes into the film. Nothing is burned into the picture.
//   - Words are each scene's `text` as video/timeline.json holds it (facts filled), never `say`.
//   - Timing comes from the narration's word timings. When the spoken words differ from the shown ones (a respelling
//     in `say`, or numbers spoken before the facts last changed), shown word i takes the timing of spoken word
//     round(i * spoken / shown), so every cue still lands where its words are said.
//   - A cue has at most two lines of about LINE characters. Lines break at clause ends (, ; :) where they can, and a
//     sentence end always closes a cue.
//   - Cues are in order, never overlap, and each lies inside its scene's time.
// Usage: node video/tools/captions.mjs   writes the file and checks it (exit 1 on a failed check)
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const videoDir = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const outPath = join(videoDir, "out", "nebula-docs-walkthrough.vtt");
export const LINE = 42;
const MIN_CUE = 0.8;

const round = (n) => Math.round(n * 1000) / 1000;

/** The scene's words grouped into cues: [[line, line?], ...] of word indexes. */
export function cueWords(text) {
  const words = text.split(/\s+/).filter(Boolean);
  const sentences = [];
  let cur = [];
  words.forEach((w, i) => {
    cur.push(i);
    if (/[.?!]["')]*$/.test(w)) {
      sentences.push(cur);
      cur = [];
    }
  });
  if (cur.length) sentences.push(cur);
  const len = (idx) => idx.map((k) => words[k]).join(" ").length;
  const clauseEnd = (k) => /[,;:]["')]*$/.test(words[k]);
  const cues = [];
  for (const sentence of sentences) {
    // Chunks of at most two lines: when the next word would not fit, break after the last clause end in the
    // chunk's second half, or else before the word.
    const chunks = [];
    let chunk = [];
    for (const k of sentence) {
      if (chunk.length && len([...chunk, k]) > 2 * LINE - 6) {
        let cut = chunk.length;
        for (let m = chunk.length - 1; m >= Math.ceil(chunk.length / 2); m--) {
          if (clauseEnd(chunk[m])) {
            cut = m + 1;
            break;
          }
        }
        chunks.push(chunk.slice(0, cut));
        chunk = chunk.slice(cut);
      }
      chunk.push(k);
    }
    if (chunk.length) chunks.push(chunk);
    // Each chunk on one line when it fits, else two balanced lines, preferring a clause end.
    for (const ch of chunks) {
      if (len(ch) <= LINE || ch.length < 2) {
        cues.push([ch]);
        continue;
      }
      let best = 1;
      let bestScore = Infinity;
      for (let m = 1; m < ch.length; m++) {
        const a = len(ch.slice(0, m));
        const b = len(ch.slice(m));
        // "About" LINE characters: a few over is allowed; past that, the most balanced split wins.
        const fits = a <= LINE + 3 && b <= LINE + 3;
        const score = Math.max(a, b) + (fits ? -(clauseEnd(ch[m - 1]) ? 8 : 0) : 100);
        if (score < bestScore) {
          bestScore = score;
          best = m;
        }
      }
      cues.push([ch.slice(0, best), ch.slice(best)]);
    }
  }
  return { words, cues };
}

const stamp = (t) => {
  const ms = Math.round(t * 1000);
  const h = Math.floor(ms / 3600000);
  const m = Math.floor((ms % 3600000) / 60000);
  const s = Math.floor((ms % 60000) / 1000);
  const r = ms % 1000;
  const two = (n) => String(n).padStart(2, "0");
  return `${two(h)}:${two(m)}:${two(s)}.${String(r).padStart(3, "0")}`;
};

/** All cues of the film: { start, end, lines: [string] }, in order and never overlapping. */
export function captions(timeline) {
  const out = [];
  for (const scene of timeline.scenes) {
    const { words, cues } = cueWords(scene.text);
    const spoken = scene.words;
    const timing = (i) => spoken[Math.min(spoken.length - 1, Math.round((i * spoken.length) / words.length))];
    const lastTiming = (i) => spoken[Math.min(spoken.length - 1, Math.round(((i + 1) * spoken.length) / words.length) - 1)];
    const sceneStart = scene.start;
    const sceneEnd = round(scene.start + scene.duration);
    cues.forEach((lines, k) => {
      const first = lines[0][0];
      const lastLine = lines[lines.length - 1];
      const last = lastLine[lastLine.length - 1];
      let start = round(sceneStart + scene.voiceStart + timing(first).start);
      let end = round(sceneStart + scene.voiceStart + lastTiming(last).end);
      // The last cue of a scene stays up into the scene's air; others last until the next cue starts.
      if (k === cues.length - 1) end = Math.max(end, Math.min(sceneEnd - 0.05, end + 0.6));
      end = Math.max(end, start + MIN_CUE);
      start = Math.max(start, sceneStart);
      end = Math.min(end, sceneEnd);
      out.push({ start, end, lines: lines.map((l) => l.map((i) => words[i]).join(" ")) });
    });
  }
  // No overlap: a cue ends no later than the next one starts.
  for (let i = 0; i + 1 < out.length; i++) out[i].end = round(Math.min(out[i].end, out[i + 1].start));
  return out;
}

export function vtt(cues) {
  return "WEBVTT\n\n" + cues.map((c, i) => `${i + 1}\n${stamp(c.start)} --> ${stamp(c.end)}\n${c.lines.join("\n")}\n`).join("\n");
}

/** The acceptance checks: WEBVTT header, cues in order and non-overlapping, the text equal to the scenes' text. */
export function check(text, timeline) {
  const bad = [];
  if (!text.startsWith("WEBVTT")) bad.push("does not start with WEBVTT");
  const blocks = text.split(/\n\n+/).slice(1).filter((b) => b.trim());
  const parse = (s) => {
    const [h, m, rest] = s.split(":");
    return Number(h) * 3600 + Number(m) * 60 + Number(rest);
  };
  let prevEnd = -1;
  const shown = [];
  for (const b of blocks) {
    const lines = b.split("\n").filter((l) => l !== "");
    const [a, z] = lines[1].split(" --> ").map(parse);
    if (!(a < z)) bad.push(`cue ${lines[0]} ends before it starts`);
    if (a < prevEnd - 1e-6) bad.push(`cue ${lines[0]} overlaps the one before`);
    for (const l of lines.slice(2)) if (l.length > LINE + 6) bad.push(`cue ${lines[0]} has a line of ${l.length} characters`);
    if (lines.length - 2 > 2) bad.push(`cue ${lines[0]} has more than two lines`);
    prevEnd = z;
    shown.push(lines.slice(2).join(" "));
  }
  const want = timeline.scenes.map((s) => s.text).join(" ");
  if (shown.join(" ") !== want) bad.push("the captions' text is not the scenes' text joined");
  return bad;
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const timeline = JSON.parse(readFileSync(join(videoDir, "timeline.json"), "utf8"));
  if (timeline.provisional) {
    console.error("captions: the timeline is provisional; narrate and build first");
    process.exit(2);
  }
  const cues = captions(timeline);
  const text = vtt(cues);
  mkdirSync(dirname(outPath), { recursive: true });
  writeFileSync(outPath, text);
  const bad = check(text, timeline);
  for (const b of bad) console.error(`captions: ${b}`);
  console.log(`captions: ${cues.length} cues written to video/out/nebula-docs-walkthrough.vtt${bad.length ? "" : "; in order, no overlap, text equals the script's"}`);
  process.exit(bad.length ? 1 : 0);
}
