# Film spec: "One plan, from a blank page to print"

This file follows `~/.claude/skills/hyperframes/references/spec.md`. It restates SPEC 6.9 so the Phase 10 tasks can work from it alone. It covers the picked storyline A in `video/STORYLINES.md`. When this file and `docs/SPEC.md` disagree, `docs/SPEC.md` wins; fix this file.

## The viewer

The viewer writes in Word or Google Docs today. At the end they should know three things:

1. This is a real paged word processor in a browser: pages, margins, footnotes, and print that matches the screen.
2. Review happens with signed-in people, at roles the owner chooses.
3. The whole product, documents included, lives in a Space its owner controls.

GOAL: the viewer finishes believing they could write, review and print their next plan here, in a place they own.

## Owner decisions (not the implementer's to change)

- **Narration voice.** Only the ElevenLabs voice in `video/film.config.json` `voice.id` (default `Xb7hH8MSUJpSbSDYk0k2`, "Alice"). It uses `voice.model` `eleven_multilingual_v2` and `voice.outputFormat` `mp3_44100_128`, the key comes from `ELEVENLABS_API_KEY`, and requests go through the `with-timestamps` endpoint. No other voice or engine: no Kokoro, no `hyperframes tts`, no HeyGen.
- **When narration is impossible.** If ElevenLabs cannot be reached or `narration.maxSpendChars` (24000) is spent, the narration task blocks. The film is never rendered with another voice or with silence.
- **Format.** 1920 x 1080 at 60 frames per second, six to eight minutes long (`length.minSeconds` 360, `length.maxSeconds` 480).
- **Screens.** Every screen is a real capture of the live Space, never redrawn. The one fallback is the harness capture described under "Capture" below.
- **Claims.** Claims are limited to what this build does. Never say "replaces Word" without the narration's qualifiers. Mention tracked changes only to say they are not here. Name no customer, price or date.
- **Rendered media.** Rendered media is not committed. `video/out/`, `video/assets/narration/` and `video/assets/captures/` are git-ignored.
- **No HyperFrames side effects.** Never run `hyperframes preview`, `publish`, `cloud`, `feedback`, `auth login`, `open` or `events`. Send no telemetry. Do not stop for approval: the operator is absent and has picked the storyline.

## Output and time

OUTPUT: HyperFrames 0.10.x, 1920 x 1080, 60 fps.

TIME: 420 s target (360 to 480) x 60 = 25200 frames. Narration is the clock, so each scene's `data-start` and `data-duration` are written by `video/tools/build.mjs` from the narration durations. No BPM: the bed, if any, is calm and the cuts follow the voice.

## Chapters

Times are targets; the narration sets the real ones. Chapters 2 to 8 are the body, and each must be recognizably the live application.

| # | Chapter | About | On screen (live captures unless stated) |
|---|---|---|---|
| 1 | Cold open | 0:00 to 0:25 | Drawn in the film's own vector style. A blank sheet of paper settles onto a desk, and the question "What do you need from a word processor?" resolves into the product name. No interface yet |
| 2 | The page | 0:25 to 1:20 | A new document as Maya: the page, the ruler, the margins. She types a title, a heading and a paragraph, applies styles from the menu, then adds a list and a table. Zoom to two pages and back: no line moves |
| 3 | A real document | 1:20 to 2:05 | The nine-page plan: the outline with page numbers, a jump to page 4, a footnote at the foot of its page, the running header and page numbers, the word count, find and replace |
| 4 | It keeps your work | 2:05 to 2:50 | "Saved · version N" ticking over; the editing line; the recovered-draft notice on Home; version history and "Sent to leadership"; a restore that first saves the current text |
| 5 | Share with the people you choose | 2:50 to 3:40 | The share page: everyone at the company can view; Aiko added as "Can comment"; Priya, a guest, sees only this one document; Renee's access comes from the folder |
| 6 | Review | 3:40 to 4:55 | As Dev: select a phrase and comment. As Maya: the card beside the text and a reply. She rewrites the sentence and the highlight follows. A comment whose words changed stays attached to its paragraph. Resolve; the notification list |
| 7 | Word in, paper out | 4:55 to 5:55 | Import a `.docx`: its headings, table and footnotes arrive intact. Page setup: change a margin and the pages repaginate. Print: the PDF page beside the editor page, line for line. Download a Word file |
| 8 | Who runs it | 5:55 to 6:30 | Admin, as the home account: people and roles, a pending guest approved, a departed member's document transferred without anyone reading it, the audit note |
| 9 | How it is built | 6:30 to 7:10 | Dark chapter. One Space: sign-in, a database, a daily job, nothing else. Every table denies direct access, and there is one door to the data, drawn as a diagram that grows from SPEC section 4. Conversion happens in the browser. Built from a written specification by an unattended Kūkulu flight. Any count shown is read at build time by `video/tools/facts.mjs` from `docs/PROGRESS.md`, the test run and `.kukulu/state.json`, never typed |
| 10 | Close | 7:10 to 7:35 | Back to the page, with the plan's last line being typed. One line: "your documents, in a place you own". The name. No address, since the Space is private |

