#!/usr/bin/env node
// npm run video:render: renders video/out/nebula-docs-walkthrough.mp4 (SPEC 6.9 "Render and verify"). It takes
// hours, so it runs only through kukulu_verify (docs/kukulu.json gives it its own timeout), never in the foreground.
//   1. Build: facts and timeline (npm run video:build).
//   2. Narration: when a scene's voice is out of date (narrate.mjs --dry-run lists it to send) and the key is in the
//      environment, narrate it (cached scenes are never sent again) and build once more. Without the key the stale
//      scene is reported and the render goes on with the voice that exists: never another voice, never silence.
//   3. The sound mix (video/tools/mix.mjs) and the captions (video/tools/captions.mjs), from the final timeline.
//   4. The picture: HyperFrames render at 1920 x 1080 and film.config.json's fps, delivery quality.
//   5. The film: the picture, the mix as its audio and the captions as a soft subtitle track (mov_text), muxed by
//      ffmpeg into video/out/nebula-docs-walkthrough.mp4. Nothing is burned in.
import { spawnSync } from "node:child_process";
import { existsSync, readFileSync, rmSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { hyperframes } from "./hf.mjs";

const videoDir = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const root = resolve(videoDir, "..");
const out = join(videoDir, "out");
const picture = join(out, "nebula-docs-walkthrough.picture.mp4");
const mix = join(out, "nebula-docs-walkthrough.mix.wav");
const vtt = join(out, "nebula-docs-walkthrough.vtt");
const film = join(out, "nebula-docs-walkthrough.mp4");
const config = JSON.parse(readFileSync(join(videoDir, "film.config.json"), "utf8"));

function step(name, cmd, args, options = {}) {
  console.log(`render: ${name}`);
  const r = spawnSync(cmd, args, { cwd: root, stdio: "inherit", ...options });
  if (r.status !== 0) {
    console.error(`render: ${name} failed (exit ${r.status})`);
    process.exit(1);
  }
}

function staleScenes() {
  const r = spawnSync(process.execPath, [join(videoDir, "tools", "narrate.mjs"), "--dry-run"], { cwd: root, encoding: "utf8" });
  return [...String(r.stdout).matchAll(/^send\s+(\S+)/gm)].map((m) => m[1]);
}

step("build (facts and timeline)", "npm", ["run", "video:build"]);
const stale = staleScenes();
if (stale.length > 0) {
  if (process.env.ELEVENLABS_API_KEY) {
    step(`narrate ${stale.join(", ")}`, "npm", ["run", "video:narrate"]);
    step("build again (narration timings)", process.execPath, [join(videoDir, "tools", "build.mjs")]);
  } else {
    console.error(`render: WARNING narration is out of date for ${stale.join(", ")} and ELEVENLABS_API_KEY is not set; the existing voice is used`);
  }
}
step("sound mix", process.execPath, [join(videoDir, "tools", "mix.mjs")]);
step("captions", process.execPath, [join(videoDir, "tools", "captions.mjs")]);

console.log(`render: picture at 1920x1080, ${config.fps} fps (HyperFrames)`);
if (existsSync(picture)) rmSync(picture);
const r = hyperframes(["render", videoDir, "--output", picture, "--fps", String(config.fps), "--quality", "delivery", "--resolution", "landscape"], { cwd: videoDir });
if (r.status !== 0 || !existsSync(picture)) {
  console.error(`render: HyperFrames render failed (exit ${r.status})`);
  process.exit(1);
}

step("mux picture, mix and captions", "ffmpeg", [
  "-hide_banner", "-y", "-loglevel", "error",
  "-i", picture, "-i", mix, "-i", vtt,
  "-map", "0:v:0", "-map", "1:a:0", "-map", "2:s:0",
  "-c:v", "copy", "-c:a", "aac", "-b:a", "192k", "-c:s", "mov_text",
  "-metadata:s:s:0", "language=eng", "-metadata:s:a:0", "language=eng",
  "-movflags", "+faststart",
  film,
]);
console.log(`render: wrote ${film}`);
