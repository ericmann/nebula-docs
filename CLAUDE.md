# Nebula Docs

A paged word processor that runs as one SpacePress app on one Spacefast Space. `docs/SPEC.md` is the contract; `docs/TDD.md` gives the data model and the capability table; `docs/mock/` gives the screens and tokens. "Rule N" below is the numbered rule of SPEC section 3. "The digest" is `docs/spikes/README.md` (before it exists, `docs/platform/sextant-digest.md`).

## Principles

- [ ] The rules live in the pure core (`sp/lib/`, `client/lib/`), each with a test that fails when the rule is removed (rules 1, 2, 13, 14).
- [ ] Time arrives as `nowMs: number`; one clock file per side (rules 2, 3).
- [ ] One door to the database (`sp/data/`), one door to identity (`sp/platform/actor.ts`), policy in one file (`sp/lib/policy.ts`) (rules 4, 5, 7).
- [ ] Every table is deny-all; every read and write passes `can(...)` in the data layer; a reader without access gets `NotFound`, never `Forbidden` (rule 6, SPEC 6.2).
- [ ] The client never decides access: it receives booleans and the server refuses regardless (rule 7).
- [ ] Every tunable is read from `config`; its number is written nowhere else, tests included (rule 9).
- [ ] Server code is compiler-safe and within 3300 MB; the hosted build is the judge (rules 10, 16).
- [ ] Text stays text: DOM calls and `textContent`, never HTML strings into the DOM (rule 11).
- [ ] Every mutation is throttled from config; every admin, manage, share and transfer function writes one audit row (rules 12, 15).
- [ ] Browser code is fenced in `client/`, same origin only, storage only in the draft buffer (rules 17, 18, 19).
- [ ] Stored bodies are ASCII; pagination adds nothing to the document; zoom is a transform (rules 20, 21, 22).
- [ ] No paid editor code, compatible licenses only, no secrets in the repository, no attribution trailers (rules 23, 24, 26, 28).
- [ ] The film is outside the app and deterministic (rules 25, 27).
- [ ] Schema changes are additive from the first publish; spike tables stay until the operator drops them (SPEC 6.8).

## Commands

- typecheck `npm run typecheck`; lint `npm run lint`; test `npm test -- --run`; platform check `npm run check`. These four run after every task.
- one test file: `npx vitest run <file>`
- client build `npm run build:client`; editor tests `npm run test:editor` (from P3-01; runs for `client/`, `tests/editor/`, `tools/harness/`)
- compiler memory `node tools/compiler-mem.mjs` (runs for `sp/` from P1-01; 3300 MB or less)
- licenses `node tools/licenses.mjs` (runs for `package.json` from P3-01)
- Space: `npm run space:publish -- --message "<task id>"`, `npm run space:status`, `npm run space:logs`, `npm run space:session`, `npm run space:seed`, `npm run space:smoke`; anything else `node tools/sf.mjs <arguments>`
- film: `npm run video:check` (runs for `video/` from P10-02); `npm run video:render` then `npm run video:verify` (from P10-25, four-hour timeout, only through `kukulu_verify`)

## Module map

| Directory | Holds | May import |
|---|---|---|
| `sp/lib/` | types, config, policy, validation and every server rule; flat | `./` only |
| `sp/platform/` | `clock.ts`, `actor.ts` | `sp/lib/`, `sp/data/accounts.ts`, `spacepress*` |
| `sp/schema.ts` | all tables | `spacepress` |
| `sp/data/` | one file per aggregate, plus `shell.ts`, `maintenance.ts`, generated `demoContent.ts` | `sp/lib/`, `sp/schema.ts`, `spacepress*` |
| `sp/actions/` | `mutation()` and `query()` per aggregate, `guard.ts` | `sp/lib/`, `sp/platform/`, `sp/data/`, `spacepress*` |
| `sp/app/` | pages, layout, `app.css`, routes | all of the above, `sp/ui/` |
| `sp/ui/` | server-rendered fragments | `sp/lib/` |
| `client/lib/` | pure browser rules | `./`, and `sp/lib/types.ts`, `config.ts`, `pagesetup.ts` |
| `client/platform/` | `clock.ts`, `draftBuffer.ts`, `server.ts` (the only file that talks to the server), `print.ts`, `fonts.ts`, `ids.ts` | `client/lib/` |
| `client/editor/` | schema, extensions, block ids, pagination, comment decorations | `client/lib/`, `client/platform/`, `@tiptap/*`, `prosemirror-*` |
| `client/ui/` | toolbar, ruler, outline, comments, status bar, panels, dialogs | `client/lib/`, `client/editor/`, `client/platform/` |
| `client/convert/` | converter worker and wrapper | `client/lib/` |
| `tests/lib/`, `tests/client/` | Vitest for the two cores | `sp/lib/`, `client/lib/` |
| `tests/rules/` | Vitest tests that read the repository as text | Node |
| `tests/editor/` | Playwright against the harness | the built bundle |
| `tools/` | publish, session, walks, smoke, seed, builds, harness, generators | Node, Playwright, esbuild |
| `video/` | the film | `sp/lib/config.ts`, `docs/fixtures/` |

