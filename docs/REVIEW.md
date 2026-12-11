# Review: build/2026-12-10
Round: 2

**Verdict: CHANGES REQUESTED**

This round reviews what changed since the round-1 review (`7413ddc..94f3cc1`):
- the six R1 fixes;
- the reopened P4-18 and P4-20;
- the seventeen Phase 10 tasks reopened after the operator's capture and narration (P10-06, P10-08, P10-11 to P10-22, P10-24 to P10-26);
- the operator's own film commits (`6e0be83`, `63a1594`).

The reviewer ran these checks:

- **`kukulu_verify`**, with `sp/lib/policy.ts`, `client/platform/print.ts` and `package.json` as the files:
  - All 40 constraints pass, with no fixture failures.
  - typecheck, lint, vitest (621 tests) and `sf check` are green.
  - The editor suite passes 339 of 339.
  - Compiler memory peaks at 271 MB.
  - All 53 production licenses are allowed.
- **The film:**
  - `npm run video:check` reports 0 errors and 0 warnings, with the lint self-tests passing.
  - `npm run video:verify` on the existing `video/out/nebula-docs-walkthrough.mp4` passes every check: 416.73 s, 1920x1080, 60 fps, audio and subtitle streams, -16.1 LUFS, -2.3 dBTP, longest still 2.4 s, and narration spend of 5406 of 24000.
  - The capture manifest says `source: live`, with 52 shots.
- **PR checks:** `prChecks` reports `unknown: no checks reported on the 'build/2026-12-10' branch`. That is not a finding.
- **Mutants on the files of the round-1 fixes:** 9 in all, 8 killed and 1 survived. The survivor is equivalent (see Notes).
  - `sp/lib/policy.ts`: `grantCanEdit` inverted. Killed by "grantCanEdit is true only for an editor grant".
  - `client/lib/paging.ts`: the three mutants from round 1 were applied again: `used = headerHeight` to `0`, `kept = fit`, and the exact-fit `<=` to `<`. All three were killed by the three new R1-03 cases, each naming its own case.
  - `client/lib/links.ts`: the control-character guard deleted. Killed by "a href with a control character is dropped".
  - `client/platform/print.ts`, `breakAfter` forced to `auto`: killed by print.spec "each computed page prints as its own paper-sized block".
  - `client/platform/print.ts`, the page pitch without `page.gapPx`: killed by all five fidelity fixtures. This shows `tests/editor/fidelity.spec.ts` compares page by page for real.
  - `video/tools/lint.mjs`, the P10-21 sound check (`names no scene`) disabled: killed by the lint self-test.
  - `video/tools/lint.mjs`, `back|elastic` removed from the overshoot test: survived. This mutant is equivalent.

Reading the code against SPEC:
- **R1-01** (`grantCanEdit`) and its new constraint alternative are correct.
- **R1-02:** `sp/components/` now imports only `sp/lib/`. The three layering constraints scan the right directories, and their fixtures are the diff's own lines.
- **R1-05:** builds exactly the SPEC 6.5 print recipe:
  - paper-sized `border-box` blocks with `overflow: hidden` and `break-after: page`, the last one `auto`;
  - comment highlights, find marks and margin guides hidden in print;
  - sizes taken only from `pageBox` and config.
- **P4-18:** the SPEC 1 "Done" criterion is now on the branch. All five fixtures print page for page and are identical at zoom 50 and 200.
- **The film:** no rendered media is committed. Chapter 9 reads its counts from `facts.json`. The compositions use real captures under camera moves.

There is one finding.

## Findings

### 1. Category 5 (spec drift): the film's delivery record is stale, and the private upload was never attempted
- **Where:**
  - `docs/manual-checks.md:69-90` ("## Phase 10" opens with "**The film was not rendered.** No file exists at `video/out/nebula-docs-walkthrough.mp4`");
  - `docs/PROGRESS.md:1538`, the P10-27 entry ("Film NOT rendered ... Capture source: none ... Narration spent: 0 characters ... Upload: NOT DONE (human)").
- **What is wrong:**
  - SPEC 6.9 "Delivery" and PLAN P10-27 have the last task record:
    - the film's path, duration, size and capture source;
    - the characters of narration spent;
    - `Manual check: NOT VERIFIED (human)`.
  - The same task then uploads the file as a private Storage object and records the object id, or `Upload: NOT DONE (human)` only when the upload cannot be done.
  - P10-27 ran while P10-06 and P10-08 were blocked. Its `Depends on: none` meant reopening those two did not bring it back.
  - The film now exists and verifies (416.73 s, 486 MB, live capture, 5406 characters, every check passing). The operator also fixed both items HANDOFF listed as "must fix before the film ships" in `63a1594`: c9-facts was re-narrated and the draft shots were retaken.
  - Yet the delivery record still says nothing was rendered, and the Phase 10 manual checks still tell the operator to run the capture and the narration, which are done.
