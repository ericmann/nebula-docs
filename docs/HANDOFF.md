# Handoff: build/2026-12-10

This is the initial build of Nebula Docs, a paged word processor that runs as one SpacePress app on a private Spacefast Space, together with the tools for its walkthrough film. The product is in place: library, paged editor, versions, sharing, comments, Word in and out, print, admin, demo data, seeding and smoke checks. The film is not rendered (see Blocked).

- **Branch:** `build/2026-12-10`, against `main`.
- **Tasks:** 207 in all: 188 done, 3 blocked, 16 skipped behind the blocked ones.
- **Final verify:** green. Every `docs/kukulu.json` constraint passes, as do typecheck, lint, vitest (616 tests) and `sf check`. The editor suite (`npm run test:editor`) passed with 326 tests at its last run (P10-04).
- **Live Space:** last app publish v27. Every phase walk is green (phase1 to phase8), `npm run space:smoke` gives 15/15, and the persona walk shows no contradictions (`docs/persona-walk.md`). The Space stays private.

## Blocked

- **P4-18: Page-fidelity test.**
  - The fixtures plain-50, footnotes, images and a4-750 print page-for-page with the editor at every zoom. The fixes the test found were kept: the pageReport midpoint, the print spacer gap, and the footnote container hidden in print.
  - **tables** fails. At the second table row break that crosses a page, Chromium's print fragmentation pushes the rest of the table one page further, so the PDF gains a page holding only the repeated header row. Five CSS approaches gave the same result.
  - The suspected cause is table fragmentation interacting with the full-width paging breaker floats.
  - Suggested fix: a print-only layout of page-sized blocks with `break-after: page`, or row pushing that does not depend on fragmentainers.
  - Skipped behind it: P4-20, the paging tuning. `paging.*` was still measured live in P4-22 and kept.
- **P10-06: Capture.**
  - The preconditions held: `.flight/seed.json` existed and the smoke check passed. The host's auto-mode permission classifier then refused `npm run video:capture`, because the capture makes real writes to the live Space, which SPEC 6.9 requires. Those writes are the Film folder and draft, a heading replace in the plan, Aiko's grant, Dev's comment and Maya's reply/rewrite/resolve, a `.docx` import, approving Wren and one transfer.
  - The refusal was not worked around, and the `--static` fallback (allowed only when the session fails) was not used.
  - The tool was smoke-tested live on one read-only shot.
- **P10-08: Narrate.** `ELEVENLABS_API_KEY` was not in the environment. Per the owner decision, no other voice and no silence are used. The dry run needs 5,326 of the 24,000-character budget.
- **Skipped behind P10-06/P10-08:**
  - the ten chapter scenes (P10-11 to P10-20);
  - sound (P10-21);
  - captions (P10-22);
  - review (P10-24);
  - render and verify (P10-25);
  - the narration spend record (P10-26).

  `video:render` and `video:verify` are still stubs that exit 1.

To finish the film:
1. Run `npm run video:capture`, continuing with `-- --resume` if it is interrupted, on the seeded Space, then commit `video/capture.lock.json`.
2. Export the key and run `npm run video:narrate`, then `npm run video:build`.
3. Re-run the flight so the skipped tasks build the scenes, captions, sound, review and render.

## Interpretations worth knowing

The full list is in each commit's body and in `docs/PROGRESS.md`. These are the ones that shape the codebase.

**Platform constraints**
- **JSX location.** JSX compiles only under `sp/components/` (sf check F1003). Every `sp/ui/*.tsx` the plan names lives in `sp/components/`.
- **Transport.** The transport is the abilities endpoint. Every `doc.*` operation is a query or mutation in `sp/actions/*.ts` (for example `docSave`, `docSnapshot`, `docImportBody`, `threadList`). There is no `sp/app/api/doc/`.
- **Saving.** The save protocol is `single`: one call, atomic. S2 found no body limit up to 16 MB.
- **Images.** The image recipe is storage. The browser uploads to the private bucket, a mutation attaches the file, and `/api/img/<id>/` redirects to a signed URL.
- **Schema names.** `comments.deletedAt` is `removedAt`, because the platform reserves `deletedAt`.
- **Pages and redirects.** A page may export only its route names, so loaders live in sibling `load.ts` files. A post cannot redirect. Pages cannot read a query string, so paging uses path segments (`/home/page/[n]/`, `/notifications/page/[n]/`).
- **Setup route.** `/setup/` redirects to `/` once an organization exists (P9-06).

**Editor**
- **Libraries.** Tiptap 3 open-source packages only. Pagination is our own line-level engine (`client/editor/pagination.ts`). Print uses period slicing of the same layout.
- **Converter.** pandoc-wasm 1.1.0 (pandoc 3.10) runs in a classic Web Worker. Footnote references beat superscript in our own parser rules.
- **Narrow mode.** Narrow mode is `screen and (max-width: 899px)`, so printing never switches it on.

