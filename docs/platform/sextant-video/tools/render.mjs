// Renders the film (SPEC 6.8 "Render and verify"): build.mjs --check, then HyperFrames at delivery quality into a
// temporary file, then captions.mjs, then ffmpeg copies the picture, brings the mix to loudness.targetLufs with one
// linear gain and a sample-peak limiter at -1.5 dBFS (true peak at or below -1 dBTP) (mixing.md: match levels, nothing clips), and adds the .vtt as a soft subtitle
// track, writing video/out/sextant-walkthrough.mp4. About 35,000 frames: it takes hours, so in the flight it runs only
// through the verify tool, never in a foreground shell.
// Usage: node video/tools/render.mjs [--start <s> --end <s> --out <file>]   (a slice, for a quick test of the chain)
import { spawnSync } from "node:child_process";
import { existsSync, mkdirSync, readFileSync, renameSync, rmSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const videoDir = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const film = JSON.parse(readFileSync(join(videoDir, "film.config.json"), "utf8"));
const args = process.argv.slice(2);
const opt = (name) => {
  const i = args.indexOf(name);
  return i >= 0 ? args[i + 1] : null;
};
const out = resolve(opt("--out") || join(videoDir, "out", "sextant-walkthrough.mp4"));
const start = opt("--start");
const end = opt("--end");
const outDir = dirname(out);
const raw = join(outDir, ".render-raw.mp4");
const vtt = join(videoDir, "out", "sextant-walkthrough.vtt");
// Sample-peak ceiling before AAC: encoding adds about 0.2 dB of inter-sample peak, so -1.5 dBFS keeps the file at or below -1 dBTP.
const LIMIT_DBFS = -1.5;

function step(name, cmd, argv, options = {}) {
  console.log(`render: ${name}`);
  const r = spawnSync(cmd, argv, Object.assign({ stdio: "inherit", cwd: videoDir, env: Object.assign({}, process.env, { HYPERFRAMES_NO_TELEMETRY: "1" }) }, options));
  if (r.status !== 0) {
    console.error(`render: ${name} failed (exit ${r.status})`);
    process.exit(1);
  }
}

mkdirSync(outDir, { recursive: true });
step("build.mjs --check", process.execPath, [join(videoDir, "tools", "build.mjs"), "--check"]);
if (!existsSync(join(videoDir, "assets", "captures", "manifest.json"))) {
  console.error("render: no captures (run video/tools/capture.mjs)");
  process.exit(1);
}
const hf = ["--yes", "hyperframes@0.10.23", "render", "--quality", "delivery", "--fps", String(film.fps), "--quiet", "-o", raw];
if (start !== null) hf.push("--start", start);
if (end !== null) hf.push("--end", end);
rmSync(raw, { force: true });
step("hyperframes render (delivery)", "npx", hf);
step("captions.mjs", process.execPath, [join(videoDir, "tools", "captions.mjs")]);

// Loudness: measure the mix, then one gain to the target and a limiter at -1.5 dBFS (true peak at or below -1 dBTP).
const meas = spawnSync("ffmpeg", ["-nostats", "-i", raw, "-map", "0:a:0", "-filter:a", "ebur128=peak=true", "-f", "null", "-"], { encoding: "utf8", maxBuffer: 64 * 1024 * 1024 });
const integrated = Number(((meas.stderr || "").match(/Integrated loudness:\s*\n\s*I:\s*(-?[\d.]+) LUFS/) || [])[1]);
if (!Number.isFinite(integrated)) {
  console.error("render: could not measure the mix's loudness");
  process.exit(1);
}
const gain = Math.round((film.loudness.targetLufs - integrated) * 100) / 100;
console.log(`render: mix at ${integrated} LUFS, gain ${gain} dB to ${film.loudness.targetLufs} LUFS`);
const limit = Math.pow(10, LIMIT_DBFS / 20).toFixed(4);
const tmp = join(outDir, ".render-out.mp4");
const mux = ["-y", "-v", "error", "-i", raw];
const withCaptions = start === null && end === null && existsSync(vtt);
if (withCaptions) mux.push("-i", vtt);
mux.push("-map", "0:v:0", "-map", "0:a:0");
if (withCaptions) mux.push("-map", "1:0");
mux.push("-c:v", "copy", "-af", `volume=${gain}dB,alimiter=limit=${limit}:level=false`, "-c:a", "aac", "-b:a", "192k", "-ar", "48000");
if (withCaptions) mux.push("-c:s", "mov_text", "-metadata:s:s:0", "language=eng", "-metadata:s:s:0", "title=English");
mux.push("-movflags", "+faststart", tmp);
step("mux (picture copied, mix leveled, captions as a soft track)", "ffmpeg", mux);
renameSync(tmp, out);
rmSync(raw, { force: true });
console.log(`render: wrote ${out.replace(videoDir + "/", "video/")}`);
