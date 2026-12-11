// The music bed (SPEC 6.8 "Sound"): the catalog track picked through media-use (HeyGen's catalog, signed in) is looped
// to the film's length with 2 s crossfades, faded in over 0.4 s and out over 1.5 s (film.md "On music"), and written to
// assets/bgm/bed.m4a. Neither the source nor the bed is committed (video/.media/ and video/assets/bgm/ are ignored).
// Usage: node video/tools/bed.mjs   (after build.mjs, which sets the root's duration)
import { spawnSync } from "node:child_process";
import { existsSync, mkdirSync, readFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const videoDir = resolve(dirname(fileURLToPath(import.meta.url)), "..");
/** The track media-use resolved for "soft corporate background music, gentle, minimal" (95 s, heygen.audio.sounds). */
const SOURCE = join(videoDir, ".media", "audio", "bgm", "bgm_003.wav");
const OUT = join(videoDir, "assets", "bgm", "bed.m4a");
const CROSSFADE = 2;

if (!existsSync(SOURCE)) {
  console.error("bed: the source track is missing; resolve it again with npx hyperframes media-use resolve --type bgm (see video/README.md)");
  process.exit(1);
}
const html = readFileSync(join(videoDir, "index.html"), "utf8");
const total = Number((html.match(/<div\s+id="root"[^>]*?data-duration="([^"]+)"/) || [])[1]);
if (!(total > 0)) {
  console.error("bed: the root has no duration (run video/tools/build.mjs first)");
  process.exit(1);
}
const probe = spawnSync("ffprobe", ["-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", SOURCE], { encoding: "utf8" });
const length = Number(probe.stdout.trim());
const copies = Math.ceil((total + CROSSFADE) / (length - CROSSFADE)) + 1;
const inputs = [];
for (let i = 0; i < copies; i++) inputs.push("-i", SOURCE);
let chain = "";
let last = "[0:a]";
for (let i = 1; i < copies; i++) {
  const out = i === copies - 1 ? "[looped]" : `[x${i}]`;
  chain += `${last}[${i}:a]acrossfade=d=${CROSSFADE}:c1=tri:c2=tri${out};`;
  last = out;
}
if (copies === 1) chain = "[0:a]anull[looped];";
const filter = `${chain}[looped]atrim=0:${total},afade=t=in:st=0:d=0.4,afade=t=out:st=${Math.max(0, total - 1.5)}:d=1.5[bed]`;
mkdirSync(dirname(OUT), { recursive: true });
const run = spawnSync("ffmpeg", ["-y", "-v", "error"].concat(inputs, ["-filter_complex", filter, "-map", "[bed]", "-c:a", "aac", "-b:a", "160k", OUT]), { encoding: "utf8" });
if (run.status !== 0) {
  console.error(`bed: ffmpeg failed: ${(run.stderr || "").slice(0, 400)}`);
  process.exit(1);
}
console.log(`bed: ${OUT.replace(videoDir + "/", "")} ${total} s from ${copies} copies of a ${length} s track`);
