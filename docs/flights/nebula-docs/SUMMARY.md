# Summary: build/2026-12-10

**Merge:** `build/2026-12-10`, `main` (ac65c03) → `90cc9cf`, 477 commits, 3 reviews, final verdict **APPROVED** (review 3).

214 of 214 tasks are done, with none blocked or skipped. Final verify is green: 40 constraints, typecheck, lint, vitest 621, `sf check`, and editor suite 339. The live Space is v28: smoke 15/15, all walks pass, and it stays private. The film is rendered locally but not uploaded.

## What was built

Nebula Docs is a paged word processor that runs as one SpacePress app on a private Spacefast Space. The flight also built the tools for its narrated walkthrough film.

- **Phase 0, foundations, spikes and the gate (P0-01 to P0-17).** Preflight of the operator's provisioning, config/types/errors, clocks, the client build, the editor harness and the static rule tests. Eight bounded spikes (S1 to S8: transport, large text, image bytes, static files and fonts, converter, print, compiler memory, paged editing), each written up in `docs/spikes/`, plus a digest and a gate. `body.maxBytes` and `image.maxBytes` were tuned from S2 and S3.
- **Phase 1, identity, organization, shell (P1-01 to P1-18).** The full deny-all schema, the policy (`can`, `capsFor`, effective role), validation, and data for the audit log, organization, accounts and members, admin people functions and acting-as. Also the single identity door (`actor.ts`), action guards, layout and tokens, and the landing, setup, join, waiting, home and admin pages. Demo members, "Load demo data" and "View as", the session tool, and the phase walk and live publish.
- **Phase 2, library (P2-01 to P2-14).** Folders, ordering and trash in the core. The data layer for documents (create, rename, move, trash, restore, delete forever, stars, opens) and the library lists. The home, folder, shared, starred and trash pages with rail counts, and a client-side title filter.
- **Phase 3, editor and saving (P3-01 to P3-33).** The client toolchain and license check, page setup and the server seam. A Tiptap 3 schema (text, marks, lists, tables, images, footnotes), chunks, locks and versions. The bodies save, locks and images data, the editor endpoints and the `/d/[id]/` mount. The editor core, toolbar, font and size controls, the save state machine, the IndexedDB draft buffer, the editing lock, conflict and failure flows, the outline and status bar, find and replace, images, and the wired real transport. This phase ran as two streams (server and client).
- **Phase 4, pages (P4-01 to P4-23).** An in-house line-level pagination engine: hard breaks, splitting with widow and orphan control, tables, images, footnotes, measuring and the pagination plugin. Also header, footer and page numbers, repeated table headers, the ruler, zoom, the page setup panel and route, print, page numbers in the outline, the fidelity fixtures, the page-fidelity test, thumbnails on home, and paging tuning.
- **Phase 5, history (P5-01 to P5-09).** The snapshot seam, the snapshot list and read, pruning on save, name, restore and copy-to-new, history actions, a read-only preview mount, and the version list and preview pages.
- **Phase 6, sharing, comments, notifications (P6-01 to P6-25).** Notifications, grants and general access, ownership transfer, threads (create, reply, edit, delete, resolve, reopen, anchors refreshed on save), and the maintenance tick with its cron route. Admin counts and document recovery, and the share, folder sharing and notification pages. On the client: anchors, the margin card layout, highlights, thread actions, the detached and resolved lists, and the narrow layout. This phase ran as two streams.
- **Phase 7, import and export (P7-01 to P7-12).** A pandoc-wasm converter in a Web Worker, Word export through a reference document, Word import, the import and export controls, and round-trip fixtures and tests.
- **Phase 8, hardening (P8-01 to P8-20).** Keyboard shortcuts and their dialog, accessibility for the server pages and the editor, empty states, the 404 and error pages, and the read-and-comment layout below 900 px. Ten demo documents built from Markdown sources by a generator and loader (threads, versions, stars and notifications included). Tuning of the lock, snapshot and comment limits, and the repository README.
- **Phase 9, the live Space (P9-01 to P9-09).** The seed, smoke-check and persona-walk tools; publish, seed, smoke and the persona walk, which found and fixed a loader bug in P9-07. The daily cron run was owed but could not be done (no `CRON_KEY`).
- **Phase 10, the walkthrough film (P10-01 to P10-27).** HyperFrames scaffolding, the script (53 scenes), the facts and build tools, the shot list and live capture (52 shots), ElevenLabs narration, shared visual pieces, ten chapters, sound and mix, captions, the film README, review before render, render and verify, the narration spend record, and delivery. Output: `video/out/nebula-docs-walkthrough.mp4`, 416.73 s, 1920x1080 at 60 fps, -16.1 LUFS. The file is not committed and not uploaded.
- **Review fixes (R1-01 to R1-06, R2-01).**
  - Rule 7 helper `grantCanEdit` (R1-01).
  - The `sp/components/` layering fixed, with the constraints retargeted (R1-02).
  - Paging and link tests that kill the surviving mutants (R1-03, R1-04).
  - The print layout rebuilt as paper-sized per-page blocks, which unblocked P4-18 (R1-05).
  - Republish to v28 and rerun the walks (R1-06).
  - The film delivery record corrected (R2-01).

