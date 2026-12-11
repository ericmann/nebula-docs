# Review: build/2026-12-10
Round: 1

**Verdict: CHANGES REQUESTED**

The reviewer ran these checks:

- `kukulu_verify` twice. The first run had no files. The second named `client/main.ts`, `sp/lib/policy.ts` and `package.json`, so it also ran `npm run test:editor`, `node tools/compiler-mem.mjs` and `node tools/licenses.mjs`. Results:
  - All 40 constraints pass, with no fixture failures.
  - typecheck, lint, vitest (616 tests) and `sf check` are green.
  - The editor suite passes 326 of 326.
  - Compiler memory peaks at 263 MB.
  - All 53 production licenses are allowed.
- 37 targeted mutants, covering every `sp/lib/` module, most `client/lib/` modules and the rule tests. 31 were killed and 6 survived. The survivors are in three files: `client/lib/paging.ts` (3), `client/lib/links.ts` (2, one of them equivalent) and `client/lib/blockId.ts` (1, equivalent).

On the server side, the policy, the data layer's NotFound/Forbidden handling, the identity door, the cron route and the image route read correctly against SPEC 6.1 to 6.3. The findings are below, most severe first.

## Findings

### 1. Category 1 (rule 7): a role literal is laundered through a typed constant to compare ranks outside `policy.ts`
- **Where:** `sp/data/threads.ts:56-68` (`namedEditors`).
- **What is wrong:** `const editor: GrantRole = "editor"; const rank = roleRank(editor); if (roleRank(g.role) >= rank) ...`. This compares grants against the `"editor"` literal outside `sp/lib/policy.ts`. The comparison decides who counts as a named editor for `comment` notifications, which is a policy question. `policy-literals-in-policy` misses this shape because the literal and the comparison sit on different lines. Elsewhere (`sp/data/bodies.ts:161`) the code shows awareness of that check.
- **What would break:** a policy rule now lives in the data layer, where the grep cannot see it and the policy tests do not cover it.
- **Fix:** add a helper to `sp/lib/policy.ts` (for example `grantCanEdit(role: GrantRole): boolean`) with a test in `tests/lib/policy.test.ts`, and use it in `threads.ts`. Extend the constraint so this shape cannot pass again. Add a new alternative matching `const <name>: GrantRole|Access|OrgRole|MemberStatus|DocRole = "<literal>"`, with the diff's own line `  const editor: GrantRole = "editor";` in `shouldMatch` and `let access: Access = "none";` in `shouldNotMatch`.
- **Task:** R1-01.

### 2. Category 2 (boundary): `sp/components/` (SPEC's `sp/ui/`) imports `sp/actions/`; the layering constraints check a directory that does not exist
- **Where:** nine files import `../actions/*`: `sp/components/listView.tsx`, `homeView.tsx`, `folderView.tsx`, `docRow.tsx`, `demoSection.tsx`, `peopleTable.tsx`, `counts.tsx`, `accessTable.tsx` and `versionList.tsx`.
- **What is wrong:** SPEC 4 and PLAN P1-10 say the server-rendered fragments import `sp/lib/` only. The move to `sp/components/` (platform rule F1003) is an accepted interpretation. But `ui-imports-core-only` is still scoped to `sp/ui/`, so it checks nothing. `data-layer-imports` and `actions-never-import-app` look for `ui/` and not `components/`. Nothing now stops a component from importing `sp/data/` or `sp/platform/` and bypassing `requireActor`.
- **Precedent:** the implementer already used the compliant pattern once. `layout.tsx` imports `stopViewAs` and passes the bound form into `ActingBar` as children.
- **Fix:** retarget the three constraints to `sp/components/` / `components/`, with `shouldMatch` fixtures taken from the diff (`import { createFolder } from "../actions/folders";`). Then move each action binding up into its page under `sp/app/`, passing the bound forms down as children or as a render function prop.
- **Task:** R1-02.

### 3. Category 3 (mutation): `client/lib/paging.ts`, three surviving mutants (SPEC 6.1 `paginate` rules)
- **Line 180.** `used = headerHeight;` changed to `used = 0;` survived. No test checks that the repeated header rows on a table's continuation page take room from the blocks that follow the table on that page.
- **Line 147.** `const kept = Math.min(fit, n - from - MIN_LINES);` changed to `const kept = fit;` survived. Widow control is untested on the second and later splits of a paragraph that spans three or more pages, where the last page could be left with one line.
- **Line 141.** `rest.height <= textHeightPx` changed to `<` survived. A remainder that exactly fills a page has no boundary test.
- **Task:** R1-03.

### 4. Category 3 (mutation): `client/lib/links.ts`, control-character rejection untested
- **Where:** `client/lib/links.ts:11`. Deleting `if (c.charCodeAt(0) < 0x20) return null;` survived `tests/client/links.test.ts`.
- **Also seen:** `colon <= 0` changed to `colon < 0` survived too. That mutant is equivalent, because a scheme of `":"` is refused anyway, so it is a note, not a finding.
- **Task:** R1-04.