## Script

`video/script.json` is the single source for words and timing. It is an ordered list of scenes, each with:

- `id` and `chapter`;
- `text`, shown in captions;
- `say`, sent to the voice when a respelling is needed: "Kūkulu" is said "koo-KOO-loo", and ".docx" is said "dot doc x";
- the `shots` the scene covers.

Writing rules:

- A scene is one or two sentences, about 19 spoken words (about 9 s at 2.2 words a second). At most two scenes may reach 26 words.
- Name things in the order the picture shows them.
- The whole script is at most `narration.maxScriptChars` (7500).
- Plain words, second person, present tense.
- No superlatives, no "revolutionary", no rhetorical questions after chapter 1.
- Never use "unlock", "seamless", "supercharge", "game-changer", "effortless" or "in seconds".
- The screen never repeats the spoken sentence word for word.

## Narration (`video/tools/narrate.mjs`)

- **Request.** For each scene, `POST https://api.elevenlabs.io/v1/text-to-speech/{voice.id}/with-timestamps` with `model_id`, fixed `voice_settings`, and the neighbors' text as `previous_text` and `next_text`.
- **Output.** Write `assets/narration/<scene id>.mp3` and `<scene id>.json`, holding the duration and word timings.
- **Cache.** Cache by the SHA-256 of `say` plus the voice settings in `video/narration.lock.json`, so an unchanged scene is never synthesized twice.
- **Budget.** Add every request's character count to `.flight/narration-ledger.json`, and refuse any request that would pass `narration.maxSpendChars`.
- **The key.** Read it from the environment only. It is never printed, logged or written.

## Capture (`video/tools/capture.mjs`)

- **Browser.** Playwright, headless Chromium, `.flight/state.json`, with `capture.viewport` at 1600 x 1000 and device scale factor 2.
- **Shots.** `video/shots.json` lists every shot: the persona (through "View as"), the path, the steps that reach the state, and named targets as selectors. Each shot saves `assets/captures/<shot>.png` and `<shot>.json`, holding the page size and the bounding box of every named target.
- **Typing.** Typing in chapter 2 is captured as a run of stills, one after each word or action. They are taken in a document inside a folder named "Film", which the capture creates as Maya. Chapter 10 reuses that document.
- **Real writes.** These are made by the capture itself:
  - chapter 5's grant to Aiko;
  - chapter 6's comment and reply;
  - chapter 8's approval and transfer.

  So the capture runs once, in story order, on a freshly seeded Space, and `capture.mjs --resume` continues from the first missing shot without repeating a write.
- **PDF page.** The PDF page in chapter 7 is made with `page.pdf` and rasterized to PNG at the capture scale.
- **Close-ups.** Where the camera goes closer than 1:1, the element is captured separately at device scale factor 3.
- **Fallback.** Used only when `tools/session.mjs` exits 4 twice, or Phase 9 left no seeded live Space. `capture.mjs --static` takes the same shots from the local harness loaded with the fixtures, writes the same files, and sets `"source": "harness"` in `assets/captures/manifest.json`. The film then carries the caption "Screens from a local build" on its first interface scene.

## Look

LOOK:
- **Ground.** Desk `#EEF0F2` (flat, no texture, no gradient). Chrome and the sheet are `#FFFFFF`. Hairlines are `#E4E6EA` at 2 px at film scale.
- **Ink and colour.** Ink is `#16181D`. The single accent is `#3D4EE8`, used only for highlight outlines, the pointer, one named word per chapter line and the end name. The comment highlight is `#FFE58A`, used only where the application shows it.
- **Type.** Display is Source Serif 4 Semibold (600), at 84 px for chapter lines (7.8% of the height) and 120 px for the name, with -1% tracking. Body is Geist Regular and Medium (400/500): 40 px for on-screen labels and 32 px for captions (3% of the height, above the 2.6% floor). Both come from font files under `video/assets/fonts/` with `@font-face`.
- **Medium.** Paper on a desk. A sheet casts a shadow at 0 px x, 12 px y, 36 px blur, `#16181D` at 14% opacity. There is no grain and no vignette.
- **Drawn chapters.** Chapters 1, 9 and 10 are drawn in flat vector strokes of 3 px ink on paper. Chapter 9 sits on ground `#16181D` with sheet-white `#FFFFFF` strokes and the accent for the one data door.
- **Motif.** The motif is the sheet of paper, and it carries every chapter change: a page turns, or a page slides onto the desk.
- **Captured screens.** Each capture sits inside the 90% action-safe box, with a 16 px corner radius, on the desk, wearing the sheet shadow.

