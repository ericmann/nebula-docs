// Captions (SPEC 6.8 "Captions"): writes video/out/sextant-walkthrough.vtt from each scene's text (never the respelled
// say) and the narration's word timings, offset by where build.mjs placed the scene's voice in video/index.html.
// A cue is at most two lines of about 42 characters, breaks at word ends (and prefers a sentence end), and never
// overlaps the next; nothing is burned into the picture (render.mjs adds the file as a soft subtitle track).
// Usage: node video/tools/captions.mjs [--out <file>]
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const videoDir = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const args = process.argv.slice(2);
const outAt = args.indexOf("--out");
const outPath = outAt >= 0 && args[outAt + 1] ? resolve(args[outAt + 1]) : join(videoDir, "out", "sextant-walkthrough.vtt");

const LINE = 42;
const MAX_CUE = LINE * 2;

const script = JSON.parse(readFileSync(join(videoDir, "script.json"), "utf8"));
const html = readFileSync(join(videoDir, "index.html"), "utf8");
const filmEnd = Number((html.match(/<div\s+id="root"[^>]*?data-duration="([^"]+)"/) || [])[1]);

function voiceStart(id) {
  const m = html.match(new RegExp(`<audio id="vo-${id}"[^>]*?data-start="([^"]+)"`));
  if (!m) {
    console.error(`captions: scene ${id} has no voice in index.html (run video/tools/build.mjs)`);
    process.exit(1);
  }
  return Number(m[1]);
}

function narration(id) {
  const path = join(videoDir, "assets", "narration", `${id}.json`);
  if (!existsSync(path)) {
    console.error(`captions: no narration for ${id} (run video/tools/narrate.mjs)`);
    process.exit(1);
  }
  return JSON.parse(readFileSync(path, "utf8"));
}

/** The caption words of a scene with absolute start and end times. The text's words take the spoken words' timings
 * one to one when the counts agree (a respelling is one word either way); otherwise they share the voice evenly. */
function timedWords(scene) {
  const words = scene.text.split(/\s+/).filter(Boolean);
  const voice = narration(scene.id);
  const offset = voiceStart(scene.id);
  const spoken = voice.words;
  return words.map((w, i) => {
    if (spoken.length === words.length) return { word: w, start: offset + spoken[i].start, end: offset + spoken[i].end };
    const a = (i / words.length) * voice.duration;
    const b = ((i + 1) / words.length) * voice.duration;
    return { word: w, start: offset + a, end: offset + b };
  });
}

/** Split one scene's words into cues of at most two lines. */
function cues(words) {
  const out = [];
  let current = [];
  const length = (ws) => ws.map((w) => w.word).join(" ").length;
  for (const w of words) {
    if (current.length && length(current.concat([w])) > MAX_CUE) {
      out.push(current);
      current = [];
    }
    current.push(w);
    // Prefer to end a cue at a sentence end once it holds a reasonable line.
    if (/[.?!]$/.test(w.word) && length(current) >= LINE * 0.6) {
      out.push(current);
      current = [];
    }
  }
  if (current.length) out.push(current);
  return out;
}

/** Two balanced lines, broken at a word end, each at most about LINE characters. */
function lines(ws) {
  const text = ws.map((w) => w.word).join(" ");
  if (text.length <= LINE) return text;
  let best = null;
  for (let i = 1; i < ws.length; i++) {
    const a = ws.slice(0, i).map((w) => w.word).join(" ");
    const b = ws.slice(i).map((w) => w.word).join(" ");
    const worst = Math.max(a.length, b.length);
    if (best === null || worst < best.worst) best = { worst, text: `${a}\n${b}` };
  }
  return best.text;
}

function stamp(t) {
  const ms = Math.max(0, Math.round(t * 1000));
  const h = Math.floor(ms / 3600000);
  const m = Math.floor((ms % 3600000) / 60000);
  const s = Math.floor((ms % 60000) / 1000);
  const r = ms % 1000;
  return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}.${String(r).padStart(3, "0")}`;
}

const all = [];
for (const scene of script.scenes) for (const c of cues(timedWords(scene))) all.push(c);
const blocks = ["WEBVTT", ""];
for (let i = 0; i < all.length; i++) {
  const c = all[i];
  const start = c[0].start;
  let end = c[c.length - 1].end + 0.3;
  if (i + 1 < all.length) end = Math.min(end, all[i + 1][0].start - 0.001);
  if (filmEnd > 0) end = Math.min(end, filmEnd);
  blocks.push(String(i + 1), `${stamp(start)} --> ${stamp(end)}`, lines(c), "");
}
mkdirSync(dirname(outPath), { recursive: true });
writeFileSync(outPath, blocks.join("\n"));
const last = all[all.length - 1];
console.log(`captions: ${all.length} cues, last ends ${stamp(Math.min(last[last.length - 1].end + 0.3, filmEnd))} of ${stamp(filmEnd)} -> ${outPath.replace(videoDir + "/", "video/")}`);