### 5. Category 5 (spec drift) and the blocked P4-18: the print layout is not the one SPEC 6.5 specifies
- **Where:** `client/platform/print.ts:91-125` and `client/ui/print.css`.
- **What SPEC asks for:** SPEC 6.5 "Print" and the digest's "Print recipe" (spike 5): "each computed page becomes a block with `break-after: page`", of exactly the paper size, with `overflow: hidden`, and the last block `break-after: auto`.
- **What was built:** the gaps are taken out of the one continuous flow, so Chromium cuts the PDF wherever the page height falls. Chromium then fragments tables on its own.
- **What breaks:** exactly the P4-18 failure. In the `tables` fixture, the second row break pushes the rest of the table one page further, and the PDF gains a page holding only the repeated header. As a result `tests/editor/fidelity.spec.ts`, a SPEC 1 "Done" criterion, does not exist on the branch.
- **Fix:** what SPEC already asks for, and what HANDOFF itself suggests. In the print layout, each computed page is its own paper-sized block that shows that page's slice of the laid-out sheet, with `break-after: page`, so the browser never fragments anything.
- **Task:** R1-05. P4-18 is unblocked behind it.

### 6. Category 7 (blocked tasks)
- **P4-18:** a real blocker, and a code defect, not an owner matter. It is unblocked: once R1-05 lands, the fidelity test is written as specified, without weakening it. P4-20 comes back with it.
- **P10-06 (capture):** a real blocker. The host's permission classifier refused the live writes SPEC 6.9 requires, and the implementer correctly did not work around it or fall back to `--static`. Only the owner can clear this, by running `npm run video:capture` or allowing it. It is left blocked.
- **P10-08 (narrate):** a real blocker. `ELEVENLABS_API_KEY` is absent, and the owner decision forbids any other voice. Only the owner can clear it. It is left blocked.

### 7. The live Space after the fixes
R1-02 and R1-05 change code under `sp/app/` and `client/`, and the Space was published at v27, before them. SPEC 6.8 requires the flight to leave the Space published, seeded and smoke-checked. R1-06 republishes, then reruns the smoke check and the walks the changes touch.

## Spec issues

- **`pageOf` signature.** SPEC 6.1 gives `pageOf(breaks, blockId, line)`. A `PageBreak` only names the block it comes before, so the count cannot be made without document order. The implementation adds an `order: string[]` parameter. SPEC should state the fourth parameter. Not a finding.
- **Module names in SPEC 4.** SPEC 4's module table still names `sp/ui/`. Since F1003 forces server JSX fragments under `sp/components/`, SPEC 4 and CLAUDE.md should name `sp/components/`. They should also say whether a fragment may carry a bound form. Until they do, the reviewer holds the fragments to "imports `sp/lib/` only", as PLAN P1-10 states.

## Manual checks still owed

From HANDOFF.md and `docs/manual-checks.md`. Every item is NOT VERIFIED (human).

| Phase | Check |
|---|---|
| 0 | The spikes; read the digest. |
| 1 | Setup, join and admin by eye. |
| 2 | The library (`/home/` against `Main.dc.html`, the depth-nine refusal). |
| 3 | Editing feel (3,000 words with a table, an image and two footnotes survive a reload; the read-only line as a second editor). |
| 4 | Paging and the printed page, including the long-table print defect until R1-05 and P4-18 land. |
| 5 | Versions ("Before restore" above a restored version). |
| 6 | Sharing and comments (highlight follows a rewrite; a detached thread; a guest never sees a company-wide document). |
| 7 | Word fidelity in real Word and LibreOffice. |
| 8 | Keyboard only, screen reader, the 390 px layout, demo content. |
| 9 | The seeded Space as each persona; the daily cron, not run because `.flight/env` has no `CRON_KEY`. |
| 10 | Owner actions: run the capture (P10-06), supply `ELEVENLABS_API_KEY` and narrate (P10-08), then re-run the flight for the scenes, sound, captions, review and render; watch and listen; decide about the spike tables and opening the Space. |

## Notes

- **`client/lib/blockId.ts:16`.** Dropping the counter's `padStart(4, "0")` survived. This is equivalent in practice: the seed part is a fixed eight characters for any clock-derived seed, so ids stay unique per seed. No task.
- **`client/lib/zoom.ts:8`.** The fallback `steps[0] ?? 100` writes a zoom step's number outside config. It is only reached with an empty steps list, which `clamp` already returns early on, so the line is dead in practice. Rule 9 would prefer `config.zoom.steps[0]` or `1`.
- **The audit trail.** `sp/data/bodies.ts` writes a `doc.save` audit row on every save, up to 12 a minute per editor. That is not forbidden, but it will dominate the audit table. Worth a look when audit retention is designed.
- **Starter-file edits.** `.gitignore` (`public/nebula/`, P0-09) and `vitest.config.ts` (P3-01) are additive, and each commit's Interpretation explains why.