Request flow: page, action or route, then `requireActor(ctx)`, then one `sp/data/` function, which calls `can(...)` before touching `db.system` and returns plain objects. Nothing about the caller is accepted from the browser.

## Constraints

Each line names its check: a constraint id in `docs/kukulu.json`, a test, a command, or "reviewer checks by reading".

- Rule 1: imports in `sp/lib/` start with `./` (`core-relative-imports`); `client/lib/` adds only three `sp/lib/` files (`client-core-imports`); `sp/lib/` is flat (test "sp/lib is a flat directory").
- Rule 2: no `Date`, `Math.random`, `performance.now` in either core (`core-no-clock-or-random`).
- Rule 3: `Date` only in the two clock files (`server-one-clock`, `client-one-clock`).
- Rule 4: `db.system` only under `sp/data/` (`one-database-door`).
- Rule 5: `.user` and a destructured `user` only in `sp/platform/actor.ts` (`one-identity-door`; multi-line destructuring: reviewer checks by reading). Do not name a CSS class `user...`.
- Rule 6: every `table(` is `{ access: DENY }` (test "every table is deny-all").
- Rule 7: no comparison against a role, status or access literal outside `sp/lib/policy.ts` (`policy-literals-in-policy`, scoped to `sp/`; in `client/` reviewer checks by reading that only server-sent booleans gate controls).
- Rule 8: `"anyone"` only in `sp/app/page.tsx` and `sp/app/api/cron/` (`public-surface-two-files`).
- Rule 9: no tunable's number outside `sp/lib/config.ts` (`tunable-keys-in-config`, `tunable-values-in-config`, `rate-limit-from-config`; small numbers such as 8, 16, 50: reviewer checks by reading). `sp/schema.ts` writes 191 because it may import only `spacepress`.
- Rule 10: under `sp/` no `Promise.all` family, async array callbacks, spread arguments, untyped empty arrays (`server-no-promise-all`, `server-no-async-callbacks`, `server-no-spread-arguments`, `server-no-untyped-empty-array`); and `sp/lib/` uses no `localeCompare`, `Object.keys`, generic function or `throw e` (`core-compiler-safe`).
- Rule 11: no `innerHTML` family or `document.write` (`text-stays-text`).
- Rule 12: `mutation(` and `rateLimit: config.rate.` on one line (`mutations-throttled`).
- Rule 13: every exported core function is called in its same-named test (test "every core function has a same-named test that calls it"); that the test would fail without the rule: reviewer checks by mutation.
- Rule 14: every list the core returns has a stated total order: reviewer checks by reading.
- Rule 15: `admin*`, `manage*`, `share*`, `transfer*` in `sp/data/` call `audit.record(` (test "admin, manage, share and transfer functions write an audit row").
- Rule 16: `node tools/compiler-mem.mjs` at or under 3300 MB (command); no `&&`, `||`, `?:` on a `return` in `policy.ts` (`policy-plain-returns`).
- Rule 17: `sp/` never imports `client/` (`server-never-imports-client`); `client/` imports only three `sp/lib/` files (`client-imports-three-core-files`). SPEC 4 layering: `data-layer-imports`, `actions-never-import-app`, `ui-imports-core-only`.
- Rule 18: `indexedDB` only in the draft buffer; no other web storage (`indexeddb-one-file`, `no-web-storage`).
- Rule 19: no absolute `http(s)` URL in `client/` or `sp/app/` (`same-origin-only`; XML namespace strings allowed).
- Rule 20: the server rejects a body with a character above 0x7E (tests of `validateBody` and `toAsciiJson`).
- Rule 21: no page node (`no-page-node`); decorations add nothing to the saved body (harness tests).
- Rule 22: never set CSS `zoom`, never read the window size, never write a page size (`zoom-is-a-transform`, `no-window-size`, `no-page-size-literals`). Name state `zoomPct` or `scale`; a key spelled `zoom:` is refused.
- Rule 23: `no-paid-editor-code`. Rule 24: `node tools/licenses.mjs` (command).
- Rule 25: `app-never-imports-video`, `video-imports-only-config`. Rule 27: `film-deterministic` (third-party film files go under `video/vendor/`).
- Rule 26: `no-platform-tokens`, `no-elevenlabs-key`; nothing under `.flight/` tracked (test). Rule 28: no attribution trailer (test).
- SPEC 6.8 and 6.9 command bans: `no-forbidden-space-commands`, `no-forbidden-film-commands`.
- Additive schema after the first publish; every page has exactly one `h1`; links carry the trailing slash: reviewer checks by reading.

