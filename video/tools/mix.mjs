#!/usr/bin/env node
// The film's sound and its loudness (SPEC 6.9 "Sound"). Narration is the clock.
//   1. Places every event of video/sound.json from video/timeline.json: a scene, a cue phrase from its word timings
//      (as NDHighlight.cue finds it) plus an offset, or a typing run spread at the same cadence NDShot.type uses.
//      Each sound peaks one frame after its picture. Takes of a sound are rotated.
//   2. Copies the bundled files it uses into video/assets/sound/ (ignored, like the narration) and writes one <audio>
//      clip per event into video/index.html between the sound markers, so preview and render hear them.
//   3. Renders the whole mix (every narration clip at its start, every sound at its level) with ffmpeg into
//      video/out/nebula-docs-walkthrough.mix.wav, finds the master gain that puts its integrated loudness at
//      loudness.targetLufs, limits the peaks so the true peak stays at or under -1 dBTP, measures again, and records
//      the gain and the measurements in video/sound.json. render.mjs (P10-25) muxes this file as the film's audio.
// There is no music bed unless sound.json says one is present (only when signed in; this tool never signs in).
// Usage: node video/tools/mix.mjs             place, write, render the mix, set the master gain, measure
//        node video/tools/mix.mjs --measure   (re)build the mix when it is missing, measure it, and exit 1 unless
//                                             loudness and true peak are within the configured limits
import { spawnSync } from "node:child_process";
import { copyFileSync, existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { homedir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const videoDir = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const soundPath = join(videoDir, "sound.json");
const indexPath = join(videoDir, "index.html");
const soundDir = join(videoDir, "assets", "sound");
const outDir = join(videoDir, "out");
const mixPath = join(outDir, "nebula-docs-walkthrough.mix.wav");
const START = "<!-- sound:start -->";
const END = "<!-- sound:end -->";
/** One frame at the film's rate: a sound peaks just after the picture it belongs to. */
const config = JSON.parse(readFileSync(join(videoDir, "film.config.json"), "utf8"));
const FRAME = 1 / config.fps;
const TRUE_PEAK_MAX = -1;

const round = (n) => Math.round(n * 1000) / 1000;
const norm = (w) => String(w).toLowerCase().replace(/[^a-z0-9]+/g, "");

/** Scene seconds when `phrase` starts, from the scene's word timings (the same rule as NDHighlight.cue). */
export function cue(scene, phrase) {
  if (phrase === null) return 0;
  if (phrase === "@voiceEnd") return round(scene.voiceStart + scene.voice);
  const want = String(phrase).split(/\s+/).map(norm).filter(Boolean);
  const words = scene.words;
  for (let i = 0; i + want.length <= words.length; i++) {
    let ok = true;
    for (let j = 0; j < want.length; j++) if (norm(words[i + j].word) !== want[j]) ok = false;
    if (ok) return round(scene.voiceStart + words[i].start);
  }
  throw new Error(`mix: scene ${scene.id} has no word timing for "${phrase}"`);
}

/** Every event's absolute time and sound name, in time order. */
export function place(timeline, events) {
  const byId = new Map(timeline.scenes.map((s) => [s.id, s]));
  const out = [];
  for (const ev of events) {
    const scene = byId.get(ev.scene);
    if (!scene) throw new Error(`mix: no scene ${ev.scene}`);
    const at = (pair) => cue(scene, pair[0]) + pair[1];
    if (ev.at) {
      out.push({ scene: ev.scene, sound: ev.sound, t: round(scene.start + at(ev.at) + FRAME) });
    } else {
      const from = at(ev.run.from);
      const until = at(ev.run.until);
      const cadence = Math.max(0.12, (until - from) / Math.max(1, ev.run.count));
      for (let i = 0; i < ev.run.count; i++) {
        if (ev.run.pick && !ev.run.pick.includes(i)) continue;
        out.push({ scene: ev.scene, sound: ev.sound, t: round(scene.start + from + i * cadence + FRAME) });
      }
    }
  }
  out.sort((a, b) => a.t - b.t || a.sound.localeCompare(b.sound));
  const turn = {};
  return out.map((e, i) => {
    const n = turn[e.sound] ?? 0;
    turn[e.sound] = n + 1;
    return { id: `sfx-${String(i + 1).padStart(3, "0")}`, ...e, take: n };
  });
}

function duration(path) {
  const r = spawnSync("ffprobe", ["-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", path], { encoding: "utf8" });
  if (r.status !== 0) throw new Error(`mix: ffprobe failed on ${path}`);
  return round(Number(r.stdout.trim()));
}

/** The clips, each on the lowest sound lane (from track 3) where it overlaps nothing (HyperFrames' lane rule). */
export function soundBlock(placed, takes, durations) {
  const laneEnds = [];
  return placed
    .map((e) => {
      const take = takes[e.sound][e.take % takes[e.sound].length];
      const length = round(durations[take.file] / take.rate);
      let lane = laneEnds.findIndex((t) => t <= e.t);
      if (lane < 0) lane = laneEnds.length;
      laneEnds[lane] = round(e.t + length);
      const rate = take.rate === 1 ? "" : ` data-playback-rate="${take.rate}"`;
      return `      <audio id="${e.id}" class="clip" src="assets/sound/${take.file}" data-start="${e.t}" data-duration="${length}" data-track-index="${3 + lane}" data-volume="${take.volume}"${rate}></audio>`;
    })
    .join("\n");
}

function writeIndex(block) {
  const html = readFileSync(indexPath, "utf8");
  let next;
  if (html.includes(START)) {
    next = html.slice(0, html.indexOf(START) + START.length) + "\n" + block + "\n      " + html.slice(html.indexOf(END));
  } else {
    const anchor = "<!-- build:end -->";
    if (!html.includes(anchor)) throw new Error("mix: video/index.html has no build:end marker");
    next = html.replace(anchor, `${anchor}\n      <!-- interface sounds: written by video/tools/mix.mjs between the markers -->\n      ${START}\n${block}\n      ${END}`);
  }
  if (next !== html) writeFileSync(indexPath, next);
}

/** Integrated loudness (LUFS) and true peak (dBTP) of a file, from ffmpeg's EBU R128 meter. */
export function measure(path) {
  const r = spawnSync("ffmpeg", ["-hide_banner", "-nostats", "-i", path, "-af", "ebur128=peak=true", "-f", "null", "-"], { encoding: "utf8", maxBuffer: 1 << 26 });
  const text = r.stderr;
  const summary = text.slice(text.lastIndexOf("Summary:"));
  const lufs = /I:\s+(-?[\d.]+) LUFS/.exec(summary);
  const peak = /Peak:\s+(-?[\d.]+|-inf) dBFS/.exec(summary.slice(summary.indexOf("True peak")));
  if (!lufs || !peak) throw new Error("mix: could not read the loudness meter");
  return { lufs: Number(lufs[1]), truePeak: peak[1] === "-inf" ? -Infinity : Number(peak[1]) };
}

/** Renders the mix: narration and sounds at their starts, then the master gain, then a limiter under -1 dBTP. */
function render(timeline, placed, takes, total, gainDb) {
  const inputs = [];
  const chains = [];
  const labels = [];
  for (const s of timeline.scenes) {
    const file = join(videoDir, "assets", "narration", `${s.id}.mp3`);
    if (!existsSync(file)) throw new Error(`mix: narration missing for ${s.id}`);
    const i = inputs.length / 2;
    inputs.push("-i", file);
    chains.push(`[${i}:a]aresample=48000,aformat=channel_layouts=stereo,adelay=${Math.round((s.start + s.voiceStart) * 1000)}:all=1[a${i}]`);
    labels.push(`[a${i}]`);
  }
  for (const e of placed) {
    const take = takes[e.sound][e.take % takes[e.sound].length];
    const i = inputs.length / 2;
    inputs.push("-i", join(soundDir, take.file));
    const tempo = take.rate === 1 ? "" : `,atempo=${take.rate}`;
    chains.push(`[${i}:a]aresample=48000,aformat=channel_layouts=stereo${tempo},volume=${take.volume},adelay=${Math.round(e.t * 1000)}:all=1[a${i}]`);
    labels.push(`[a${i}]`);
  }
  // The limiter's ceiling sits below -1 dBFS with room for inter-sample peaks; the meter checks the true peak after.
  const ceiling = Math.pow(10, (TRUE_PEAK_MAX - 1.5) / 20).toFixed(4);
  const graph =
    chains.join(";") +
    `;${labels.join("")}amix=inputs=${labels.length}:normalize=0:duration=longest,apad,atrim=0:${total},volume=${gainDb.toFixed(2)}dB,alimiter=limit=${ceiling}:level=false:attack=2:release=60[out]`;
  mkdirSync(outDir, { recursive: true });
  const scriptPath = join(outDir, "mix.filtergraph.txt");
  writeFileSync(scriptPath, graph);
  const r = spawnSync("ffmpeg", ["-hide_banner", "-y", "-loglevel", "error", ...inputs, "-filter_complex_script", scriptPath, "-map", "[out]", "-ar", "48000", "-c:a", "pcm_s16le", mixPath], {
    encoding: "utf8",
    maxBuffer: 1 << 26,
  });
  if (r.status !== 0) throw new Error(`mix: ffmpeg failed: ${r.stderr.slice(-400)}`);
}

function within(m) {
  return Math.abs(m.lufs - config.loudness.targetLufs) <= config.loudness.toleranceLu && m.truePeak <= TRUE_PEAK_MAX;
}

function report(m) {
  console.log(`mix: integrated loudness ${m.lufs.toFixed(1)} LUFS (target ${config.loudness.targetLufs} +/- ${config.loudness.toleranceLu}), true peak ${m.truePeak.toFixed(1)} dBTP (limit ${TRUE_PEAK_MAX})`);
}

if (import.meta.url === `file://${process.argv[1]}`) {
  try {
    const sound = JSON.parse(readFileSync(soundPath, "utf8"));
    const timeline = JSON.parse(readFileSync(join(videoDir, "timeline.json"), "utf8"));
    if (timeline.provisional) throw new Error("mix: the timeline is provisional; narrate and build first");
    const measureOnly = process.argv.includes("--measure");
    if (measureOnly && existsSync(mixPath)) {
      const m = measure(mixPath);
      report(m);
      process.exit(within(m) ? 0 : 1);
    }
    // 1 and 2: place the events, copy the files, write the clips.
    const srcDir = sound.source.dir.replace(/^~/, homedir());
    mkdirSync(soundDir, { recursive: true });
    const durations = {};
    for (const list of Object.values(sound.takes)) {
      for (const take of list) {
        const dest = join(soundDir, take.file);
        if (!existsSync(dest)) copyFileSync(join(srcDir, take.file), dest);
        durations[take.file] = duration(dest);
      }
    }
    const placed = place(timeline, sound.events);
    writeIndex(soundBlock(placed, sound.takes, durations));
    // 3: the mix at unity, its loudness, the gain to the target, then the mix again under the limiter.
    render(timeline, placed, sound.takes, timeline.total, 0);
    const raw = measure(mixPath);
    let gain = round(config.loudness.targetLufs - raw.lufs);
    let m = raw;
    for (let pass = 0; pass < 4; pass++) {
      render(timeline, placed, sound.takes, timeline.total, gain);
      m = measure(mixPath);
      if (within(m)) break;
      gain = round(gain + (config.loudness.targetLufs - m.lufs));
    }
    sound.masterGainDb = gain;
    sound.measured = { lufs: m.lufs, truePeak: m.truePeak, events: placed.length };
    writeFileSync(soundPath, JSON.stringify(sound, null, 2) + "\n");
    console.log(`mix: ${placed.length} sounds placed; master gain ${gain} dB`);
    report(m);
    process.exit(within(m) ? 0 : 1);
  } catch (err) {
    console.error(String(err.message ?? err));
    process.exit(2);
  }
}