- **What would break:** whoever acts on `docs/manual-checks.md` reads that there is no film and redoes live-writing steps that must run only once. SPEC 6.9 "Delivery" (record and private upload) is not met.
- **Fix:** redo P10-27's delivery against the rendered file. Touch nothing under `video/`, because any change there re-runs the four-hour render.
- **Task:** R2-01.

## Spec issues

- **Dependent records go stale when a blocker clears.** SPEC 8 Phase 10 orders Delivery last, but PLAN P10-27 has `Depends on: none`. When a blocked capture or narration task is later reopened, the delivery record it wrote is left stale (finding 1). A delivery task should depend on the render task (P10-25), even if that means it is skipped while the render is blocked.
- **Round 1 items still open in SPEC:**
  - SPEC 6.1 should give `pageOf` its fourth parameter, `order`.
  - SPEC 4 and CLAUDE.md should name `sp/components/` instead of `sp/ui/`, and say that a fragment receives bound forms as elements from its page.

## Manual checks still owed

From HANDOFF.md and `docs/manual-checks.md`. Every item is NOT VERIFIED (human).

| Phase | Check |
|---|---|
| 0 | The spikes; read the digest. |
| 1 | Setup, join and admin by eye. |
| 2 | The library (`/home/` against `Main.dc.html`, the depth-nine refusal). |
| 3 | Editing feel (3,000 words with a table, an image and two footnotes survive a reload; the read-only line as a second editor). |
| 4 | Paging and the printed page. Print a document with a long table from Chrome and compare it with the editor by eye (R1-05). |
| 5 | Versions ("Before restore" above a restored version). |
| 6 | Sharing and comments (highlight follows a rewrite; a detached thread; a guest never sees a company-wide document). |
| 7 | Word fidelity in real Word and LibreOffice. |
| 8 | Keyboard only, screen reader, the 390 px layout, demo content. |
| 9 | The seeded Space as each persona; the daily cron, not run because `.flight/env` has no `CRON_KEY`. |
| R1 | Click through the library, folder, trash, admin, share and history forms on the live Space (R1-02 moved them). |
| 10 | Watch and listen to `video/out/nebula-docs-walkthrough.mp4` end to end: check the claims against the build, the clicks and key ticks against the voice, and that the re-narrated c9-facts says the counts the screen shows. Then decide about the spike tables and about opening the Space. |

## Notes

- **`video/tools/lint.mjs:151`.** Dropping `back|elastic` from the overshoot pattern survives. The mutant is equivalent: `NAMED_EASE` (line 24) still refuses those eases as "not a named ease", and the self-test only expects some `ease` finding. No task.
- **`video/REVIEW.md:7-8` is stale.** Its P0 (stale c9-facts voice) and P1 (the doubled "Where we areWhere we are" heading) were fixed by the operator in `63a1594`, but the file still lists them as open. Editing anything under `video/` re-runs the render, so it is left as is. The operator may update it after the flight.
- **The film's flight counts.**
  - Chapter 9 shows the facts at build time: 213 of 213 tasks and 960 tests.
  - This round adds a task, so the flight will end at 214 of 214. The claim stays true in kind (every planned task done), but the number is one behind.
  - To make it exact, run `npm run video:render` (about 13 minutes, plus about 80 characters to re-narrate c9-facts). That is an operator choice, not a task.
- **The PR has no checks.** `prChecks` reports none on the branch, so there is no CI signal to rely on.
- **Unused print-gap variable.** `client/ui/pages.css:48` still reads `--nebula-print-gap`, which nothing sets any more since R1-05. It is harmless, and could go in a later tidy-up.
- **Print-layout cost.** `enterPrintLayout` deep-clones the whole sheet once per page and then drops the blocks past each page's window, so cost grows roughly with pages × document size. On the 50-page fixture this is within the editor suite's time. A clipped single clone per page window would be cheaper if long documents print slowly.
- **`sf check` secret warnings are false positives.** `sf check` warns `secret_detected_warning` on `video/narration.lock.json`. The flagged values are SHA-256 cache keys, not secrets (both rule 26 constraints pass).
