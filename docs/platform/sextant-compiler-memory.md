# Spike 8: server compiler memory

Run after the P4-17 halt, 2026-12-07. Offline only: no publish, no Space command. Spacefast CLI 0.15.0.

## Question

`npm run check` (`sf check`) runs the TypedPress compiler as wasm32. Wasm32 can address 4096 MB at most, and when the compiler needs more it fails with one bare diagnostic, "unreachable". HEAD already peaked at 3958 MB. Wiring P4-10 (`getPerson` returns `personViewFor(...)`) and P4-11 (`getKeyResult` calls `ratingTimeline(...)`) pushed it over. Is there a source-level shape that cuts peak memory enough for both wirings to fit with real headroom (target: 3300 MB or less with both wired), without changing behavior?

## What was tried

Every number is the wasm memory size after `captureSpacePressSources`, the same call `sf check` makes, measured with what is now `tools/compiler-mem.mjs`. Memory only grows, so the final size is the peak. Real-tree variants were copies of the tree with one change each, run 6 to 8 at a time.

1. **Synthetic programs** (400 functions, each making 4 calls): a user function called with a bare identifier, `f(a)`, cost 533 MB; with a computed argument, `f(a + 0)`, 160 MB; with `f(-a)`, a literal or a builtin (`String(a)`, `Math.floor(a)`, `db.system.x.get(a)`), 70 to 160 MB. Memory grew with the square of the function count (100, 200, 400, 800 functions: 40, 140, 533, 2091 MB). Spreading the same 1600 calls over 16 callees instead of one: 195 MB instead of 533. Wrapper functions helped only partly. Adding a nested call inside the callee changed nothing (533 MB with or without one). Many values repeat exactly (158/159/160, 522/523, 533), so these small cases are coarse.
2. **Fan-in in the real tree** (a TypeScript AST count): the largest fan-in of bare-argument calls to one user function is `can` with 59 calls. That is far too small for the synthetic model to explain 3958 MB. So the synthetic model was set aside, and the real code was bisected directly.
3. **Stubbing whole modules** (every function body replaced by a throw): all of `sp/data/` 112 MB; `goals.ts` 859; `units.ts` 2240; `members.ts` 2507; `reflections.ts` 2672; `demo.ts` 2735; `ratings.ts` 2984; every page swapped for a trivial one 493; all of `sp/actions/` 3580. The data layer holds almost all the cost, and the parts interact: the savings add up to far more than the total.
4. **Stubbing callee bodies only** (call sites kept): the body of `can` 2629; `writeAudit` 3960; `loadPolicy` 3948; `readableObjective` and `readableKeyResult` 3165; `objectiveSubject` and `krSubject` 3029; `format.ts`, `periods.ts` and `calendar.ts` 3495. Stubbing `can`'s helpers made little or no difference (`isOrgAdmin` and `isActive` 3965, `roleIn` 3960, the three `can*Objective` helpers 3605). The cost sits in `can`'s own body.
5. **Removing one branch of `can` at a time**: `unit.manage` 3669, `objective.edit` 3573, `kr.*` 3735, `reflection.*` 3728, `goal.read` 3657, `demo.act_as` **2695**. Moving each branch into its own helper function ran out of memory (4096).
6. **Rewriting the `demo.act_as` line** (`return isOrgAdmin(actor) && (subject as MemberSubject).isDemo;`):

| Shape of the branch | Peak MB |
|---|---|
| HEAD: `return isOrgAdmin(actor) && (subject as MemberSubject).isDemo;` | 3958 |
| `const m = subject as MemberSubject; if (!isOrgAdmin(actor)) return false; return m.isDemo;` | **2703** |
| `return actor.orgRole === "admin" && (subject as MemberSubject).isDemo;` (no user call) | 2693 |
| `return (subject as MemberSubject).isDemo && isOrgAdmin(actor);` | 3963 |
| `const m = subject as MemberSubject; return isOrgAdmin(actor) && m.isDemo;` | 4096 (out of memory) |
| the first rewrite, plus the 9 other `&&`/`||`/`?:` returns in `policy.ts` split into `if` statements | 2703 (no further gain) |

7. **Headroom ballast.** A module of N functions, each making 4 calls `bl(a)` with a bare identifier, reachable from the key result page, adds about 3.4 MB per function: `demo.act_as` branch removed, plus 0, 100, 200 or 400 functions gave 2702, 3062, 3394 and 4096. HEAD plus 100 functions: 4096.
8. **Both wirings**: HEAD 4096 (out of memory); with the rewritten branch 2843; the same plus 100 ballast functions 3193.

## Result

| Tree | Peak MB | `sf check` |
|---|---|---|
| HEAD (`getPerson` a stub, `ratingTimeline` not wired) | 3958 | passes, 40 MB below the ceiling |
| HEAD with both wirings | 4096 | "unreachable" |
| `can` `demo.act_as` branch split into statements | 2709 | passes |
| that, with both wirings (this commit) | **2852** | **passes** |
| that, with both wirings and 100 ballast functions (400 calls) | 3193 | passes |

One line in `can` cost about 1250 MB: a `return` that joins a user-function call and a property read through a cast with `&&`. `can` is the most-called function in the server code. The measurements fit a compiler that analyzes its body again for each call path, so a costly shape inside it is paid many times over. The same line written as separate statements, or written without the user call, is cheap. The exact trigger is narrow. `return isOrgAdmin(actor) && o.visibility === "public"` in the same function is cheap. Binding the cast to a constant first and keeping the `&&` is worse. The compiler is a closed wasm binary, so the mechanism is not proven, only measured.

Memory is not a small per-file cost. It is whole-program and superlinear, and one shape in a hot function can dominate it. So the budget is enforced by measuring, not by counting lines.

## Decision

- Keep the rewritten `demo.act_as` branch (`sp/lib/policy.ts`, with a comment pointing here). Behavior is unchanged: `tests/lib/policy.test.ts` passes.
- Wire P4-10 (`getPerson` returns `personViewFor(...)`) and P4-11 (`getKeyResult` uses `ratingTimeline(...)` for the series, this period's summary and the rating history lines). The peak is 2852 MB with `npm run check` green.
- Add `tools/compiler-mem.mjs` and the "Compiler memory budget" rule to the digest. Every task that adds server code measures, and stays at 3300 MB or less.

## Fallback taken

None needed for P4-10 and P4-11. If a later phase reaches 3300 MB again, follow the digest's procedure. Bisect with stubbed bodies, starting with `can` and the functions called from many places. Split any `&&`, `||` or `?:` return that mixes a user call with a property read into `if` statements, and measure each change. If nothing helps, the operator-level fix from the P4-17 log still applies: a compiler build that is not capped at 4 GB.