OBJECTS:
- The sheet: white, US Letter proportion 8.5 : 11, with the shadow above. Turning it shows a slightly greyer back, `#F6F7F9`.
- The desk: the flat ground `#EEF0F2`.
- The pointer: a drawn arrow, 28 px tall, ink with a 2 px white edge, that moves on curved paths.
- The caret: 2 px wide, ink, the height of the captured line.
- The data door in chapter 9: a rectangle labelled with its role, outlined in the accent, the only gap in a wall of tables.

## Motion

The reviewer checks these.

- **Camera on captures.** A captured screen is never static. Each one is under a slow camera move (scale 1.00 to 1.04 across the shot, `power2.inOut`). The camera travels to what the narrator names, using the measured boxes; a glide takes 0.9 to 1.4 s, `power2.inOut`.
- **State changes.** A change of state on the same page is a transition between two stills aligned on the page frame, with the changed region revealed by a clip-path wipe of 0.4 to 0.6 s, `power2.inOut`. Never a hard cut.
- **Cuts.** There are no hard cuts within a chapter. Between chapters the paper motif carries the change: a page turn of 0.8 s, `power2.inOut`, or a sheet sliding onto the desk over 0.9 s, `expo.out`.
- **Eases by role.** Every tween states its ease:
  - arrive: `expo.out` or `power4.out`;
  - camera and colour: `power2.inOut`;
  - exit: `power3.in`.

  Exits are 40 to 50% shorter than entrances.
- **Limits.** No tween on position or scale is shorter than 0.3 s. Nothing bounces or overshoots by more than 2%.
- **Pointer.** A drawn pointer shows where a person acts. It moves on curved paths (a quadratic arc, 0.5 to 0.9 s, `power2.inOut`) and arrives at least 0.2 s before the change it causes.
- **Typing.** Typing appears with the drawn caret, at the cadence of the captured stills.
- **Highlights.** A highlight is a 2 px accent outline drawn around the measured box (drawn in over 0.4 s, `power2.out`), with everything else dimmed to no less than 55% brightness.
- **Labels.** Labels appear when the narrator names them, timed from the word timings, and the title-entrance style varies within the film:
  - per-word blur-in;
  - grey-to-ink;
  - whole-line blur-in.

  A landed label is dead still.
- **Scale.** No captured image is shown larger than its own pixels. A closer camera needs a DSF 3 capture.
- **No frozen picture.** The picture is never unchanged for longer than `motion.maxFreezeSeconds` (2.5 s).

## Sound

- **The clock.** The narration is the clock. Text lands on the word that says it.
- **Bed.** Run `npx hyperframes auth status` (status only; never `auth login`).
  - When signed in: one calm instrumental bed from the catalog through `media-use`, looped with a 0.4 s fade-in and a 1.5 s fade-out. Duck it to about 0.3 to 0.4 under the voice with a `volume` lane (`mixing.md`), at about 0.14 under speech.
  - When not signed in: no music.
- **Interface sounds.** Quiet interface sounds come from the bundled set: a click on the pointer's actions, and soft key ticks under typing. Each sound peaks one frame after its picture, with two or three takes rotated.
- **Levels.** The final mix measures `loudness.targetLufs` -16 LUFS within `loudness.toleranceLu` 1 LU, with true peak at or below -1 dBTP.

## Structure

- **Root.** `video/index.html` holds only scene hosts and audio. Each scene has one sub-composition under `video/compositions/`, and the host id, scene root id and timeline key are all the same.
- **Timing.** `video/tools/build.mjs` writes each scene's `data-start` and `data-duration` from the narration durations.
- **Copy.** Copy on screen comes from `script.json` and the captures, never retyped. Counts in chapter 9 come from `video/tools/facts.mjs`.
- **Determinism.** No `Date.now()`, no unseeded random, no network, no timers. Everything visible is a function of timeline time.
- **Imports.** Nothing under `video/` imports from the application except `sp/lib/config.ts` (rule 25), and nothing in the application imports from `video/`.

## Captions

`video/tools/captions.mjs` writes `video/out/nebula-docs-walkthrough.vtt` from the word timings. The final file carries it as a soft subtitle track.

## Review, render, verify

- **Review.**
  1. After `npm run video:check` passes, run `npx hyperframes snapshot` at the midpoint of every scene and at every chapter change.
  2. Read every image.
  3. Write `video/REVIEW.md` as `review.md` describes.

  A scene with a mount defect is fixed before rendering.