**Demo data**
- **Contents.** The loader builds ten documents (the plan is nine pages), folders, grants, threads (4 open, 1 detached, 11 resolved on the plan), versions, opens, stars and notifications.
- **P9-07 fix.** The loader never mapped document keys to ids, so no threads loaded. This was found by the persona walk and fixed in P9-07.

**Film**
- **Script.** `video/script.json` is a top-level array of 53 scenes, about 1,000 words and about 427 s.
- **Fallback field.** An optional `fallback` field carries number-free wording for chapter 9 when a fact cannot be read.
- **Shot list.** `video/shots.json` lists 52 shots written in a step vocabulary that the lint reads from `capture.mjs`.

## ASSUMPTION keys

All keys are in `sp/lib/config.ts` unless noted; their measurements are in `docs/tuning.md`.
- **Kept as defaults:** `body.maxBytes` 2000000, `image.maxBytes` 5000000 (storage recipe), `lock.heartbeatMs` 30000, `lock.ttlMs` 120000, `snapshot.minIntervalMs` 600000, `snapshot.keepAuto` 200.
- **Kept, with a change to the interface:** `limits.commentMax` 4000 stays, but the comment card body now scrolls past 240 px. `limits.quoteMax` 500 stays.
- **Measured live and kept:** `paging.debounceMs` 60 and `paging.budgetMs` 150 (median 95 ms on 50 pages).
- **Film keys (`video/film.config.json`):** `voice.id` is unchanged. `narration.maxSpendChars` 24000 is untuned, because the P10-26 tuning was skipped.
- **Routing:** the routing in `docs/kukulu.json` is unchanged.
- **Open question:** the platform's total storage quota is undocumented.

## Manual checks

Each phase has its list in `docs/manual-checks.md` (`## Phase 0` to `## Phase 10`); every item is `NOT VERIFIED (human)`. The headlines are:

| Phase | What a person must check |
|---|---|
| 0 | The spikes. |
| 1 | Setup, join and admin by eye. |
| 2 | The library. |
| 3 | Editing feel. |
| 4 | Paging and the printed page, including the known long-table print defect. |
| 5 | Versions. |
| 6 | Sharing and comments. |
| 7 | Word fidelity in real Word. |
| 8 | Keyboard, screen reader, narrow layout and demo content. |
| 9 | The seeded Space as each persona, and the daily cron, which was not run because there is no `CRON_KEY` in `.flight/env`. |
| 10 | The capture, narration and render steps above; then watch and listen; then decide about the spike tables and opening the Space. |

## Codebase notes

**Server compiler**
- `let x: {...}` assigned inside branches reads as possibly null (F4001). Restructure so each branch returns.
- `string.charCodeAt` is refused, so ASCII checks compare against `"~"`.
- Avoid `Promise.all`, async callbacks, spread arguments and untyped empty arrays on the server; constraints enforce these.

**Rules enforced by constraints**
- Role, status and access literals appear only in `sp/lib/policy.ts` (rule 7).
- Every tunable value lives in `sp/lib/config.ts`.

**Client and editor**
- `client/editor/` never imports `client/ui/`; `client/main.ts` composes them.
- The focus command lands on the next animation frame. Tests use `view.focus()` or poll for focus.
- Live tools find the editor through `#nebula-root[data-nebula-loaded="1"]` and `#nebula-root .ProseMirror`. The save state is `[data-nebula-save-state]` ("Saved · version N").
- The abilities base is `/wp-json/wp-abilities/v1/abilities/nebula-docs/<kebab-name>/run`.

**Walks and tools**
- Walks run with `node tools/walk.mjs <name>` and use `tools/lib/browser.mjs` (`viewAs`, `returnToSelf`, `clickAndSettle`) and `tools/lib/sandbox.mjs` ("Flight sandbox").
- The comment margin needs a desk at least about 1800 px wide.
- A Python `replace` used for edits can silently match nothing. Assert that it matched (the cause of the P9-07 bug).

**Film (`video/`)**
- Run the HyperFrames CLI only through `video/tools/hf.mjs`, which pins 0.10.34 through the skill launcher and refuses forbidden commands.
- `video/lib/*.js` is loaded once by `index.html` as `window.NDPaper`, `NDCamera`, `NDPointer`, `NDCaret` and `NDHighlight`.
- Compositions cannot fetch, so chapter generators must inline values from `timeline.json` and `film.config.json`.
- Every tween that starts after time 0 needs `immediateRender: false`, or its start state shows at frame 0.
- Move and scale durations use `NDPaper.dur()`, which floors them at 0.3 s. Eases must be named strings, and back, elastic and bounce are refused.
- An import-like string literal under `video/` trips the `video-imports-only-config` constraint. Build such strings by joining.
- `npm run video:build` runs the editor suite through `facts.mjs` (about 4.5 minutes). Use `node video/tools/facts.mjs --no-tests` to reuse the last counts.