## Task protocols

**Platform.** Before any task that touches `sp/`, publishes, or uses the session, read the digest. It is authoritative on platform mechanics; where a task's text and the digest disagree on mechanics, the digest wins and the commit says so under Interpretation.

**Starter files.** `package.json`, `tsconfig.json`, the ESLint config, `spacefast.config.ts`, `spacepress.config.ts`, `tools/sf.mjs`, `tools/session.mjs`, `tools/compiler-mem.mjs`, `tools/lib/browser.mjs`, `tools/walk.mjs` and `docs/platform/` come from the operator. Never create or replace them. Additive edits are allowed only where a task says so (a script, a dependency, an include).

**Spike.** At most 3 publishes and about 90 minutes. Throwaway pages live under `sp/app/spike/` and are removed before the task's last publish. Spike tables are named `spike<n>...`, are deny-all, and stay. The note `docs/spikes/<n>-<slug>.md` has the headings Question, What was tried, Result, Decision, Fallback taken, plus the recipes the task names. A spike that cannot finish takes its SPEC 9 fallback, says so, and completes; it does not block.

**Publish.** `npm run build:client`, `npm run check`, `npm run space:publish -- --message "<task id>"`, then `npm run space:status` until the new version is live (run a long publish in the background and poll). On a failed hosted build read `node tools/sf.mjs versions logs <version>`, fix, and try again: at most 3 publishes per task, then `Publish: FAILED <last error>` and the task blocks. Never `sf publish` with `--team`, `--slug`, `--name` or `--access`; never `sf access`, `sf share`, `sf env set`, `sf delete`, `sf login`, `sf open`. Append one line per publish to `docs/publish-log.md`.

**Session.** `npm run space:session` before any browser use. On exit 4 retry once, then record `Session: UNAVAILABLE (human)`, take the task's fallback, and do not block. Never open a sign-in page.

**Live walk and sandbox.** A publish task runs its walks with `node tools/walk.mjs <name>`, headless, with the session. A failed walk is fixed and re-published inside the 3-publish budget; what still fails blocks as `Live walk: FAILED <steps>`. Walks create and edit documents only inside the folder "Flight sandbox" owned by the home account and comment only there; they never edit, share, restore or comment on a demo document, never approve Wren Tolliver, never transfer or restore the recovery-list documents, and always return to the home account.

**Editor transport.** Only `client/platform/server.ts` talks to the server. Editor operations have names (`doc.head`, `doc.save`, `thread.create`, ...). The digest's "Transport recipe" says whether an operation is a `query` or `mutation` in `sp/actions/` or a JSON route under `sp/app/api/doc/`; build each in that one place. A JSON `POST` requires `content-type: application/json` and an `Origin` equal to the Space's own. Every endpoint calls `requireActor(ctx)`, takes the time from `sp/platform/clock.ts`, makes one `sp/data/` call, and maps errors through `guard`.

**Streams.** A task with `**Stream:**` runs in its own worktree beside another stream. It never edits `package.json`, the lockfile, `sp/schema.ts`, `sp/lib/types.ts`, `sp/lib/config.ts`, `sp/app/layout.tsx`, `client/platform/server.ts`, `client/editor/schema.ts` or `spacefast.config.ts`, never publishes, and touches only the paths its task lists. If it needs a change there, it works with what exists and records the need under Interpretation.

**Tuning.** Measure with the current value (before); change code or value only on evidence; measure again (after). Record key, before, measured, after and why in `docs/tuning.md`, in the commit message under Measurement, and in the progress log. The number changes in `sp/lib/config.ts` only.

**Phase end.** `git push` the branch. Append the phase's checks to `docs/manual-checks.md`, each marked `NOT VERIFIED (human)`, and write `Manual check: NOT VERIFIED (human)` in the progress log. Do not attempt the check.

**Secrets.** Tools read `process.env.ELEVENLABS_API_KEY` and `CRON_KEY` (from `.flight/env`) and never print, log or write them; record presence only. Nothing under `.flight/` is tracked.

**Film.** Read `video/SPEC.md` first. Never run `hyperframes preview`, `publish`, `cloud`, `feedback`, `auth login` or `open`; never substitute a voice; never redraw a screen; never commit rendered media. Timing comes from `video/timeline.json`, settings from `video/film.config.json`, copy from `video/script.json`.

## Commit template

```
<ID>: <title>

Goal: <one sentence>
Tests: <files and names added or changed; or "none: <why>">
Interpretation: <where SPEC or the task allowed two readings, which was taken; digest overrides>
Measurement: <tuning tasks only: key, before, measured, after>
Manual check: <NOT VERIFIED (human), or n/a>
```

No `Co-authored-by`, no "Generated with", no session link.

SPEC.md wins over PLAN.md wins over code comments.