- **Render.** `npm run video:render` writes `video/out/nebula-docs-walkthrough.mp4`. It runs only through `kukulu_verify`, with its own `timeoutMs`, never as a foreground shell call.
- **Verify.** `npm run video:verify` exits non-zero unless:
  - the file exists;
  - its duration is 360 to 480 s;
  - it is 1920 x 1080 at 60 fps, with an audio stream and a subtitle stream;
  - integrated loudness is -16 ± 1 LUFS;
  - no stretch longer than 2.5 s is frozen (frame differencing at 5 fps);
  - the narration spend is within budget.
- **Delivery.** The last task writes `video/README.md`. Its log records:
  - the file's path, duration and size;
  - the capture source;
  - the characters of narration spent;
  - `Manual check: NOT VERIFIED (human)`.

  It uploads the file as a private Storage object (`node tools/sf.mjs storage put ... --content-type video/mp4 --json`, never `--public`) and records the object id, or `Upload: NOT DONE (human)`.

## Shots (by chapter, before narration timing)

- **Chapter 1.** The sheet drops and settles (`expo.out`, 0.9 s). The question appears per word. The last word blurs into the name "Nebula Docs" in Source Serif 4 at 120 px. The sheet then becomes the editor page that opens chapter 2.
- **Chapter 2.** The editor captures, with the camera on the ruler, then the margins, then the caret. Typing stills run with the caret. The style menu is highlighted. The two-page zoom is shown as a page-frame transition, with "no line moves" proved by holding the line boxes still.
- **Chapter 3.** The outline is highlighted, with a pointer click on "page 4". A glide to the footnote at the foot of the page. The header and page number are outlined, then the word count, then the find bar with the replace count.
- **Chapter 4.** The save line ticks over (two stills, wiped). The editing line. Home with the recovered-draft notice. The history panel with the "Sent to leadership" label, then restore and its "saved current text first" line.
- **Chapter 5.** The share page: the company row, then Aiko's row with "Can comment" (a real write), then Priya's guest row, then Renee's folder-inherited row with its source outlined.
- **Chapter 6.** As Dev: the selection highlight, then the composer, then the card. As Maya: the card, the reply, the rewrite with the highlight moving, the detached comment on its paragraph, resolve, and the notification list.
- **Chapter 7.** The import button and file, then the imported document with headings, table and footnotes outlined. Page setup: the margin field change, then the repaginated pages. The PDF page beside the editor page, aligned line for line. The download.
- **Chapter 8.** The admin people table and roles, the pending guest and the approve action (a real write), the transfer dialog (a real write), and the audit note.
- **Chapter 9.** Drawn on ink ground. A diagram grows one part per named thing: sign-in, then the database, then the daily job, then the wall of tables, then the one door. "Conversion in the browser" is drawn as a sheet passing through a browser outline. Counts from `facts.mjs`.
- **Chapter 10.** The chapter 2 document with the last line typed, then the closing line, then the name, held 2.5 s on its last frame and still on the desk.

BANNED:
- a dark void with floating UI (chapter 9's ink ground holds a full diagram, never small floating pieces);
- glow, bloom, particles, lens flares;
- purple or blue gradients, glass cards;
- the cream-paper serif-and-mono-label look, "01 / 02" chapter numbers, monospace caps labels, pills;
- everything centred, everything fading in at once, every element fading and sliding up;
- text moving while read;
- corner labels, HUD readouts, frame borders as decoration;
- three cards in a row, KPI grids, a title over a dimmed screenshot;
- the logo docked in a corner;
- breathing or pulsing loops on UI, click rings, bounce on UI;
- redrawn interface screens;
- any voice other than the ElevenLabs voice;
- music made in code;
- the same transition on every seam.

QA:
- the frame at 0 s shows the sheet and the desk, never black;
- each chapter change, frame by frame, shows the paper motif;
- each scene's midpoint shows a recognizable live screen for chapters 2 to 8;
- chapter 9 has no typed count;
- the last frame shows the name;
- no frame shows a captured image above 1:1.

## Local tools (presence only, checked 2026-12-11)

| Tool | Present |
|---|---|
| `npx hyperframes --version` (run as `node ~/.claude/skills/hyperframes/scripts/plugin-cli.mjs --version`; no project-local install) | yes, 0.10.x |
| `ffmpeg` | yes |
| `ffprobe` | yes |
| Playwright with Chromium | yes (dev dependency) |
| `ELEVENLABS_API_KEY` in the environment | not present in this run's environment |
| `.flight/state.json` (signed-in session) | yes |
| Sextant's film tools under `docs/platform/sextant-video/` | yes: `lib/film.mjs`, `tools/{bed,build,captions,capture,facts,lint,narrate,render,verify}.mjs`, as a starting point |
