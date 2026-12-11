// Writes the root composition's timing from the narration (SPEC 6.8 "Structure"), so picture and voice cannot drift:
// each scene of script.json lasts its narration plus AIR_SECONDS; a scene with a file at compositions/<scene id>.html
// is mounted as a host with that start and duration; every scene's narration is placed as an <audio> with an id; the
// root's data-duration is the sum, and its data-fps comes from film.config.json. Only the block between the build
// markers and the root's two attributes are written; the root holds nothing but scene hosts and audio.
// Durations come from assets/narration/<scene>.json, or from narration.lock.json when the audio is not on this machine.
// Usage: node video/tools/build.mjs           write video/index.html
//        node video/tools/build.mjs --check   exit 1 when index.html differs from what would be written
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const videoDir = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const indexPath = join(videoDir, "index.html");
const check = process.argv.includes("--check");

/** Air around each scene's voice: VOICE_LEAD before it, the rest after (one second in all, as P8-07 measured). */
const AIR_SECONDS = 1;
const VOICE_LEAD = 0.25;

/** The bed sits at BED_LEVEL in the gaps and at BED_LEVEL x DUCK (about 0.14, sound.md) under the voice. */
const BED_LEVEL = 0.4;
const DUCK = 0.35;

const film = JSON.parse(readFileSync(join(videoDir, "film.config.json"), "utf8"));
const script = JSON.parse(readFileSync(join(videoDir, "script.json"), "utf8"));
const lockPath = join(videoDir, "narration.lock.json");
const lock = existsSync(lockPath) ? JSON.parse(readFileSync(lockPath, "utf8")) : { scenes: [] };

function round(n) {
  return Math.round(n * 1000) / 1000;
}

function narrationOf(id) {
  const meta = join(videoDir, "assets", "narration", `${id}.json`);
  if (existsSync(meta)) return JSON.parse(readFileSync(meta, "utf8")).duration;
  const entry = lock.scenes.find((s) => s.id === id);
  if (entry) return entry.duration;
  console.error(`build: scene ${id} has no narration (run video/tools/narrate.mjs)`);
  process.exit(1);
}

/** Scene timings in seconds: start, duration, the voice's start and length.*/
function timings() {
  const out = [];
  let t = 0;
  for (const scene of script.scenes) {
    const voice = narrationOf(scene.id);
    const duration = round(voice + AIR_SECONDS);
    out.push({ id: scene.id, chapter: scene.chapter, start: round(t), duration, voiceStart: round(t + VOICE_LEAD), voice });
    t = round(t + duration);
  }
  return { scenes: out, total: t };
}

function render() {
  const { scenes, total } = timings();
  const { width, height } = { width: 1920, height: 1080 };
  const lines = [];
  for (const s of scenes) {
    if (!existsSync(join(videoDir, "compositions", `${s.id}.html`))) continue;
    lines.push(
      `      <div id="${s.id}" data-composition-id="${s.id}" data-composition-src="compositions/${s.id}.html" data-start="${s.start}" data-duration="${s.duration}" data-track-index="1" data-track-kind="graphics" data-width="${width}" data-height="${height}"></div>`,
    );
  }
  for (const s of scenes) {
    lines.push(`      <audio id="vo-${s.id}" class="clip" src="assets/narration/${s.id}.mp3" data-start="${s.voiceStart}" data-duration="${s.voice}" data-track-index="2" data-volume="1"></audio>`);
  }
  // Interface sounds: a soft click one frame after each pointer click a scene declares (data-sfx-click on its ring).
  const frame = round(1 / film.fps);
  for (const s of scenes) {
    const path = join(videoDir, "compositions", `${s.id}.html`);
    if (!existsSync(path)) continue;
    const m = readFileSync(path, "utf8").match(/data-sfx-click="([^"]*)"/);
    if (!m || m[1] === "") continue;
    m[1].split(",").forEach((t, i) => {
      lines.push(`      <audio id="sfx-${s.id}-${i + 1}" class="clip" src="assets/sfx/click-soft.mp3" data-start="${round(s.start + Number(t) + frame)}" data-duration="0.366" data-track-index="3" data-volume="0.35"></audio>`);
    });
  }
  // The music bed (video/tools/bed.mjs), when it has been made: BED_LEVEL in the gaps, ducked to DUCK of that while
  // the narrator speaks (mixing.md), with 0.2 s ramps either side of each line.
  if (existsSync(join(videoDir, "assets", "bgm", "bed.m4a"))) {
    const points = [{ t: 0, v: 1 }];
    for (const s of scenes) {
      const a = round(Math.max(0, s.voiceStart - 0.2));
      const b = round(s.voiceStart + s.voice + 0.2);
      points.push({ t: a, v: 1 }, { t: round(a + 0.2), v: DUCK }, { t: round(b - 0.2), v: DUCK }, { t: b, v: 1 });
    }
    const lane = JSON.stringify({ version: 1, lanes: [{ target: "volume", points }] });
    lines.push(`      <audio id="bed" class="clip" src="assets/bgm/bed.m4a" data-start="0" data-duration="${total}" data-track-index="4" data-volume="${BED_LEVEL}" data-automation='${lane}'></audio>`);
  }
  return { block: lines.join("\n"), total };
}

const html = readFileSync(indexPath, "utf8");
const START = "<!-- build:start -->";
const END = "<!-- build:end -->";
if (!html.includes(START) || !html.includes(END)) {
  console.error("build: video/index.html has no build markers");
  process.exit(1);
}
const { block, total } = render();
let next = html.slice(0, html.indexOf(START) + START.length) + "\n" + block + "\n      " + html.slice(html.indexOf(END));
next = next.replace(/(<div\s+id="root"[^>]*?data-duration=")[^"]*(")/, `$1${total}$2`);
next = next.replace(/(<div\s+id="root"[^>]*?data-fps=")[^"]*(")/, `$1${film.fps}$2`);

if (check) {
  if (next !== html) {
    console.error("build: video/index.html is out of date (run node video/tools/build.mjs)");
    process.exit(1);
  }
  console.log(`build: up to date (${script.scenes.length} scenes, ${total} s)`);
  process.exit(0);
}
writeFileSync(indexPath, next);
console.log(`build: ${script.scenes.length} scenes, ${total} s`);
