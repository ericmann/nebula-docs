#!/usr/bin/env node
// npm run video:verify: checks the rendered film against video/film.config.json (SPEC 6.9 "Render and verify").
// Exits non-zero unless every check holds:
//   - video/out/nebula-docs-walkthrough.mp4 exists;
//   - its duration is within length.minSeconds..length.maxSeconds;
//   - it is 1920 x 1080 at fps frames per second, with an audio stream and a subtitle stream;
//   - integrated loudness is loudness.targetLufs within loudness.toleranceLu (and the true peak at most -1 dBTP);
//   - no stretch longer than motion.maxFreezeSeconds is frozen, by frame differencing at 5 frames per second;
//   - the narration spend in .flight/narration-ledger.json is within narration.maxSpendChars.
// Every threshold is read from video/film.config.json. Usage: node video/tools/verify.mjs [film.mp4]
import { spawn, spawnSync } from "node:child_process";
import { existsSync, readFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const videoDir = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const root = resolve(videoDir, "..");
const config = JSON.parse(readFileSync(join(videoDir, "film.config.json"), "utf8"));
const film = process.argv[2] ? resolve(process.argv[2]) : join(videoDir, "out", "nebula-docs-walkthrough.mp4");
/** Frame differencing: samples a second, the sample size, a pixel's change that counts, and the share of changed
 * pixels under which two samples are the same picture. */
export const SAMPLE_FPS = 5;
const W = 480;
const H = 270;
const PIXEL_DELTA = 3;
export const FROZEN_SHARE = 0.0002;
const TRUE_PEAK_MAX = -1;

const results = [];
const check = (name, ok, detail) => results.push({ name, ok, detail });

function probe(path) {
  const r = spawnSync("ffprobe", ["-v", "error", "-show_entries", "format=duration:stream=codec_type,width,height,r_frame_rate,codec_name", "-of", "json", path], { encoding: "utf8" });
  if (r.status !== 0) throw new Error("ffprobe failed");
  return JSON.parse(r.stdout);
}

function loudness(path) {
  const r = spawnSync("ffmpeg", ["-hide_banner", "-nostats", "-i", path, "-map", "0:a:0", "-af", "ebur128=peak=true", "-f", "null", "-"], { encoding: "utf8", maxBuffer: 1 << 26 });
  const summary = r.stderr.slice(r.stderr.lastIndexOf("Summary:"));
  const lufs = /I:\s+(-?[\d.]+) LUFS/.exec(summary);
  const peak = /Peak:\s+(-?[\d.]+|-inf) dBFS/.exec(summary.slice(summary.indexOf("True peak")));
  return { lufs: lufs ? Number(lufs[1]) : NaN, truePeak: peak ? (peak[1] === "-inf" ? -Infinity : Number(peak[1])) : NaN };
}

/** The share of pixels that changed by more than PIXEL_DELTA between two grey samples. */
export function changedShare(a, b) {
  let n = 0;
  for (let i = 0; i < a.length; i++) if (Math.abs(a[i] - b[i]) > PIXEL_DELTA) n++;
  return n / a.length;
}

/** The longest run of unchanged samples, in seconds, and where it starts. */
export function longestFreeze(shares, fps) {
  let best = 0;
  let bestAt = 0;
  let run = 0;
  shares.forEach((s, i) => {
    run = s < FROZEN_SHARE ? run + 1 : 0;
    if (run > best) {
      best = run;
      bestAt = i + 1 - run;
    }
  });
  return { seconds: best / fps, at: bestAt / fps };
}

function freezes(path) {
  return new Promise((done, fail) => {
    const size = W * H;
    const ff = spawn("ffmpeg", ["-hide_banner", "-loglevel", "error", "-i", path, "-vf", `fps=${SAMPLE_FPS},scale=${W}:${H},format=gray`, "-f", "rawvideo", "-"]);
    let buf = Buffer.alloc(0);
    let prev = null;
    const shares = [];
    ff.stdout.on("data", (chunk) => {
      buf = Buffer.concat([buf, chunk]);
      while (buf.length >= size) {
        const frame = buf.subarray(0, size);
        if (prev) shares.push(changedShare(prev, frame));
        prev = Buffer.from(frame);
        buf = buf.subarray(size);
      }
    });
    ff.on("error", fail);
    ff.on("close", (code) => (code === 0 ? done(shares) : fail(new Error(`ffmpeg exited ${code}`))));
  });
}

function ledgerSpend() {
  const path = join(root, ".flight", "narration-ledger.json");
  if (!existsSync(path)) return null;
  const entries = JSON.parse(readFileSync(path, "utf8"));
  return entries.reduce((n, e) => n + (Number(e.characters) || 0), 0);
}

async function main() {
  check("file exists", existsSync(film), film);
  if (!existsSync(film)) return;
  const info = probe(film);
  const duration = Number(info.format.duration);
  check("duration", duration >= config.length.minSeconds && duration <= config.length.maxSeconds, `${duration.toFixed(2)} s (${config.length.minSeconds} to ${config.length.maxSeconds})`);
  const video = info.streams.find((s) => s.codec_type === "video");
  const [num, den] = String(video?.r_frame_rate ?? "0/1").split("/").map(Number);
  check("1920 x 1080", video?.width === 1920 && video?.height === 1080, `${video?.width} x ${video?.height}`);
  check("frame rate", Math.abs(num / den - config.fps) < 0.01, `${(num / den).toFixed(3)} fps (want ${config.fps})`);
  check("audio stream", info.streams.some((s) => s.codec_type === "audio"), "");
  check("subtitle stream", info.streams.some((s) => s.codec_type === "subtitle"), "");
  const loud = loudness(film);
  check("loudness", Math.abs(loud.lufs - config.loudness.targetLufs) <= config.loudness.toleranceLu, `${loud.lufs} LUFS (${config.loudness.targetLufs} +/- ${config.loudness.toleranceLu})`);
  check("true peak", loud.truePeak <= TRUE_PEAK_MAX, `${loud.truePeak} dBTP (at most ${TRUE_PEAK_MAX})`);
  const shares = await freezes(film);
  const f = longestFreeze(shares, SAMPLE_FPS);
  check("no frozen stretch", f.seconds <= config.motion.maxFreezeSeconds, `longest ${f.seconds.toFixed(1)} s at ${f.at.toFixed(1)} s (at most ${config.motion.maxFreezeSeconds})`);
  const spent = ledgerSpend();
  check("narration spend", spent !== null && spent <= config.narration.maxSpendChars, `${spent} of ${config.narration.maxSpendChars} characters`);
}

if (import.meta.url === `file://${process.argv[1]}`) {
  main()
    .catch((err) => check("verify ran", false, String(err.message ?? err)))
    .finally(() => {
      for (const r of results) console.log(`verify: ${r.ok ? "ok  " : "FAIL"} ${r.name}${r.detail ? `: ${r.detail}` : ""}`);
      const failed = results.filter((r) => !r.ok).length;
      console.log(`verify: ${failed === 0 ? "all checks pass" : `${failed} check(s) failed`}`);
      process.exit(failed === 0 ? 0 : 1);
    });
}
