# Review: build/2026-12-10
Round: 3

**Verdict: APPROVED**

This round reviews what changed since the round-2 review (`9e21693..74a215e`). The only task is R2-01, commit `cdfc255`, and its progress commit `694b3e6`. It touched only `docs/manual-checks.md` and `docs/PROGRESS.md`, plus the round-2 section of `docs/HANDOFF.md`. The rest of the branch was reviewed in rounds 1 and 2, and nothing outside these files has changed since then.

The reviewer ran these checks:

- **`kukulu_verify`** (no files):
  - All 40 constraints pass, with no fixture failures and no hits.
  - typecheck, lint, vitest (621 of 621) and `npm run check` (`sf check`) are green.
  - `sf check` warns `secret_detected_warning` on `video/narration.lock.json`. These are the known false positives on SHA-256 cache keys and are unchanged.
- **PR checks:** `prChecks` reports `unknown: no checks reported on the 'build/2026-12-10' branch`. That is not a finding.
- **Mutation:** the last fix round changed no code. Its files are Markdown records, and no test asserts on them. `video/tools/facts.mjs` reads `docs/PROGRESS.md` only for task counts. There was no mechanic to mutate, so no mutants were run this round.
- **The film record, checked against disk:**
  - `video/out/nebula-docs-walkthrough.mp4` exists and is 486306171 bytes, the size recorded.
  - No media file is tracked (`git ls-files` finds no `.mp4`, `.mov`, `.wav`, `.mp3` or `.webm`). `video/out/` is ignored.
  - `video/README.md` exists.
  - The timeline puts c9-facts at 387.039 s for 7.687 s, which matches the "387 to 395 s" in the new manual check.
- **No `.gitignore`, `.gitattributes`, editor config or CI config** was touched this round.

## R2-01 against SPEC 6.9 "Delivery" and PLAN R2-01

- **The log records each item SPEC asks for:**
  - the path;
  - the duration (416.73 s, inside 360 to 480);
  - the size;
  - capture source `live` (52 shots);
  - narration spend (5406 of 24000);
  - `Manual check: NOT VERIFIED (human)`: watch it.
- **The upload:** it was attempted with the exact command SPEC names, and without `--public`. The host refused it: "Storage uploads are limited to 5 MiB", and the film is about 486 MB. SPEC allows `Upload: NOT DONE (human)`, which is what was recorded, and nothing was tried to get around the refusal. Nothing in the digest documents the limit; HANDOFF already lists the storage quota as an open question.
- **`docs/manual-checks.md` Phase 10:**
  - "The film was not rendered" and the stale capture and narration steps are gone.
  - The section now records the live render and the operator's commit `63a1594`.
  - The four required checks are kept, each marked NOT VERIFIED (human).
- **One check added (interpretation):** "decide where the film should be delivered". This is the reading most consistent with SPEC: the private upload cannot be done on this platform, so where the film goes is the owner's decision.
- **Scope:** nothing under `video/` changed, as the task required.

There are no findings. There are no blocked or skipped tasks: 214 of 214 are done.

## Findings

None.

## Spec issues

- **The Storage upload limit makes SPEC 6.9 "Delivery" impossible on this platform.** SPEC 6.9 assumes a film of hundreds of MB can be uploaded as one private Storage object. The host refuses anything over 5 MiB. SPEC should name a delivery target that fits the platform (an owner-chosen host, or a chunked or external upload), or say that `Upload: NOT DONE (human)` is the expected outcome.
- **Carried from round 2:**
  - A delivery task should depend on the render task (P10-25), so a reopened blocker cannot leave its record stale.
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
| 9 | The seeded Space as each persona; the daily cron, not run because `.flight/env` has no `CRON_KEY`; drop the spike tables; decide whether to open the Space. |
| R1 | Click through the library, folder, trash, admin, share and history forms on the live Space (R1-02 moved them). |
| 10 | Watch and listen to `video/out/nebula-docs-walkthrough.mp4` end to end, including the narration and the mix. Check its claims against the build. Check that the c9-facts voice (387 to 395 s) says the counts the screen shows. Decide where the film is delivered, since Storage refuses uploads over 5 MiB. Decide about the spike tables and about opening the Space. |

## Notes

- **The film's flight counts.** Chapter 9 says "213 of 213 planned tasks" and 960 tests, while the flight ends at 214 of 214. The claim is still true in kind, because every planned task is done. To make the number exact, run `npm run video:render`; that is an operator choice.
- **`video/REVIEW.md` is stale.** Its P0 (line 7) and the doubled-heading P1 were fixed in `63a1594` but are still listed as open. `docs/manual-checks.md` now says so. The c7-roundtrip P1 is still open there.
- **Advisory items carried from round 2:**
  - `video/tools/lint.mjs:151`: the `back|elastic` mutant is equivalent.
  - `client/ui/pages.css:48`: `--nebula-print-gap` is no longer set by anything.
  - `enterPrintLayout`: its clone cost grows with pages times document size.
- **The PR has no checks.** There is no CI signal on the branch.
