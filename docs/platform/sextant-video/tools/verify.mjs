// Verifies the rendered film (SPEC 6.8 "Render and verify"). Prints each measurement and exits 1 unless every check
// holds; every limit is read from video/film.config.json. Needs ffprobe and ffmpeg.
// Usage: node video/tools/verify.mjs [--file <mp4>]
import { spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import { existsSync, readFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const videoDir = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const args = process.argv.slice(2);
const fileAt = args.indexOf("--file");
const file = fileAt >= 0 && args[fileAt + 1] ? resolve(args[fileAt + 1]) : join(videoDir, "out", "sextant-walkthrough.mp4");
const vtt = join(videoDir, "out", "sextant-walkthrough.vtt");
const film = JSON.parse(readFileSync(join(videoDir, "film.config.json"), "utf8"));
const script = JSON.parse(readFileSync(join(videoDir, "script.json"), "utf8"));
const html = readFileSync(join(videoDir, "index.html"), "utf8");
const rootDuration = Number((html.match(/<div\s+id="root"[^>]*?data-duration="([^"]+)"/) || [])[1]);

/** Must match video/tools/narrate.mjs: the cache key covers the spoken text, voice, model, format and settings. */
const VOICE_SETTINGS = { stability: 0.5, similarity_boost: 0.75, style: 0, use_speaker_boost: true };
const SILENCE_MAX = 4;
const BLACK_MAX = 0.5;
const DURATION_SLACK = 0.5;
const VTT_SLACK = 2;

const CHECKS = [
  "the file exists",
  `duration within ${film.length.minSeconds} to ${film.length.maxSeconds} s and within ${DURATION_SLACK} s of the root's data-duration`,
  `one H.264 video stream at 1920 x 1080 and ${film.fps} fps`,
  "one audio stream",
  `integrated loudness within ${film.loudness.toleranceLu} LU of ${film.loudness.targetLufs} LUFS (ebur128)`,
  `no silence longer than ${SILENCE_MAX} s (silencedetect)`,
  `no frozen picture longer than ${film.motion.maxFreezeSeconds} s (freezedetect)`,
  `no black longer than ${BLACK_MAX} s after the first second (blackdetect)`,
  "every scene has narration whose cache key matches its current text",
  `the .vtt exists and its last cue ends within ${VTT_SLACK} s of the end`,
];

let failed = 0;
function report(ok, name, detail) {
  if (!ok) failed += 1;
  console.log(`${ok ? "ok  " : "FAIL"} ${name}${detail ? ` - ${detail}` : ""}`);
}

if (!existsSync(file)) {
  console.log(`FAIL the file exists - ${file.replace(videoDir + "/", "video/")}: file does not exist`);
  console.log("checks it runs once the file exists:");
  for (const c of CHECKS) console.log(`  - ${c}`);
  process.exit(1);
}
report(true, CHECKS[0], file.replace(videoDir + "/", "video/"));

function run(cmd, argv) {
  const r = spawnSync(cmd, argv, { encoding: "utf8", maxBuffer: 256 * 1024 * 1024 });
  return { status: r.status, out: r.stdout || "", err: r.stderr || "" };
}

// Streams and duration
const probe = JSON.parse(run("ffprobe", ["-v", "error", "-show_entries", "format=duration:stream=codec_type,codec_name,width,height,avg_frame_rate", "-of", "json", file]).out || "{}");
const duration = Number(probe.format && probe.format.duration);
const streams = probe.streams || [];
const videos = streams.filter((s) => s.codec_type === "video");
const audios = streams.filter((s) => s.codec_type === "audio");
report(
  duration >= film.length.minSeconds && duration <= film.length.maxSeconds && Math.abs(duration - rootDuration) <= DURATION_SLACK,
  CHECKS[1],
  `${duration.toFixed(3)} s (root ${rootDuration} s)`,
);
const v = videos[0] || {};
const [num, den] = String(v.avg_frame_rate || "0/1").split("/").map(Number);
const fps = den ? num / den : 0;
report(videos.length === 1 && v.codec_name === "h264" && v.width === 1920 && v.height === 1080 && Math.abs(fps - film.fps) < 0.01, CHECKS[2], `${videos.length} video stream(s), ${v.codec_name} ${v.width}x${v.height} at ${fps.toFixed(3)} fps`);
report(audios.length === 1, CHECKS[3], `${audios.length} audio stream(s)`);

// Loudness
const loud = run("ffmpeg", ["-nostats", "-i", file, "-map", "0:a:0", "-filter:a", "ebur128", "-f", "null", "-"]).err;
const integrated = Number((loud.match(/Integrated loudness:\s*\n\s*I:\s*(-?[\d.]+) LUFS/) || [])[1]);
report(Math.abs(integrated - film.loudness.targetLufs) <= film.loudness.toleranceLu, CHECKS[4], `${integrated} LUFS`);

// Silence
const sil = run("ffmpeg", ["-nostats", "-i", file, "-map", "0:a:0", "-af", `silencedetect=noise=-50dB:d=${SILENCE_MAX}`, "-f", "null", "-"]).err;
const silences = [...sil.matchAll(/silence_duration:\s*([\d.]+)/g)].map((m) => Number(m[1]));
report(silences.length === 0, CHECKS[5], silences.length ? `${silences.length} silence(s), longest ${Math.max(...silences)} s` : "none");

// Freeze and black (one decode)
const pic = run("ffmpeg", ["-nostats", "-i", file, "-map", "0:v:0", "-vf", `freezedetect=n=-60dB:d=${film.motion.maxFreezeSeconds},blackdetect=d=${BLACK_MAX}:pix_th=0.10`, "-f", "null", "-"]).err;
const freezes = [...pic.matchAll(/freeze_duration:\s*([\d.]+)/g)].map((m) => Number(m[1]));
report(freezes.length === 0, CHECKS[6], freezes.length ? `${freezes.length} freeze(s), longest ${Math.max(...freezes)} s` : "none");
const blacks = [...pic.matchAll(/black_start:([\d.]+)\s+black_end:([\d.]+)\s+black_duration:([\d.]+)/g)]
  .map((m) => ({ start: Number(m[1]), duration: Number(m[3]) }))
  .filter((b) => b.start >= 1 && b.duration > BLACK_MAX);
report(blacks.length === 0, CHECKS[7], blacks.length ? `${blacks.length} black stretch(es), first at ${blacks[0].start} s` : "none");

// Narration matches the script
const stale = [];
for (const scene of script.scenes) {
  const spoken = typeof scene.say === "string" && scene.say.trim() !== "" ? scene.say : scene.text;
  const key = createHash("sha256").update(JSON.stringify({ spoken, voice: film.voice.id, model: film.voice.model, format: film.voice.outputFormat, settings: VOICE_SETTINGS })).digest("hex");
  const meta = join(videoDir, "assets", "narration", `${scene.id}.json`);
  const mp3 = join(videoDir, "assets", "narration", `${scene.id}.mp3`);
  if (!existsSync(meta) || !existsSync(mp3) || JSON.parse(readFileSync(meta, "utf8")).key !== key) stale.push(scene.id);
}
report(stale.length === 0, CHECKS[8], stale.length ? `stale or missing: ${stale.join(", ")}` : `${script.scenes.length} scenes`);

// Captions
if (!existsSync(vtt)) report(false, CHECKS[9], "video/out/sextant-walkthrough.vtt does not exist");
else {
  const ends = [...readFileSync(vtt, "utf8").matchAll(/-->\s*(\d+):(\d+):(\d+)\.(\d+)/g)].map((m) => Number(m[1]) * 3600 + Number(m[2]) * 60 + Number(m[3]) + Number(m[4]) / 1000);
  const last = ends.length ? ends[ends.length - 1] : 0;
  report(ends.length > 0 && Math.abs(duration - last) <= VTT_SLACK, CHECKS[9], `last cue ends ${last.toFixed(3)} s of ${duration.toFixed(3)} s`);
}

console.log(failed === 0 ? "verify: all checks hold" : `verify: ${failed} check(s) failed`);
process.exit(failed === 0 ? 0 : 1);