## Decisions that shaped it

From PLAN.md:
- **P0-01:** missing operator provisioning halts the run, and no task stands in for the operator. This happened once; the operator provisioned and the run resumed.
- **P0-06 to P0-13:** spike notes go to `docs/spikes/<n>-<slug>.md` (SPEC's path). **P0-15:** the gate depends only on the digest, so a blocked spike can never auto-skip it.
- **P2-06 (open question 9):** `/home/` lists documents the actor owns or has opened. Every other readable document is under `/shared/`.
- **P1-01 (open question 10):** a table `opens` (memberId, documentId, openedAt, unique pair), declared with every other table.
- **P8-01 and P8-02 (open question 11):** the shortcut map follows Google Docs conventions, with Tiptap defaults where Google has no binding.
- **P10-05 (open question 12):** one still per typed word and one per non-typing action.
- **Streams:** two streams, `server` and `client`, in Phases 3 and 6 only. SPEC's core, data and pages collapse into `server` because they form a dependency chain.
- **P0-05:** rules no single-line pattern can check (rules 1 flatness, 6, 13, 15, 26 tracking, 28) are Vitest tests under `tests/rules/`.
- **P3-02:** `sp/lib/pagesetup.ts` lands in Phase 3, so the sheet takes its geometry from `pageBox` from the start.
- **Demo data is staged:** members and "View as" in Phase 1 (P1-13, P1-14), documents in Phase 8 (P8-08 to P8-13). The loader is idempotent and creates only what is absent.
- **P8-10:** demo bodies are a generated module `sp/data/demoContent.ts` written by `tools/gen-demo.mjs`, with no upload path.
- **P3-22:** font and size are document-level attributes `bodyFont` and `bodySizePt` on the `doc` node, not marks.
- **P3-01:** one bundle with several mounts. `client/main.ts` reads `data-nebula-mount` (`editor`, `preview`, `library`).
- **P1-03:** `Subject` for `can` is one flat record `{ doc, authorId, folderOwnerId, folderGrants, targetIsDemo }`, so `can` stays plain `if` statements.
- **P1-02 and P1-03:** `member.read_list` returns active admins and members, never guests. `doc.delete` is owner-only in policy, and the data layer also requires the document to be trashed.
- **Additions beyond SPEC:**
  - files: `sp/data/shell.ts`, `maintenance.ts`, `demoContent.ts`, and `client/lib/` modules such as `links`, `blockId`, `saveState`, `zoom` and `shortcuts`;
  - the operation `doc.importBody`;
  - the `order` parameter on `pageOf` (P4-02);
  - config keys `fonts.sizesPt`, `admin.countDays`, `docDefaults.*` and `orgDefaults.generalAccess`;
  - columns `snapshots.wordCount`, `notifications.dedupeKey` and `notifications.folderId`.
- **P3-11:** a new document starts at `rev` 1, and a body key is `d<documentId>r<rev>`. This is deterministic, and a retried save reuses its key.
- **P6-09:** admin save and conflict counts come from one audit row per save (`doc.save`) and per refused stale save (`doc.conflict`).
- **Not built:** "2 reading" presence. Only the editing lock line shows presence.
- **Tuning placement:** P0-16, P4-20, P8-14 to P8-16 and P10-26. `voice.id` and the implementer routing are never changed by a task.
- **P1-16:** the Phase 1 walk completes `/setup/` through `tools/lib/setup.mjs`, which the seed tool reuses.
- **P10-23 and P10-27:** the film README is written before review and render, so delivery touches nothing under `video/`.
- **`docs/kukulu.json`:** base `main`, flight `nebula-docs`, implementer `claude-opus-5-5`.

From HANDOFF.md (interpretations):
- **Platform:**
  - JSX compiles only under `sp/components/` (F1003), so every planned `sp/ui/*.tsx` lives there (P1-10).
  - The transport is the abilities endpoint. Every `doc.*` operation is a query or mutation in `sp/actions/*.ts`, and there is no `sp/app/api/doc/` (P3-14).
  - The save protocol is `single` (atomic, one call); S2 found no body limit up to 16 MB (P0-07, P3-11).
  - Images use storage: browser upload to a private bucket, then a signed-URL redirect from `/api/img/<id>/` (P0-08, P3-13).
  - `comments.deletedAt` is renamed `removedAt` because the platform reserves the name (P1-01).
  - Loaders live in sibling `load.ts` files; a post cannot redirect; paging uses path segments `/page/[n]/` because pages cannot read a query string (P2-08).
  - `/setup/` redirects to `/` once an organization exists (P9-06).
- **Editor:**
  - Only open-source Tiptap 3. Pagination is the in-house `client/editor/pagination.ts`, and print slices the same layout (P4-08, P4-15).
  - pandoc-wasm 1.1.0 runs in a classic Web Worker. Footnote references win over superscript in the parser rules (P7-02).
  - Narrow mode is `screen and (max-width: 899px)`, so printing never triggers it (P8-07).
- **Print and layering:**
  - **R1-05:** print clones the laid-out sheet into each paper-sized page block and relies on `overflow: hidden` clipping, rather than a clipped, translated view.
  - **R1-02:** pages pass bound forms to fragments as elements, built in `sp/app/forms.tsx`, because `sf check` refuses a function as a prop (F4001). `sp/components/adminPage.tsx` passes forms through.
- **P4-18:** the fidelity test leaves out overlay text (header, footer, page numbers, drawn notes, repeated `th`), `ol.footnotes` and bare numbers. It compares eight words per page.
- **P4-20:** paging is measured on the harness from keydown to the `data-page-count` write.
- **Demo data:** ten documents, with the plan nine pages. Threads: 4 open, 1 detached, 11 resolved on the plan (P8-11, P8-12). P9-07 fixed the document-key-to-id mapping, without which no threads loaded.
- **Film:**
  - **P10-03:** `video/script.json` is a top-level array of 53 scenes, with an optional `fallback` field for number-free chapter 9 wording.
  - **P10-05:** 52 shots in a step vocabulary that the lint reads from `capture.mjs`.
  - **P10-11:** `build.mjs` mounts the compositions and writes `video/lib/film-data.js` (`window.NDFilm`), because compositions may not fetch. The ch1 question is set at 68 px, not 84.
  - **P10-12:** shared `NDShot` and `nd-` classes. Every image change is a wipe, so there is no hard cut within a chapter.
  - **P10-12 to P10-18:** the pointer goes to points derived from measured boxes for controls that were not measured; no box was measured by hand. Targets measured off the viewport are ringed from another shot, or not ringed at all.
  - **P10-19:** chapter 9 counts are cut from the filled text, with the fallback sentence when no facts can be read.
  - **P10-20:** the close's line lands ahead of the voice, so the last 2.5 s can hold.
  - **P10-21:** there is no music bed (HyperFrames is not signed in). 75 bundled interface sounds are cued by phrase, with master gain +5.4 dB.
  - **P10-22:** caption word timings map proportionally, about 42 characters a line, up to 45.
  - **P10-25:** the freeze-check thresholds were calibrated on a 5 fps draft render.
- **R2-01:** a manual check was added for the operator to decide where the film is delivered.

## Assumptions still in play

| Key | Final value | Status |
|---|---|---|
| `body.maxBytes` | 2000000 | Tuned (S2: intact up to 16 MB). Kept. |
| `image.maxBytes` | 5000000 | Tuned (S3: storage recipe, not rows). Kept. |
| `lock.heartbeatMs` / `lock.ttlMs` | 30000 / 120000 | Tuned on the harness (P8-14). Kept. |
| `snapshot.minIntervalMs` / `snapshot.keepAuto` | 600000 / 200 | Tuned by simulation (P8-15). Kept. The platform's total storage quota is undocumented, so the worst case (400 MB per document) is unverified. |
| `limits.commentMax` / `limits.quoteMax` | 4000 / 500 | Tuned (P8-16). Kept; the comment card now scrolls past 240 px. |
| `paging.debounceMs` / `paging.budgetMs` | 60 / 150 | Tuned live (P4-22: median 95 ms) and on the harness (P4-20: p95 about 107 ms). Kept. |
| `narration.maxSpendChars` (`video/film.config.json`) | 24000 | Measured, not changed (5406 spent). P10-26 recommends about 13500 for the next film. Still the operator's guess. |
| `voice.id` | `Xb7hH8MSUJpSbSDYk0k2` | Operator setting, untouched. Still a guess. |
| Implementer routing (`claude-opus-5-5`) | unchanged | Operator setting, untouched. Still a guess. |

## Spec issues

Edits the human should make to SPEC.md.

From PLAN.md:
- SPEC 5 and 7 say the starter is provisioned before the flight, but it was absent at plan time. P0-01 halts until it is there.
- SPEC 6.1 `pageOf(breaks, blockId, line)` needs a fourth parameter, `order` (P4-02; raised again in review rounds 1 to 3).
- SPEC 8 Phase 3 and the mock want font and size controls, but SPEC 6.4 lists no such mark. They were built as document attributes plus `fonts.sizesPt` (P3-22).
- The SPEC 6.8 smoke check expects the session to load `/d/<plan>/share/`, but the home account is only an editor. The check uses "View as" Maya (P9-02).
- Rule 9 conflicts with `sp/schema.ts`'s required `.max(191)`. The schema writes 191 literally.
- Rule 9 covers `tests/`, while SPEC 6.1 states `pageBox` results "at 96". The tests read `config.page.dpi`.
- Rule 19 conflicts with the SVG namespace string. `www.w3.org` namespace identifiers are allowed.
- Rule 7's literal `"none"` is also a `footerKind`. The constraint is scoped to `sp/`.
- SPEC 6.6 has no notification kind for removing a grant or changing general access, and folder grants have no document to open. `notifications.folderId` was added.
- SPEC 6.2 needs `org.find()` to take no actor, for the landing page.
- The mock shows "2 reading", a "Trade, 6 x 9 in" paper, "0 failed" saves and deleting a named version. None is built.
- The data model lacks `snapshots.wordCount` and `notifications.dedupeKey`. Both were added.
- SPEC 6.7's "three threads" conflicts with the mock's four open threads. Built as four open and eleven resolved.
- SPEC 6.9 has the last task write `video/README.md`, against SPEC 8's order. SPEC 8's order was followed.
- SPEC 7 makes `video:render` an `extraVerify`, so any review fix under `video/` re-renders for up to four hours. No resolution was proposed.
- SPEC 9 item 5: headless Firefox cannot write a PDF, so that check is not measurable.
- SPEC 7: `build:client` is needed from Phase 2, not Phase 3.
- SPEC does not name the flight account's display name at setup. It takes the prefilled name, or "Home Account".

From the review rounds:
- **Round 1:** SPEC 4's module table and CLAUDE.md should name `sp/components/` instead of `sp/ui/`, and say that a fragment receives bound forms as elements from its page.
- **Round 2:** a delivery task should depend on the render task (P10-25), so a reopened blocker cannot leave its record stale.
- **Round 3:** the Storage upload limit (5 MiB) makes SPEC 6.9 "Delivery" impossible on this platform. SPEC should name a delivery target that fits (an owner-chosen host, or a chunked or external upload), or say that `Upload: NOT DONE (human)` is the expected outcome.

Known-gap candidates: none. The final REVIEW.md has no such section.

## Manual checks owed

Every item is NOT VERIFIED (human). Details are in `docs/manual-checks.md`.

- **Phase 0:** the spikes. Read the digest `docs/spikes/README.md`.
- **Phase 1:** setup, join and admin by eye.
- **Phase 2:** the library. Compare `/home/` with `Main.dc.html`, and check that a folder at depth nine is refused.
- **Phase 3:** editing feel. A 3,000-word document with a table, an image and two footnotes survives a reload. A second editor sees the read-only line.
- **Phase 4:** paging and the printed page. Print a document with a long table from Chrome and compare it with the editor by eye (R1-05).
- **Phase 5:** versions. "Before restore" sits above a restored version.
- **Phase 6:** sharing and comments. A highlight follows a rewrite, a thread detaches, and a guest never sees a company-wide document.
- **Phase 7:** Word fidelity in real Word and LibreOffice.
- **Phase 8:** keyboard only, a screen reader, the 390 px layout, and the demo content.
- **Phase 9:**
  - Walk the seeded Space as each persona.
  - Run the daily cron, which was never run because `.flight/env` has no `CRON_KEY`.
  - Drop the spike tables.
  - Decide whether to open the Space.
- **Round 1:** click through the library, folder, trash, admin, share and history forms on the live Space (R1-02 moved them).
- **Phase 10:**
  - Watch and listen to `video/out/nebula-docs-walkthrough.mp4` end to end, including the narration and the mix.
  - Check its claims against the build.
  - Check that the c9-facts voice (387 to 395 s) says the counts the screen shows.
  - Decide where the film is delivered, since Storage refuses uploads over 5 MiB.

## Review history

- **Round 1: CHANGES REQUESTED.**
  - 7 findings: rule 7 laundering, the `sp/components/` layering, paging mutants, the `links.ts` mutant, print layout drift, blocked tasks, and the republish.
  - 6 fix tasks (review 4, mutation 2, blocked 0) and 1 unblocked (P4-18). No recurrence.
- **Round 2: CHANGES REQUESTED.**
  - 1 finding: the stale film delivery record from P10-27.
  - 1 fix task (review 1, mutation 0, blocked 0). No task ID recurred from round 1.
- **Round 3: APPROVED**, with 0 findings and 0 fix tasks. No recurrence.
  - This is a notes-only approval. Its `## Notes` flag:
    - the film's chapter 9 says "213 of 213" tasks, while the flight ended at 214 of 214;
    - `video/REVIEW.md` is stale (its P0 and doubled-heading P1 are fixed; the c7-roundtrip P1 is still open);
    - the advisory items carried from round 2: the equivalent lint mutant, the unused `--nebula-print-gap`, and the `enterPrintLayout` clone cost;
    - the PR has no CI checks.

No round was non-converging.

## Pipeline friction

The 5 entries in `.kukulu/feedback.jsonl`, in the order logged:
1. **plan, ambiguous-docs:** operations.md calls a constraint's `paths` and `exclude` entries "path prefixes", but the scanner matches a directory or an exact file (pathUnder). An exclude such as `sp/data/demoContent` does not cover `sp/data/demoContent.ts`. The planner had to read `mcp/server.mjs` to find this out, and the dry run cannot reveal it while the file does not exist yet.
2. **controller, halt:** run halted at P0-01 preflight. The operator's provisioning (SPEC 5) was missing: package.json, tsconfig.json, an ESLint config, spacefast.config.ts, spacepress.config.ts, tools/sf.mjs, tools/session.mjs, tools/compiler-mem.mjs, tools/lib/browser.mjs, tools/walk.mjs, docs/platform/sextant-digest.md, docs/platform/sextant-compiler-memory.md, .spacefast/space.json and .flight/env. The repository held only CLAUDE.md, docs/ and .gitignore.
3. **controller, resume:** run resumed once the starter files, platform notes and linked Space were provisioned.
4. **implement, tool-refusal:** the host's auto-mode permission classifier refused P10-06's planned live capture (real writes to the live Space, as SPEC 6.9 requires). The plan assumes an unattended flight may make these writes, but the host does not grant that, so the film chain blocked.
5. **implement, stall:** R1-06 live walks take several minutes each. The harness moves foreground Bash to the background after 180 s and forbids sleep, so waiting for a walk needs repeated polling turns. A pipeline tool that runs a walk and blocks until it finishes would save the churn.

## Suggested CLAUDE.md additions

**Server compiler (SpacePress):**
- `let x: {...}` assigned inside branches reads as possibly null (F4001). Restructure so each branch returns.
- `string.charCodeAt` is refused, so ASCII checks compare against `"~"`.
- Avoid `Promise.all`, async callbacks, spread arguments and untyped empty arrays on the server; constraints enforce these.
- SpacePress compiles server JSX to PHP. A value that holds functions can be called, but not passed as a prop or stored (F4001). To hand a fragment a bound form, pass an element.

**Rules enforced by constraints:**
- Role, status and access literals appear only in `sp/lib/policy.ts` (rule 7).
- Every tunable value lives in `sp/lib/config.ts`.

**Client and editor:**
- `client/editor/` never imports `client/ui/`; `client/main.ts` composes them.
- The focus command lands on the next animation frame. Tests use `view.focus()` or poll for focus.
- Live tools find the editor through `#nebula-root[data-nebula-loaded="1"]` and `#nebula-root .ProseMirror`. The save state is `[data-nebula-save-state]`.
- The abilities base is `/wp-json/wp-abilities/v1/abilities/nebula-docs/<kebab-name>/run`.
- During printing, `.nebula-sheet` also matches the clones. Take the first match for the live sheet.
- The overlay's `textContent` runs separate pieces together. Walk its text nodes to collect words.
- Playwright `page.pdf()` prints whatever is laid out for print media. Clones inside `overflow: hidden` blocks add no text from outside their window.

**Walks and tools:**
- Walks run with `node tools/walk.mjs <name>`, using `tools/lib/browser.mjs` (`viewAs`, `returnToSelf`, `clickAndSettle`) and `tools/lib/sandbox.mjs`.
- The comment margin needs a desk at least about 1800 px wide.
- A Python `replace` used for edits can silently match nothing. Assert that it matched (the cause of the P9-07 bug).

**Film (`video/`):**
- Run the HyperFrames CLI only through `video/tools/hf.mjs` (pinned to 0.10.34; it refuses forbidden commands).
- `video/lib/*.js` is loaded once by `index.html` as `window.NDPaper`, `NDCamera`, `NDPointer`, `NDCaret` and `NDHighlight`.
- Compositions cannot fetch, so generators inline values from `timeline.json` and `film.config.json`.
- **Tweens and frame 0:**
  - A tween that starts after time 0 needs `immediateRender: false`.
  - `tl.set(el, {opacity: 0}, 0)` does not render at frame 0, so hide elements that start hidden with `el.style`.
- Move and scale durations use `NDPaper.dur()` (with a floor of 0.3 s). Eases must be named strings, and back, elastic and bounce are refused.
- An import-like string literal under `video/` trips `video-imports-only-config`. Build such strings by joining.
- `npm run video:build` runs the editor suite through `facts.mjs` (about 4.5 minutes). `node video/tools/facts.mjs --no-tests` reuses the last counts.
- HyperFrames inlines `<img src>` as data URIs. Find stills by `data-file`, not by `src`.
- A scene whose script throws freezes and never registers its timeline. `hf.mjs check --json` lists the error under `runtime.findings`.
- **Lint warnings:**
  - Two `<img>` with the same src in one scene trigger `duplicate_media_discovery_risk`; use `NDShot.grow()` on one still instead.
  - Overlapping `<audio>` on one track triggers `duplicate_audio_track`.
- **Capture coordinates:** targets are viewport pixels, and a 1093 px page leaves its status bar below the fold at scroll 0. The outline sidebar does not scroll. Close-up PNGs are at DSF 2.
- `NDShot.glide()` starts 0.9 to 1.4 s before its cue. End a ring before the next glide starts.
- `hf check` sometimes fails with "Browser process did not exit after forced shutdown". A rerun passes.
- Render times: a 60 fps delivery render takes about 13 minutes, and a 5 fps draft about 2 minutes.

## Advisory mutation survivors

- `video/tools/lint.mjs:151`: the `back|elastic` mutant is equivalent.

## Breaking call

Breaking: no. This is the initial build of a new app on a base that held only docs, so no public interface, config default or user-relied behavior existed before it. The repository has no CHANGELOG.md.
