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

## Round 1

Review-fix round 1 (`docs/REVIEW.md`): eight open tasks, the six R1 fixes plus P4-18 and P4-20, which the review reopened. All eight are done; nothing is blocked or skipped in this round.

- **Branch:** `build/2026-12-10`, against `main` (merge base `ac65c03`).
- **Tasks now:** 213 in all: 196 done, 2 blocked (P10-06, P10-08, unchanged), 15 skipped behind them.
- **Verify:** green. Constraints all pass; vitest has 621 tests; `npm run test:editor` has 339 tests (+13: fidelity 10, print 2, paging budget 1); `sf check` passes; compiler-mem is 271 MB.
- **Live Space:** v28 (R1-06; one publish of three allowed). `npm run space:smoke` gives 15/15. The walks on v28 all pass: phase1 7, phase2 10, phase4 7 (the live PDF page count equals the editor's), phase5 8, phase6 14, and personas 7 with no contradiction. There was no re-seed and no schema change.

### What changed

- **R1-05 / P4-18: print and the fidelity test.** `client/platform/print.ts` no longer takes the gaps out of one flow and lets Chromium cut pages. In the print layout, each computed page is now its own block: exactly the paper size from `pageBox`, `box-sizing: border-box`, `overflow: hidden`, `break-after: page` (the last one `auto`). Each block holds a deep clone of the one-column laid-out sheet, shifted up by `k * (page height + gap)`, so the page prints exactly as drawn. The live sheet is hidden on paper. Each clone drops the blocks that start below its window, its ids and `contenteditable`. All five fidelity fixtures, tables included, now print page for page, with the same first and last eight words per page and the same results at zoom 50 and 200 (`tests/editor/fidelity.spec.ts`). The known long-table print defect from Phase 4 is fixed.
  - R1-05's code was committed first, in `20303f0`, during P4-18, because P4-18's unblock reason required it. `7b502af` is an empty commit that records R1-05 against its own id.
- **P4-20: paging budget.** On the harness, plain-50 over 50 keystrokes gave a median of 91 to 94 ms and a 95th percentile of 105 to 107 ms against `paging.budgetMs` 150. `paging.debounceMs` 60 is part of that time. Neither value changed. `tests/editor/paging-budget.spec.ts` guards the median.
- **R1-01: rule 7.** `grantCanEdit(role)` in `sp/lib/policy.ts` replaces the typed `"editor"` constant in `sp/data/threads.ts`. `policy-literals-in-policy` now also catches `const x: GrantRole|Access|OrgRole|MemberStatus|DocRole = "<literal>"`.
- **R1-02: layering.** `sp/components/` now imports `sp/lib/` only. Every bound form moved unchanged into the new file `sp/app/forms.tsx`. `ui-imports-core-only` now scans `sp/components/`, and `data-layer-imports` and `actions-never-import-app` forbid `components/`.
- **R1-03, R1-04: tests.** These add the paging cases and the `safeHref` control-character case that kill the reviewer's surviving mutants. Each mutant was checked by hand. No production code changed.

### Interpretations (round 1)

- **P4-18: exclusions.** On both sides of the comparison, the test drops the words drawn in `.nebula-page-overlay` (header, footer, page numbers, drawn notes, repeated table header rows), in `ol.footnotes` and in table `th`, plus bare numbers. Footnote markers are CSS counters. pageReport gives exactly eight words, so the test compares the editor's eight, less any excluded ones, with the PDF's filtered words in the same positions. Only a page that starts or ends on a table's own header row compares fewer than eight.
- **R1-02: elements, not render functions.** `sf check` refuses a function passed as a prop (F4001: "holds functions, so it exists only while the config is built and can't be used as a value in PHP"). So pages call builders in `sp/app/forms.tsx` and pass the elements down: one element per form, or one per row in row order, which the fragment indexes with `map((r, i))`. Putting the builders in one shared file means the per-row forms are written once rather than once per page. `sp/components/adminPage.tsx`, which is not on the task's list, passes the people and settings forms through.
- **R1-05: clone, not clip.** The spec offered a clone or a clipped, translated view. Each page block holds a clone and relies on `overflow: hidden` clipping. pdfjs reads no text from outside a block, and the fidelity test would catch it if it did.
- **P4-20: measurement point.** It is measured on the harness, as the task says, from keydown to the `data-page-count` write, the same point P4-22 measured live.

### For the reviewer

- During printing, `document.querySelectorAll(".nebula-sheet")` finds the clones too. Code that needs the live sheet must take the first match. `printDocument` already does, and one test was changed to `.first()`.
- `client/ui/pages.css` still reads `--nebula-print-gap`, with a default of 0. Nothing sets it any more. It was left alone because it is outside R1-05's files.
- R1-02 changes server markup only by moving it. On v28, the phase1, phase2, phase5 and phase6 walks used the moved forms on the library, folder, trash, admin, share and history pages, and every form posted.

### Manual checks (round 1)

- Print a document with a long table from Chrome and compare it with the editor by eye: `NOT VERIFIED (human)`.
- Click through the library, folder, trash, admin, share and history forms on the live Space: `NOT VERIFIED (human)`.

### Codebase notes (round 1)

- SpacePress compiles server JSX to PHP. A value that holds functions can be called but not passed as a prop or stored (F4001). To hand a fragment a bound form, pass an element.
- The overlay's `textContent` runs separate pieces together (a note's last word plus the next note's number). Walk its text nodes when you collect words.
- Playwright `page.pdf()` prints whatever is laid out for print media. Clones inside `overflow: hidden` blocks contribute no off-window text to pdfjs's text content.
