# Nebula Docs build plan

Derived from docs/SPEC.md v0.1 on 2026-12-10. SPEC.md wins over this file.

## Decisions

- Operator provisioning (SPEC 5) is absent from the checkout at plan time: no starter commit, no `docs/platform/`, no `.spacefast/space.json` → P0-01 verifies it and halts the run with `kukulu_run_halt` when any of it is missing. SPEC forbids tasks from creating or replacing those files, so no task can stand in for the operator.
- Spikes S1 to S8 (SPEC 9, items 1 to 8) → eight bounded spike tasks, P0-06 to P0-13, each writing `docs/spikes/<n>-<slug>.md`. SPEC names that path, and SPEC wins over the generic `docs/spikes/<id>.md`.
- The gate (P0-15) depends only on the digest (P0-14), and the digest depends on nothing → a blocked spike can never auto-skip the gate; a missing or inconclusive S1 or S2 note halts the run instead.
- Open question 9 (what `/home/` lists) → documents the actor owns or has opened; every other readable document is under `/shared/`. This is SPEC's own reading and keeps `/home/` short.
- Open question 10 (where "opened" lives) → table `opens` (`memberId`, `documentId`, `openedAt`, unique pair), declared with every other table in P1-01 and used from Phase 2. One schema task means one first publish of the real schema.
- Open question 11 (shortcut map) → Google Docs conventions: Mod+B, Mod+I, Mod+U, Mod+Shift+X strikethrough, Mod+. superscript, Mod+, subscript, Mod+E inline code, Mod+K link, Mod+Alt+0 body text, Mod+Alt+1 to 4 headings, Mod+Shift+B quote, Mod+Alt+C code block, Mod+Shift+7 numbered, Mod+Shift+8 bulleted, Mod+Shift+9 checklist, Tab and Shift+Tab indent, Mod+Shift+L, E, R, J align, Mod+Z undo, Mod+Shift+Z and Mod+Y redo, Mod+F find, Mod+Shift+H replace, Mod+Alt+M comment, Mod+Alt+F footnote, Mod+Enter page break, Mod+P print, Mod+S save now, Mod+/ the shortcuts dialog. Where Google Docs has no binding, Tiptap's default is kept.
- Open question 12 (pacing chapter 2 typing) → one still per typed word and one still per non-typing action, as SPEC suggests.
- Parallel streams → two streams, `server` and `client`, in Phase 3 and Phase 6 only. SPEC 4 names four streams, but `core` → `data` → `pages` is a dependency chain and a stream may not depend on a sibling stream, so the three collapse into `server`. Other phases have too little independent work to repay a worktree.
- Rules that no single-line pattern can check (SPEC 3 rules 1 flatness, 6, 13, 15, 26 tracking, 28) → Vitest tests under `tests/rules/` (P0-05), which read the repository as text. SPEC says each rule is checkable "with a grep or a test".
- `sp/lib/pagesetup.ts` lands in the Phase 3 prelude (P3-02), not Phase 4 → the Phase 3 sheet takes its width and side margins from `pageBox`, and SPEC 3 rule 22 allows no other source of page geometry.
- Demo data is staged → demo members and "View as" in Phase 1 (P1-13, P1-14), demo documents in Phase 8 (P8-08 to P8-13). Members are needed by every walk from Phase 1; the documents need footnotes, pages, versions and threads to exist. The loader creates only what is absent, so the later stage extends the earlier one and stays idempotent.
- Demo bodies reach the server as a generated module `sp/data/demoContent.ts` written by `tools/gen-demo.mjs`. One click on `/admin/` then loads everything with no upload path; S6 measures the cost of a large literal module.
- Font and size (toolbar in `Editor.dc.html`, SPEC 8 Phase 3) → document-level attributes `bodyFont` and `bodySizePt` on the `doc` node. SPEC 6.4 lists the marks exhaustively and none carries a font, so a text-level font would add an unlisted mark.
- One bundle, several mounts → `client/main.ts` reads `data-nebula-mount` (`editor`, `preview`, `library`) on the element the page renders. SPEC 4 allows one bundle only, and the library needs the title filter, the draft notice, the import control and thumbnails.
- `Subject` for `can` (SPEC 6.1 names the type and not its shape) → one flat record `{ doc: DocFacts | null; authorId: number | null; folderOwnerId: number | null; folderGrants: GrantRole[]; targetIsDemo: boolean }`, unless the S6 note prescribes another shape. A flat record needs no narrowing, which keeps `can` to plain `if` statements.
- `member.read_list` → active admins and members, never guests. `doc.delete` → the owner in policy, and the data layer additionally requires the document to be trashed.
- Names this plan adds beyond SPEC → files `sp/data/shell.ts`, `sp/data/maintenance.ts`, `sp/data/demoContent.ts`, `client/lib/links.ts`, `client/lib/blockId.ts`, `client/lib/saveState.ts`, `client/lib/titleFilter.ts`, `client/lib/cards.ts`, `client/lib/zoom.ts`, `client/lib/exportModel.ts`, `client/lib/shortcuts.ts`, `tools/lib/setup.mjs`, `tools/lib/sandbox.mjs`; the operation `doc.importBody`; a fourth parameter `order` on `pageOf`; config keys `fonts.sizesPt`, `admin.countDays`, `docDefaults.*`, `orgDefaults.generalAccess`; columns `snapshots.wordCount`, `notifications.dedupeKey`, `notifications.folderId`. Each is needed by something SPEC or the mock requires and is named where it is introduced.
- Body keys and revisions → a new document starts at `rev` 1 and a body's key is `d<documentId>r<rev>`. No randomness is needed and a retried save reuses the same key.
- Saves and conflicts on the admin page → one `audit` row per successful save (`doc.save`) and per refused stale save (`doc.conflict`), counted over `admin.countDays`. The data model has no counter columns and the mock shows both numbers.
- "2 reading" in the mock's title bar → not built. SPEC has no presence goal and no table for it; the editing lock line is the only presence shown.
- Tuning → `body.maxBytes` and `image.maxBytes` in P0-16 (straight after S2 and S3), `paging.*` in P4-20, `lock.*`, `snapshot.*` and `limits.commentMax` / `limits.quoteMax` in P8-14 to P8-16, `narration.maxSpendChars` in P10-26. `voice.id` and the implementer routing are the operator's and are never changed by a task. SPEC 8 places tuning in Phase 8; the keys that later phases build on are tuned as soon as their mechanics exist, and every result lands in `docs/tuning.md`.
- The first-run stills → the Phase 1 walk completes `/setup/` (it must, to walk anything else) and saves the before and after stills then, through `tools/lib/setup.mjs`, which `tools/seed.mjs` reuses in Phase 9.
- Film README → written before the review and the render (P10-23), following the order in SPEC 8; the delivery task (P10-27) touches nothing under `video/`, so it does not trigger a second render.
- `docs/kukulu.json` → `baseBranch` `main` (the branch this plan is committed on), `flight` `nebula-docs`, the implementer routed to `claude-opus-5-5` as SPEC 7 states.

## Conventions

- Task ids are `P<phase>-<nn>`. "Rule N" always means the numbered rule in SPEC section 3. "The digest" is `docs/spikes/README.md`.
- Commit title `<ID>: <title>`; body with Goal, Tests, Interpretation, Measurement (tuning tasks), Manual check. No attribution trailer (rule 28).
- Every task runs `kukulu_verify`, which runs the constraints, then `npm run typecheck`, `npm run lint`, `npm test -- --run`, `npm run check`, then the `extraVerify` commands for the prefixes in its Files touched.
- The protocols every task cites (platform, starter files, spike, publish, session, live walk, editor transport, streams, tuning, phase end, secrets, film) are in `CLAUDE.md` under `## Task protocols`.
- `sp/data/`, `sp/actions/` and `sp/app/` run only on the platform. Their tasks have no unit tests of their own; their rules live in `sp/lib/` with tests, and their behavior is checked by `npm run check`, `node tools/compiler-mem.mjs`, `tests/rules/` and the phase's live walk.
- A wave is the run of consecutive tasks carrying `**Stream:**`. Streamed tasks never edit the shared wiring listed in the streams protocol.

## Phase 0 — Foundations, spikes and the gate

### P0-01: Preflight: verify the operator's provisioning

**Goal:** Confirm that everything SPEC 5 says the operator provides is present and green, and record the environment for later tasks.
**Files touched:** `.gitignore`, `docs/flight-env.md`, `package-lock.json`
**Design constraints:** SPEC 5 "Provisioned by the operator before the flight": tasks never create, replace or print these. Check, in this order: (1) the starter files `package.json` (with scripts `typecheck`, `lint`, `test`, `check`, `space:publish`, `space:status`, `space:logs`, `space:session`), `tsconfig.json`, an ESLint config, `spacefast.config.ts`, `spacepress.config.ts`, `tools/sf.mjs`, `tools/session.mjs`, `tools/compiler-mem.mjs`, `tools/lib/browser.mjs`, `tools/walk.mjs`; (2) `docs/platform/sextant-digest.md` and `docs/platform/sextant-compiler-memory.md`; (3) `.spacefast/space.json`. If anything in (1) to (3) is missing, call `kukulu_run_halt` with one sentence naming every missing item and stop. Then check (4): `.flight/env` exists and has a line starting `CRON_KEY=` (test with `grep -c`, never print the value); when it does not, record `CRON_KEY: ABSENT (human)` and continue, since only the cron run in Phase 9 needs it. Install dependencies with `npm ci`, or, when the starter has no `package-lock.json`, with `npm install` once, committing the lockfile it writes (parallel streams install with `npm ci`). Then run the four commands of SPEC 7; if one fails on the untouched starter, halt the same way. Then follow the session protocol in CLAUDE.md once and record its outcome. Append to `.gitignore` only the lines not already covered: `node_modules/`, `dist/`, `.spacefast/`, `.flight/`, `sp/_generated/`, `sp/dist/`, `test-results/`, `playwright-report/`, `video/out/`, `video/assets/narration/`, `video/assets/captures/`. Write `docs/flight-env.md`: versions of node, npm, the Spacefast CLI and Playwright; whether Chromium is cached; which optional inputs exist (`docs/platform/marginalia-*.md`, `docs/platform/sextant-video/`, `ELEVENLABS_API_KEY` set yes or no, `npx hyperframes --version`); the session outcome. Presence only, never a value (rule 26). If a constraint in `docs/kukulu.json` reports a hit inside a starter file, do not edit the starter file: halt and name the constraint and the file.
**Acceptance tests:** None (no code). Acceptance is the four SPEC 7 commands exiting 0 and `git check-ignore .flight/env .spacefast/space.json` listing both paths.
**Out of scope:** Creating or editing any starter file; `sf env set`; opening a sign-in page; any source file.
**Verification:** `kukulu_verify`.
**Depends on:** none

### P0-02: Core foundations: config, types, errors

**Goal:** Create the three files every other module imports: `config`, the shared types and the domain errors.
**Files touched:** `sp/lib/config.ts`, `sp/lib/types.ts`, `sp/lib/errors.ts`, `tests/lib/config.test.ts`, `tests/lib/errors.test.ts`
**Design constraints:** SPEC 5 and 6.1. Rules 1, 2, 9, 13, 14 and the core limits (no generics, `localeCompare`, `Object.keys`, `throw e`) bind `sp/lib/`. `config.ts` exports one `config` object with every key of the SPEC 5 table at its default, nested by the dotted name (`config.body.maxBytes` 2000000, `config.body.chunkChars` 48000, `config.body.schemaVersion` 1, `config.save.idleMs` 2000, `config.save.minIntervalMs` 5000, `config.save.retryMs` [2000, 5000, 15000], `config.lock.heartbeatMs` 30000, `config.lock.ttlMs` 120000, `config.snapshot.minIntervalMs` 600000, `config.snapshot.keepAuto` 200, `config.trash.keepDays` 30, `config.image.maxBytes` 5000000, `config.image.types`, `config.limits.titleMax` 191, `commentMax` 4000, `quoteMax` 500, `headerMax` 120, `openThreadsMax` 200, `pageSize` 50, `config.folder.maxDepth` 8, `config.page.dpi` 96, `marginMinMil` 250, `textMinMil` 2000, `gapPx` 16, `config.paging.debounceMs` 60, `budgetMs` 150, `config.zoom.steps`, `config.fonts.document`, `config.join.codeMinLength` 16, `config.rate.write` and `config.rate.save` both `"30/min"`, `config.notify.email.enabled` false), plus the plan's additions `config.fonts.sizesPt` [9, 10, 11, 12, 14, 18, 26], `config.admin.countDays` 7, `config.orgDefaults.generalAccess` `"none"` and `config.docDefaults` (`paper` `"letter"`, `orientation` `"portrait"`, `marginMil` 1000, `footerKind` `"number_center"`, `firstPageDifferent` true, `bodyFont` `"Source Serif 4"`, `bodySizePt` 11, `lineHeight` 1.5). These numbers are written in this file only (rule 9); the tests must not repeat them. `config.ts` imports nothing, because `client/` and `video/` import it. `types.ts` holds exactly the types of SPEC 6.1 "sp/lib/types.ts". `errors.ts` exports classes `Forbidden`, `NotFound`, `Invalid` (carries `codes: string[]`) and `Conflict` (carries `code: string` and `detail: { headRev: number; editorName: string } | null`), each with a readonly `kind` string equal to its class name; if `docs/platform/sextant-digest.md` gives a recipe for domain errors, follow it and say so under Interpretation.
**Acceptance tests:** `tests/lib/config.test.ts`: "retry delays ascend", "the lock outlives two heartbeats", "zoom steps ascend", "every rate limit is a count per minute". `tests/lib/errors.test.ts`: "each error carries its kind", "Invalid keeps its codes in order", "Conflict keeps its detail".
**Out of scope:** `policy.ts`, `validate.ts`, any table, any page.
**Verification:** `kukulu_verify`.
**Depends on:** none

### P0-03: Clocks, client skeleton and the client build

**Goal:** Add the two clock files, an empty client entry point and the script that bundles it.
**Files touched:** `sp/platform/clock.ts`, `client/platform/clock.ts`, `client/main.ts`, `client/tsconfig.json`, `tools/build-client.mjs`, `package.json`, `package-lock.json`
**Design constraints:** SPEC 4 ("The client is one framework-free bundle") and rule 3: `Date` appears under `sp/` only in `sp/platform/clock.ts` and under `client/` only in `client/platform/clock.ts`; each exports `nowMs(): number`. `client/main.ts` exports `mount(root: HTMLElement): void`, which for now sets `root.dataset.nebulaReady = "1"`, and on `DOMContentLoaded` calls it for every element carrying `data-nebula-mount`. `tools/build-client.mjs` bundles `client/main.ts` with esbuild (a dev dependency, added here) into `dist/client/nebula-editor.js` and `dist/client/nebula-editor.css` (an empty CSS file when nothing imports CSS). Add the script `"build:client": "node tools/build-client.mjs"`. Follow the starter files protocol in CLAUDE.md: `package.json` and `tsconfig.json` take additive edits only. If `npm run typecheck` does not cover `client/`, add `client/tsconfig.json` (extends the root, adds the DOM libraries) and append `&& tsc -p client/tsconfig.json --noEmit` to the `typecheck` script. Rules 11, 17, 18, 19 bind `client/`.
**Acceptance tests:** None (no pure logic). Acceptance: `npm run build:client` exits 0 and both output files exist.
**Out of scope:** Tiptap, any editor code, the harness, production flags (P3-01), where the Space serves the files (P0-09).
**Verification:** `kukulu_verify`; `npm run build:client`.
**Depends on:** none

### P0-04: Editor harness skeleton

**Goal:** Serve the client bundle on a static local page so editor work never needs a publish.
**Files touched:** `tools/harness/index.html`, `tools/harness/harness.ts`, `tools/harness/serve.mjs`, `tools/build-client.mjs`
**Design constraints:** SPEC 4 "The harness". `tools/harness/harness.ts` is a second esbuild entry that imports `mount` from `client/main.ts`; `tools/build-client.mjs` builds it to `dist/harness/harness.js` and copies `index.html` beside it. `index.html` holds one element `<div id="nebula-root" data-nebula-mount="editor">` and loads `harness.js` and `../client/nebula-editor.css` by relative URL. `tools/harness/serve.mjs` serves `dist/` over HTTP on the port given by `--port`, or on an ephemeral port (listen on 0) when none is given, prints the URL on one line, and with `--check` requests `/harness/index.html`, expects 200 and exits. The ephemeral port matters: parallel streams run this from separate worktrees at the same time. Same origin only (rule 19): no CDN, no absolute URL.
**Acceptance tests:** None (no pure logic). Acceptance: `npm run build:client && node tools/harness/serve.mjs --check` exits 0.
**Out of scope:** The in-memory server (P3-04), Playwright and `npm run test:editor` (P3-01), any editor.
**Verification:** `kukulu_verify`; the acceptance command.
**Depends on:** P0-03

### P0-05: Static rule tests

**Goal:** Turn the SPEC 3 rules that need more than one line of context into tests that read the repository as text.
**Files touched:** `tests/rules/rules.test.ts`, `vitest.config.ts`
**Design constraints:** SPEC 3 rules 1, 6, 13, 15, 26, 28. Each test passes vacuously while the files it reads do not exist yet, and uses only `node:fs`, `node:path` and `node:child_process`. Rule 1: `sp/lib/` contains no directory. Rule 13: for every `sp/lib/<name>.ts` and `client/lib/<name>.ts` that exports a function, `tests/lib/<name>.test.ts` (or `tests/client/<name>.test.ts`) exists and contains a call `name(` for every exported function. Rule 6: in `sp/schema.ts` the count of `table(` equals the count of `{ access: DENY }`. Rule 15: every exported function in `sp/data/*.ts` whose name starts with `admin`, `manage`, `share` or `transfer` contains, between its declaration and the next export, a call to the audit writer (`audit.record(`). Rule 26: `git ls-files .flight` prints nothing. Rule 28: no commit message in `git log <merge-base with main>..HEAD` contains `Co-authored-by`, `Generated with` or a session link; when git history is unavailable the test passes. If the starter's Vitest config does not include `tests/rules/`, add the include (additive edit); list `vitest.config.ts` as touched only in that case.
**Acceptance tests:** `tests/rules/rules.test.ts`: "sp/lib is a flat directory", "every core function has a same-named test that calls it", "every table is deny-all", "admin, manage, share and transfer functions write an audit row", "nothing under .flight is tracked", "no commit on this branch carries an attribution trailer".
**Out of scope:** Rules that `docs/kukulu.json` already checks as constraints; any production code.
**Verification:** `kukulu_verify`. Prove each test can fail: break its rule in a scratch file, see red, remove the file.
**Depends on:** none

### P0-06: Spike S1: browser code and the server

**Goal:** Find how the `nebula-editor.js` bundle is served to a page and how it calls the server, proven end to end with a 500 KB string and a signed-in session.
**Files touched:** `docs/spikes/1-browser-server.md`, `sp/schema.ts`, `sp/app/spike/`
**Design constraints:** SPEC 9 item 1 and the spike, publish and session protocols in CLAUDE.md (at most 3 publishes, about 90 minutes). Read `docs/platform/sextant-digest.md` and any `docs/platform/marginalia-*.md` first. Try in this order and stop at the first that works end to end: (a) a SpacePress client component that imports the bundle and calls a `mutation` and a `query` through the platform's own client API; (b) the bundle as a static file loaded by a `<script src>` the page renders, calling the platform's actions endpoint with `fetch` and whatever token a bound form carries; (c) the same static file calling JSON routes (`GET` and `POST` handlers under `/api/doc/`) where every `POST` requires `content-type: application/json` and an `Origin` header equal to the Space's own origin, and the signed-in user is present; (d) a hidden bound form posted into a hidden frame. "Works" means: with the session, a page of the live Space loads the bundle, the bundle sends a 500,000-character ASCII string, the server stores it in a table named `spike1...` (deny-all, kept afterwards), and the bundle reads it back identical. Record the rate-limit behavior of the chosen path (what the 31st call in a minute returns). The note has the five headings of the spike protocol plus three recipes later tasks follow: "Transport recipe" (exact file locations and a minimal server endpoint and client call for one operation, including how an error status and code reach the browser), "Mount recipe" (how a page loads the bundle and its CSS; if (a) is chosen the importing component is named `sp/app/editor-mount.tsx`), and "Session in tests" (how a walk reaches the page). If the session is unavailable or none of (a) to (d) works, write the note with Result "no save path" and finish the task as done: there is no fallback, and the gate (P0-15) decides.
**Acceptance tests:** None (a spike). Required written outcome: `docs/spikes/1-browser-server.md` with Question, What was tried, Result, Decision, Fallback taken, and the three recipes.
**Out of scope:** Any real document code; `sf env set`; leaving anything under `sp/app/spike/` after the last publish.
**Verification:** `kukulu_verify`; `npm run space:status` shows the last publish live; `ls sp/app/spike` fails.
**Depends on:** P0-03

### P0-07: Spike S2: large text

**Goal:** Measure how much text a column, a request and one call can carry, and decide the save protocol.
**Files touched:** `docs/spikes/2-large-text.md`, `sp/schema.ts`, `sp/app/spike/`
**Design constraints:** SPEC 9 item 2 and the spike, publish and session protocols. Use the transport S1 chose (read `docs/spikes/1-browser-server.md`); if that note is missing or reports no save path, use a bound form and say so. Measure: the largest `f.text()` value stored and returned intact (try 64 KB, 256 KB, 1 MB, 2 MB, 4 MB of ASCII); the largest payload the save path accepts; whether `.length` and `.slice` on the server count ASCII characters as the browser does; whether several writes in one call are atomic (write row A, throw, look for A). Tables are named `spike2...` and stay. Decide and record under "Save protocol" exactly one of: `single` (one call carries a `body.maxBytes` body) or `parts` (the client sends parts to `bodies.appendPart` under a pending `bodyKey` and a final `commit` performs the checks and the flip), with the part size to use. Record under "Atomicity" whether the flip-last order is required (it is kept either way). If a 2 MB body cannot be stored and read back by any of these, write Result "2 MB not storable" and finish as done; the gate decides.
**Acceptance tests:** None (a spike). Required written outcome: `docs/spikes/2-large-text.md` with the five headings, the measured limits as a table, "Save protocol" and "Atomicity".
**Out of scope:** Changing `sp/lib/config.ts` (P0-16 does); real save code.
**Verification:** `kukulu_verify`; `ls sp/app/spike` fails.
**Depends on:** none

### P0-08: Spike S3: image bytes

**Goal:** Decide where image bytes live and how they travel from the browser.
**Files touched:** `docs/spikes/3-image-bytes.md`, `sp/schema.ts`, `sp/app/spike/`
**Design constraints:** SPEC 9 item 3 and the spike, publish and session protocols. Test whether server code in a running app can write and then read a private Storage object, and how bytes arrive from the browser on the S1 transport (multipart, base64 in JSON, or other). Never create a public object. Decide and record under "Image recipe" exactly one of: `storage` (with the server calls to write and read, and what `images.storageRef` holds) or `rows` (base64 text in `imageChunks`, with `image.maxBytes` 1000000). Also record how a route returns bytes with a content type, for `/api/img/[id]/`. Any spike table is named `spike3...` and stays. Without a session, or if Storage cannot be proven within the time box, take the fallback `rows` and say so.
**Acceptance tests:** None (a spike). Required written outcome: `docs/spikes/3-image-bytes.md` with the five headings and "Image recipe".
**Out of scope:** `sp/data/images.ts`; changing config (P0-16 does).
**Verification:** `kukulu_verify`; `ls sp/app/spike` fails.
**Depends on:** none

### P0-09: Spike S7: static files and fonts

**Goal:** Find how a Space serves the bundle, the worker, a large binary and font files beside a SpacePress app, and make the client build put them there.
**Files touched:** `docs/spikes/7-static-files.md`, `tools/build-client.mjs`, `sp/app/spike/`
**Design constraints:** SPEC 9 item 7 and the spike, publish and session protocols. Publish four probe files (a script, a file that stands in for a worker, a 30 MB binary of zeros, a `.woff2` copied from any installed package) and record for each its URL, status, content type and cache headers, read with the session. Fallback when the platform serves no static files: a route that returns each file's bytes; say what size that route can return. Record under "Static recipe" the directory the files must be copied to and the URL prefix they are served from. Then change `tools/build-client.mjs` permanently so that, after building into `dist/client/`, it copies the published files to that directory; if that directory holds generated files, add it to `.gitignore` in this commit and list `.gitignore` under Interpretation. Remove the probe files and `sp/app/spike/` before the last publish.
**Acceptance tests:** None (a spike). Required written outcome: `docs/spikes/7-static-files.md` with the five headings, the per-file table and "Static recipe".
**Out of scope:** Real fonts (P4-06), the real worker (P7-02).
**Verification:** `kukulu_verify`; `npm run build:client` exits 0; `ls sp/app/spike` fails.
**Depends on:** P0-03

### P0-10: Spike S4: the converter

**Goal:** Decide whether the official pandoc WebAssembly build can convert `.docx` in a Web Worker served from the Space.
**Files touched:** `docs/spikes/4-converter.md`, `tools/harness/spike4/`
**Design constraints:** SPEC 9 item 4 and the spike protocol. On the harness first: load `pandoc-wasm` (the official 3.9 binary; GPL-2.0-or-later, allowed by rule 24) in a Web Worker and run one `.docx` to HTML to `.docx` round trip on a small file with a heading, a list, a table and a footnote. Record the binary's size on the wire (compressed and not), the time to first conversion, peak memory, and whether the round trip kept the four structures. Then, if the session is available and `docs/spikes/7-static-files.md` gives a static recipe, serve the worker and binary from the Space once and record the same numbers there. Decide and record under "Converter choice" exactly one of `pandoc` or `mammoth+docx` (the fallback: `mammoth` for import, the `docx` package for export), with the package names and versions to install. Everything under `tools/harness/spike4/` and every dependency this task installs is removed before the commit; `package.json` and the lockfile end unchanged.
**Acceptance tests:** None (a spike). Required written outcome: `docs/spikes/4-converter.md` with the five headings, the measurements and "Converter choice".
**Out of scope:** `client/convert/`; any Tiptap paid package (rule 23); any CDN (rule 19).
**Verification:** `kukulu_verify`; `git status --short package.json package-lock.json` prints nothing; `ls tools/harness/spike4` fails.
**Depends on:** P0-04

### P0-11: Spike S5: print

**Goal:** Check that the print CSS of SPEC 6.5 makes Chromium print exactly the pages it is given, and decide the Firefox notice.
**Files touched:** `docs/spikes/5-print.md`, `tools/harness/spike5/`
**Design constraints:** SPEC 9 item 5, SPEC 6.5 "Print" and "Browsers", and the spike protocol. No publish is needed. Build a three-page test page on the harness: `@page { size: letter portrait; margin: 0 }`, three blocks sized by hand to the Letter page with `break-after: page`, each with distinct first and last words. In Chromium produce a PDF with `page.pdf({ preferCSSPageSize: true })` and record the page count and whether each page starts and ends on its own words. Repeat for A4. Try Firefox only if Playwright's Firefox is already installed; headless Firefox cannot write a PDF, so the expected record is "Firefox: not measurable here" and the fallback is taken: the print action in Firefox shows "For exact pages, print from a Chromium-based browser" and proceeds. Record under "Print recipe" the exact CSS that worked and the way the PDF text was read per page (the Phase 4 fidelity test reuses it; name the package and version). Remove `tools/harness/spike5/` and any dependency installed here before the commit.
**Acceptance tests:** None (a spike). Required written outcome: `docs/spikes/5-print.md` with the five headings and "Print recipe".
**Out of scope:** `client/platform/print.ts` (P4-15).
**Verification:** `kukulu_verify`; `ls tools/harness/spike5` fails.
**Depends on:** P0-04

### P0-12: Spike S6: compiler memory

**Goal:** Measure the compiler's memory with the policy function as specified and one stub data module per aggregate, and fix the shape of `can` and `factsFor` for every later task.
**Files touched:** `docs/spikes/6-compiler-memory.md`, `sp/app/spike/`
**Design constraints:** SPEC 9 item 6, rule 16, `docs/platform/sextant-compiler-memory.md` and the spike protocol. Under `sp/app/spike/s6/` only (throwaway): write `can` as one function of plain `if` statements over the 25 actions of SPEC 6.1 with the flat `Subject` of this plan's Decisions, a `factsFor` stub, and one stub data module for each of `org`, `accounts`, `members`, `folders`, `documents`, `bodies`, `snapshots`, `grants`, `threads`, `images`, `stars`, `notifications`, `audit`, `demo`, each exporting three functions that call `can`; make them reachable from one spike page so the compiler sees them. Run `node tools/compiler-mem.mjs` and record the number. Then add a module exporting one 200,000-character ASCII string constant (the expected size of the demo bodies) and record the number again. If either is above 3300 MB, restructure (the memory note says how) until it is under, and record what changed. One publish may confirm the hosted build accepts the shape. Record under "Policy shape" the final skeleton of `can`, `Subject` and `factsFor` verbatim, and under "Large literals" whether a 200 KB literal module is affordable and, if not, the largest size that is. Remove `sp/app/spike/` before the commit.
**Acceptance tests:** None (a spike). Required written outcome: `docs/spikes/6-compiler-memory.md` with the five headings, both measurements, "Policy shape" and "Large literals".
**Out of scope:** `sp/lib/policy.ts` itself (P1-02, P1-03); real data modules.
**Verification:** `kukulu_verify`; `node tools/compiler-mem.mjs`; `ls sp/app/spike` fails.
**Depends on:** P0-02

### P0-13: Spike S8: paged editing

**Goal:** Choose the layer that draws page decorations and feeds measurements to our `paginate`: a community Tiptap 3 extension or our own plugin.
**Files touched:** `docs/spikes/8-paged-editing.md`, `tools/harness/spike8/`
**Design constraints:** SPEC 9 item 8, SPEC 6.5 and the spike protocol. No publish. Under `tools/harness/spike8/` (throwaway): a Tiptap 3 editor (`@tiptap/core`, `@tiptap/starter-kit`) on a Letter sheet with a generated 50-page document of plain paragraphs and headings. Try `tiptap-pagination-plus` (its Tiptap 3 tag) and then `tiptap-community-pages`. For each record: whether a paragraph can split across pages; the time from a keystroke in the middle of the document to the finished repagination, as the median of 20 keystrokes, against `config.paging.budgetMs`; and whether the first three checks of the fidelity test hold (the editor's page count and the first and last eight words of every page equal those of the PDF from `page.pdf({ preferCSSPageSize: true })`). Check each candidate's license against rule 24 and that it pulls in no `@tiptap-pro` package (rule 23). Decide and record under "Pagination engine" exactly one of: a named package and version; `own-line` (our own decoration plugin that splits paragraphs between lines); or the fallback `own-block` (our own plugin that breaks only between blocks, the widow and orphan rule of `paginate` then unused). Record how the chosen layer creates a gap inside a paragraph, since P4-08 builds on it. Remove `tools/harness/spike8/` and every dependency installed here before the commit; `package.json` and the lockfile end unchanged.
**Acceptance tests:** None (a spike). Required written outcome: `docs/spikes/8-paged-editing.md` with the five headings, the per-candidate table and "Pagination engine".
**Out of scope:** `client/lib/paging.ts` and the real plugin (Phase 4).
**Verification:** `kukulu_verify`; `git status --short package.json package-lock.json` prints nothing; `ls tools/harness/spike8` fails.
**Depends on:** P0-04

### P0-14: Spike digest

**Goal:** Write the one page every later task reads for platform mechanics.
**Files touched:** `docs/spikes/README.md`
**Design constraints:** SPEC 8 Phase 0. Read every `docs/spikes/<n>-*.md` that exists and `docs/platform/sextant-digest.md`. For each of the eight spikes write one section: the decision in one sentence, then for each point whether it confirms, extends or replaces the Sextant digest. For a spike whose note is missing, write "NOT RUN" and state the SPEC 9 fallback as taken (S1 has none: write "NO SAVE PATH"). Copy in verbatim, under these exact headings so later tasks can find them: "Transport recipe", "Mount recipe", "Save protocol", "Image recipe", "Static recipe", "Converter choice", "Print recipe", "Policy shape", "Large literals", "Pagination engine". End with "Spike tables", listing every `spike<n>...` table left in `sp/schema.ts` for the operator to drop. Carry over from the Sextant digest every rule SPEC 9 lists under "Known from Sextant's flight" that no spike replaced.
**Acceptance tests:** None (a document). Acceptance: the ten headings and "Spike tables" are present.
**Out of scope:** Changing code or config.
**Verification:** `kukulu_verify`; `grep -c "^## " docs/spikes/README.md` is at least 9.
**Depends on:** none

### P0-15: Gate

**Goal:** Stop the flight if the two unknowns it cannot work around went the wrong way.
**Files touched:** `docs/spikes/gate.md`
**Design constraints:** SPEC 8 Phase 0 "Gate". Read the digest. If the S1 section says "NO SAVE PATH", or the S1 note is missing or ends without a working transport, or the S2 section says a 2 MB body cannot be stored and read back by any of its fallbacks: write `docs/spikes/gate.md` with the verdict STOP and a one-paragraph reason, then call `kukulu_run_halt` with that paragraph's first sentence. Otherwise write `docs/spikes/gate.md` with the verdict GO, the transport chosen and the save protocol chosen, one line each.
**Acceptance tests:** None. Acceptance: `docs/spikes/gate.md` begins with `Verdict: GO` or `Verdict: STOP`.
**Out of scope:** Re-running a spike; overriding a STOP.
**Verification:** `kukulu_verify`.
**Depends on:** P0-14

### P0-16: Tune body.maxBytes and image.maxBytes from S2 and S3

**Goal:** Set the two size caps from what the spikes measured, and start the tuning record.
**Files touched:** `sp/lib/config.ts`, `docs/tuning.md`
**Design constraints:** SPEC 5 marks `body.maxBytes` (default 2000000) and `image.maxBytes` (default 5000000, or 1000000 when images are rows) as assumptions; the values live only in `sp/lib/config.ts` (rule 9). Follow the tuning protocol in CLAUDE.md. Before: the defaults. Measurement: the largest body the chosen save protocol stored and read back (digest, "Save protocol") and the image decision (digest, "Image recipe"). After: keep `body.maxBytes` unless the measured ceiling is lower, in which case set it to the ceiling rounded down to a multiple of 100000; set `image.maxBytes` to 1000000 if the recipe is `rows`, else keep it. Create `docs/tuning.md` with one table (key, before, measured, after, why) and these two rows.
**Acceptance tests:** No new test (the values are data); `tests/lib/config.test.ts` still passes.
**Out of scope:** Every other tunable.
**Verification:** `kukulu_verify`. Record before, measured and after in the commit message and the progress log.
**Depends on:** P0-02, P0-14

### P0-17: Phase 0 end: push and manual check

**Goal:** Push the branch and hand the human what only a human can check.
**Files touched:** `docs/manual-checks.md`
**Design constraints:** SPEC 8 Phase 0 and the phase end protocol in CLAUDE.md. Create `docs/manual-checks.md` with a section "Phase 0" listing: read `docs/spikes/README.md` and `docs/spikes/gate.md`; confirm the spike tables listed there are the only ones on the Space. Mark each item `NOT VERIFIED (human)`.
**Acceptance tests:** None.
**Out of scope:** Doing the check; any code.
**Verification:** `kukulu_verify`; `git push` succeeds; the log line `Manual check: NOT VERIFIED (human)` is written.
**Depends on:** none

## Phase 1 — Identity, organization, shell

### P1-01: Schema: every table, deny-all

**Goal:** Declare every table of the application in `sp/schema.ts`.
**Files touched:** `sp/schema.ts`
**Design constraints:** SPEC 5 and the data model in `docs/TDD.md` section 8, as amended by SPEC 5; rule 6 (every `table(` call's options are exactly `{ access: DENY }`); the platform protocol in CLAUDE.md for column syntax. Times are epoch seconds in integer columns ending `At`; text in a unique key is `.max(191)`; the schema is additive from here on, and the `spike<n>...` tables already in the file stay untouched. Tables: `org` (`name`, `joinCode`, `defaultGeneralAccess` select none/viewer/commenter/editor, `createdAt`); `accounts` (`userId` unique, `memberId`, `actingAsMemberId?`); `members` (`displayName`, `orgRole` admin/member/guest, `status` pending/active/deactivated, `isDemo` default false, `createdAt`; no `userId`); `folders` (`name`, `parentId?`, `ownerId`, `trashedAt?`, `createdAt`, `isDemo`); `documents` (`title`, `folderId?`, `ownerId`, `generalAccess`, `rev`, `bodyKey`, `schemaVersion`, `sizeBytes`, `wordCount`, `paper` letter/a4, `orientation` portrait/landscape, `marginTopMil`, `marginBottomMil`, `marginLeftMil`, `marginRightMil`, `headerText`, `footerKind` number_center/x_of_y_right/none, `firstPageDifferent`, `lockMemberId?`, `lockAt`, `lastEditedBy`, `lastSnapshotAt`, `isTemplate`, `updatedAt`, `createdAt`, `trashedAt?`, `isDemo`; indexes on `ownerId` and `folderId`); `bodyChunks` (`bodyKey`, `seq`, `body`; unique pair); `snapshots` (`documentId`, `rev`, `bodyKey`, `kind` auto/named/pre_restore/import, `label?`, `authorId`, `sizeBytes`, `wordCount`, `createdAt`; index on `documentId`, `createdAt`); `grants` (`targetKind` doc/folder, `targetId`, `memberId`, `role` viewer/commenter/editor, `grantedBy`, `createdAt`; unique triple); `threads` (`documentId`, `blockId`, `startOffset`, `endOffset`, `quote`, `status` open/resolved, `authorId`, `revAtCreate`, `resolvedBy?`, `resolvedAt`, `createdAt`; index on `documentId`, `status`); `comments` (`threadId`, `authorId`, `body`, `editedAt`, `deletedAt?`, `createdAt`); `images` (`documentId`, `mime`, `sizeBytes`, `storageRef`, `uploadedBy`, `createdAt`); `imageChunks` (`imageId`, `seq`, `body`) only if the digest's "Image recipe" is `rows`; `stars` (`memberId`, `documentId`; unique pair); `opens` (`memberId`, `documentId`, `openedAt`; unique pair); `notifications` (`memberId`, `kind` shared/comment/reply/resolved/ownership, `documentId`, `folderId?`, `threadId?`, `actorId`, `dedupeKey` max 191, `readAt?`, `createdAt`; unique on `memberId`, `dedupeKey`); `audit` (`actorId`, `action`, `targetKind`, `targetId`, `detail`, `createdAt`). `sp/schema.ts` imports `spacepress` only, so the 191 is written here and not read from config.
**Acceptance tests:** `tests/rules/rules.test.ts` "every table is deny-all" passes with the real tables.
**Out of scope:** Any data function; removing or renaming a spike table.
**Verification:** `kukulu_verify` (it now also runs `node tools/compiler-mem.mjs`, which must report 3300 MB or less).
**Depends on:** P0-15

### P1-02: Policy: effective role and helpers

**Goal:** Implement `effectiveRole` and the small helpers that keep every role, status and access literal inside `sp/lib/policy.ts`.
**Files touched:** `sp/lib/policy.ts`, `tests/lib/policy.test.ts`
**Design constraints:** SPEC 6.1 "sp/lib/policy.ts", rules 1, 2, 7, 13, 14, 16 and the core limits. Follow the digest's "Policy shape"; where it differs from this text the digest wins, and the difference is named under Interpretation. `effectiveRole(actor, facts): DocRole | null`: null unless the actor is `active`; `owner` when `actor.memberId === facts.ownerId`; otherwise the highest of `docGrant`, every entry of `folderGrants`, and `generalAccess`, where `generalAccess` counts only for `orgRole` `member` or `admin` and never for `guest`; rank viewer < commenter < editor < owner. Also export, each a function of plain `if` statements with no `&&`, `||` or `?:` in a `return`: `isActive(actor)`, `isAdmin(actor)`, `isGuest(actor)`, `isPendingStatus(status)`, `isDeactivatedStatus(status)`, `isActiveAdmin(orgRole, status)`, `roleRank(role)`, `roleLabel(role)` returning exactly "Owner", "Can edit", "Can comment", "Can view", `accessLabel(access)` returning "No access", "Can view", "Can comment", "Can edit", `orgRoleLabel(orgRole)` ("Admin", "Member", "Guest"), `statusLabel(status)` ("Pending", "Active", "Deactivated"), `grantsAccess(access)` (false only for none). Later tasks add helpers here instead of comparing a literal elsewhere.
**Acceptance tests:** `tests/lib/policy.test.ts`: "effectiveRole is null for pending and deactivated actors", "the owner is owner whatever the grants say", "the highest of document grant, folder grants and general access wins", "general access never applies to a guest", "a guest with a named grant gets that role", "labels read exactly as the mock", "isActiveAdmin is true only for an active admin", plus one test per remaining helper named after it.
**Out of scope:** `can`, `capsFor` (P1-03).
**Verification:** `kukulu_verify`.
**Depends on:** P0-02, P0-14

### P1-03: Policy: can and capsFor, the whole truth table

**Goal:** Implement `can` for all 25 actions and `capsFor`, with a test for every cell of the capability table.
**Files touched:** `sp/lib/policy.ts`, `tests/lib/policy.test.ts`
**Design constraints:** SPEC 6.1 and the capability table in `docs/TDD.md` section 8 ("Authorization"); rules 7, 13, 16. `can(actor, action, subject): boolean` is one function of plain `if` statements; no `return` line contains `&&`, `||` or `?:`. `Subject` is the flat record of this plan's Decisions (`doc`, `authorId`, `folderOwnerId`, `folderGrants`, `targetIsDemo`), with exported builders `orgSubject()`, `docSubject(facts)`, `authoredSubject(facts, authorId)`, `folderSubject(ownerId, grants)`, `demoSubject(isDemo)`. An actor who is not active can do nothing. With `r = effectiveRole(actor, subject.doc)`: `doc.read`, `doc.export`, `image.read` for any role; `doc.edit`, `doc.history`, `doc.restore_version` for owner and editor; `doc.comment` for owner, editor, commenter; `comment.edit_own` when the actor can `doc.comment` and `authorId` is the actor; `comment.delete_any`, `doc.share`, `doc.trash`, `doc.delete`, `lock.break` for the owner; `thread.resolve` for owner and editor, and for the thread's author when they can `doc.comment`; `doc.restore_trash` for the owner and for an active admin; `doc.transfer` for the owner and for an active admin; `doc.list_meta` for an active admin only; `org.manage` for an active admin; `member.read_list`, `doc.create`, `folder.create` for active admins and members, never guests; `folder.manage` and `folder.share` for the folder's owner; `folder.read` for the folder's owner and anyone with at least one entry in `folderGrants`; `demo.act_as` for an active admin when `targetIsDemo`. A trashed document (`facts.trashed`) allows only `doc.restore_trash`, `doc.delete`, `doc.transfer` and `doc.list_meta`. An admin with no role gets nothing else on a document. `capsFor(actor, facts): Caps` maps `read`, `edit`, `comment`, `history`, `share`, `exportDoc`, `trash`, `breakLock` to `doc.read`, `doc.edit`, `doc.comment`, `doc.history`, `doc.share`, `doc.export`, `doc.trash`, `lock.break`.
**Acceptance tests:** `tests/lib/policy.test.ts`: a table-driven block "capability table" with one case per action, per document role (owner, editor, commenter, viewer, none) and per organization role (admin, member, guest), named `<action> / <doc role> / <org role>`; "a trashed document allows only restore, delete, transfer and list_meta"; "an admin without a grant cannot read"; "a pending or deactivated actor can do nothing"; "thread.resolve for the author who can comment"; "comment.edit_own only for the author"; "folder.read by owner or grant"; "demo.act_as only for an admin and a demo target"; "capsFor mirrors can"; one test per subject builder.
**Out of scope:** Data access; any literal comparison outside this file.
**Verification:** `kukulu_verify`; `node tools/compiler-mem.mjs` is unaffected until a page imports this, so also run it after P1-11.
**Depends on:** P1-02

### P1-04: Validation

**Goal:** Implement every validator of SPEC 6.1 "sp/lib/validate.ts".
**Files touched:** `sp/lib/validate.ts`, `tests/lib/validate.test.ts`
**Design constraints:** SPEC 6.1, rules 1, 2, 9, 13, 14, 20 and the core limits. Each returns `string[]` of error codes in a fixed order, empty meaning valid; text is trimmed before length checks; limits arrive as parameters, never read here. `validateBody(body, maxBytes, schemaVersion)`: `too_large` when `body.length > maxBytes`; `not_ascii` when any character code is above 0x7E; `bad_envelope` unless the body starts with `{"schemaVersion":<schemaVersion>,"type":"doc",` and ends with `}` (a textual check; node content is never interpreted). `validateTitle(title, max)` and `validateFolderName(name, max)`: `empty`, `too_long`. `validateDisplayName(name, max)`: `empty`, `too_long`. `validateJoinCode(code, minLength, max)`: `too_short`, `too_long`. `validateComment(body, max)`: `empty`, `too_long`. `validateHeaderText(text, max)`: `too_long` (empty is valid). `validateAnchor(a, quoteMax)`: `bad_block` unless `blockId` matches `^[a-z0-9]{8,32}$`; `bad_range` unless `start` and `end` are integers with `0 <= start <= end`; `quote_too_long`. `validateRev(baseRev)`: `bad_rev` unless a non-negative integer. Also `validateFooterKind(kind)`: `bad_footer` unless one of the three kinds, tested by walking a list constant, never by comparing against the literal `"none"` (rule 7's pattern would catch it).
**Acceptance tests:** `tests/lib/validate.test.ts`: one `describe` per function with a test per code and a valid case, among them "validateBody rejects a character above 0x7E", "validateBody accepts 0x7E", "validateBody rejects a wrong schema version", "validateBody measures length in characters", "titles are trimmed before the length check", "validateAnchor rejects a short block id", "validateAnchor rejects end before start", "validateRev rejects a fraction and a negative".
**Out of scope:** Page setup validation (P3-02).
**Verification:** `kukulu_verify`.
**Depends on:** P0-02

### P1-05: Data: audit and org

**Goal:** Add the audit writer and the organization aggregate.
**Files touched:** `sp/data/audit.ts`, `sp/data/org.ts`
**Design constraints:** SPEC 6.2 and 4 ("Request flow"); rules 3, 4, 5, 7, 9, 10, 15; the platform protocol in CLAUDE.md. `audit.record(actorId, action, targetKind, targetId, detail, nowMs)` inserts one row and is the only audit writer (the rule 15 test looks for `audit.record(`). `audit.listRecent(actor, page)` needs `org.manage`. `org.find()` returns the single row or null and takes no actor (the landing page needs it before anyone is a member; a plan-added exception beside the four SPEC 6.2 lists). `org.setup(userId, orgName, displayName, joinCode, nowMs)`: throws `Conflict` if an `org` row exists; validates with `validateTitle`, `validateDisplayName`, `validateJoinCode`; creates the `org` row with `config.orgDefaults.generalAccess`, an active admin member, the `accounts` row, and an audit row. `org.adminSetJoinCode(actor, joinCode, nowMs)` and `org.adminSetDefaultAccess(actor, access, nowMs)` call `can(actor, "org.manage", orgSubject())`, throw `Forbidden` when false, and write one audit row each. Functions return plain objects and take `nowMs` last; nothing here reads a clock.
**Acceptance tests:** No unit tests (platform-only code; see Conventions). `tests/rules/rules.test.ts` "admin, manage, share and transfer functions write an audit row" passes with these functions.
**Out of scope:** Pages, actions, members beyond the first admin.
**Verification:** `kukulu_verify`.
**Depends on:** P1-01, P1-03, P1-04

### P1-06: Data: accounts and members

**Goal:** Resolve a signed-in user to a member, let a visitor join as pending, and list people.
**Files touched:** `sp/data/accounts.ts`, `sp/data/members.ts`
**Design constraints:** SPEC 6.2, 6.7 and 5 (the `accounts` table); rules 3, 4, 5, 7, 9, 10. `accounts.findByUserId(userId)` returns null or `{ memberId, actingAsMemberId, home, acting }`, where `home` and `acting` are member rows (`id`, `displayName`, `orgRole`, `status`, `isDemo`) read here, because `sp/platform/actor.ts` may import nothing from `sp/data/` except this file. `members.createPending(userId, displayName, joinCode, nowMs)`: `Invalid` unless the display name is valid and the join code equals the org's; `Conflict` if the user already has an account; creates a pending member (stored `orgRole` guest until approval) and its account. `members.get(actor, id)`, `members.listPeople(actor, page)` (needs `org.manage`; every status; `config.limits.pageSize` per page, ordered by display name lower-cased then id; each row carries the count of documents owned) and `members.listActive(actor)` (needs `member.read_list`; active people only, same order). A demo member never has an account, and no function here writes `accounts.memberId` after creation.
**Acceptance tests:** No unit tests (platform-only code). The join and list paths are walked live by P1-16.
**Out of scope:** Approval and role changes (P1-07); "View as" (P1-07, P1-08).
**Verification:** `kukulu_verify`.
**Depends on:** P1-05

### P1-07: Data: admin people functions and acting-as

**Goal:** Let an admin approve, change, deactivate and reactivate people, and start or stop acting as a demo member.
**Files touched:** `sp/data/members.ts`, `sp/lib/policy.ts`, `tests/lib/policy.test.ts`
**Design constraints:** SPEC 6.2 "Admin" and 6.7; rules 7, 10, 15. `members.adminApprove(actor, memberId, orgRole, nowMs)` (pending to active, as member or guest), `adminSetRole(actor, memberId, orgRole, nowMs)`, `adminDeactivate(actor, memberId, nowMs)`, `adminReactivate(actor, memberId, nowMs)`: each needs `org.manage` and writes one audit row. An organization always keeps at least one active admin: add the pure `wouldLeaveNoAdmin(people: { id: number; orgRole: OrgRole; status: MemberStatus }[], changedId: number, nextRole: OrgRole, nextStatus: MemberStatus): boolean` to `sp/lib/policy.ts` and throw `Invalid` with code `last_admin` when it is true. `members.startActingAs(actor, targetMemberId, nowMs)` takes the home actor, needs `can(home, "demo.act_as", demoSubject(target.isDemo))`, sets `accounts.actingAsMemberId` and writes an audit row as the home member; `members.stopActingAs(actor, nowMs)` clears it and writes an audit row. Neither ever changes `accounts.memberId`, and a demo member is never attached to an account.
**Acceptance tests:** `tests/lib/policy.test.ts`: "wouldLeaveNoAdmin is true when the last active admin is demoted", "...when the last active admin is deactivated", "...is false while another active admin remains", "a pending admin does not count".
**Out of scope:** `actor.ts`; pages.
**Verification:** `kukulu_verify`.
**Depends on:** P1-06

### P1-08: The identity door: actor.ts

**Goal:** Make `sp/platform/actor.ts` the only file that reads the signed-in user, including "View as".
**Files touched:** `sp/platform/actor.ts`
**Design constraints:** SPEC 6.7, 4 and rule 5 (`.user` and a destructured `user` appear under `sp/` only here; pages and actions pass their whole `ctx` in). Imports: `sp/lib/`, `sp/data/accounts.ts`, `spacepress*` only. Exports: `homeActor(ctx): Actor | null` (the account's own member); `optionalActor(ctx): Actor | null` and `requireActor(ctx): Actor` (throws `Forbidden` when there is none or it is not active), both of which return the demo member when `actingAsMemberId` names a demo member and `can(home, "demo.act_as", demoSubject(true))` holds, and the home member otherwise; and `visitor(ctx)`, returning `{ kind, userId, name, actor, actingName }` where `kind` is one of `"anonymous"`, `"unjoined"`, `"waiting"`, `"off"`, `"ok"` (signed out; signed in with no member; pending; deactivated; active), `name` is the platform's name for the user, and `actingName` is the demo member's display name or null. The `kind` words deliberately differ from the status literals so pages can compare them without touching rule 7. Use the status helpers from `sp/lib/policy.ts`.
**Acceptance tests:** No unit tests (platform-only code). Walked live by P1-16 ("View as" and return).
**Out of scope:** Any page; reading the user anywhere else.
**Verification:** `kukulu_verify`.
**Depends on:** P1-07

### P1-09: Actions: guard, org, members

**Goal:** Expose setup, joining and people management as throttled mutations with one error mapping.
**Files touched:** `sp/actions/guard.ts`, `sp/actions/org.ts`, `sp/actions/members.ts`
**Design constraints:** SPEC 4, rules 7, 10, 12 (every `mutation(` has its options on the same line, containing `rateLimit: config.rate.write`); the platform protocol (forms bound to mutations; `redirect()` fails inside a mutation). `guard.ts` maps domain errors once: `Forbidden` 403, `NotFound` 404, `Invalid` 422 (with its codes), `Conflict` 409 (with its code and detail); every action body runs inside it. Actions: `setupOrg`, `saveJoinCode`, `saveDefaultAccess` in `org.ts`; `join`, `approveMember`, `setMemberRole`, `deactivateMember`, `reactivateMember`, `startViewAs`, `stopViewAs` in `members.ts`. Each calls `requireActor(ctx)` (or `homeActor(ctx)` for the two "View as" actions and nothing for `setupOrg` and `join`, which pass the user id obtained from `visitor(ctx)`), takes the time from `sp/platform/clock.ts`, and calls exactly one `sp/data/` function. No member id, role or capability of the caller is accepted from the browser.
**Acceptance tests:** No unit tests (platform-only code). The constraint `mutations-throttled` must pass.
**Out of scope:** Pages.
**Verification:** `kukulu_verify`.
**Depends on:** P1-08

### P1-10: Layout, tokens and shared UI fragments

**Goal:** Build the two shells every page uses, with the mock's tokens.
**Files touched:** `sp/app/layout.tsx`, `sp/app/app.css`, `sp/app/not-found.tsx`, `sp/ui/shell.tsx`, `sp/ui/rail.tsx`, `sp/ui/topbar.tsx`, `sp/ui/notice.tsx`, `sp/ui/roleText.tsx`, `sp/ui/actingBar.tsx`, `sp/data/shell.ts`
**Design constraints:** SPEC 6.6 "Copy and visual language", `docs/mock/README.md` (tokens) and `docs/mock/Main.dc.html`, `Editor.dc.html`; rules 5, 7, 10, 11, 19. `app.css` defines the tokens as custom properties (chrome `#FFFFFF`, desk `#EEF0F2`, hairline `#E4E6EA`, ink `#16181D`, muted `#5F646D`, accent `#3D4EE8`, accent tint `#EEF0FF`, notice `#FFF8DB` with line `#EAD48A`), Geist 13 px interface type, 28 px toolbar controls, 30 px form controls, 6 px radius. `LibraryShell` is the 208 px white rail (product name "Nebula Docs", the organization name, New document, Home, Shared with me, Starred, Trash, Folders, Notifications, Admin only when the actor can `org.manage`) beside the main column with one `h1`. `DocumentShell` is the 48 px title bar (a link back to the library, breadcrumb, the title as the page's one `h1`, a slot for the save state, History and Share links shown by capability) over a full-height body. `ActingBar` reads "Viewing as <display name> (demo)" with a "Return to your account" button bound to `stopViewAs`, at the top of both shells whenever `actingName` is set. `sp/data/shell.ts` exports `railData(actor, nowMs)` returning `{ orgName, isAdmin, folders: [], sharedCount: 0, trashCount: 0, unreadCount: 0 }` for now; later tasks fill the numbers there, so `layout.tsx` is not edited again. `layout.tsx` puts `data-visitor` (the `visitor(ctx).kind`) and, while acting, `data-viewing-as` (the demo member's display name) on `<body>`; the session tool and the walks read them. Role and status are text, never color alone; no emoji; American English; every link carries the trailing slash. The not-found page is a `LibraryShell`-free page with one `h1` "Page not found" and a link to `/home/`. `sp/ui/` imports `sp/lib/` only. Do not name a CSS class starting `user` (the identity-door constraint reads `.user`).
**Acceptance tests:** No unit tests (platform-only code). Checked by eye against the mock in the Phase 1 manual check.
**Out of scope:** Fonts as files (P4-06; until then Geist falls back to the system font in the interface); any page content.
**Verification:** `kukulu_verify`.
**Depends on:** P1-09

### P1-11: Pages: landing, setup, join, waiting, empty home

**Goal:** Take a visitor from signed out to an empty library.
**Files touched:** `sp/app/page.tsx`, `sp/app/setup/page.tsx`, `sp/app/join/page.tsx`, `sp/app/home/page.tsx`
**Design constraints:** SPEC 6.3 (rows `/`, `/setup/`, `/join/`, `/home/`) and rule 8: the string `"anyone"` appears only in `sp/app/page.tsx` (and later the cron route). `/` by `visitor(ctx).kind`: anonymous, a landing page with the product name, one sentence and a link to `/__spacefast/sign-in?return=/`; unjoined, redirect to `/setup/` when `org.find()` is null, else `/join/`; waiting, a page that says an admin must approve the request; off, a page that says the account is deactivated; ok, redirect to `/home/`. `/setup/` (authenticated; 404 once an org exists): organization name, display name (prefilled with the visitor's name), join code of at least `config.join.codeMinLength` characters, bound to `setupOrg`. `/join/` (authenticated): join code and display name, bound to `join`. `/home/`: `LibraryShell` with `h1` "Home" and the empty state "No documents yet." Every page has exactly one `h1`; validation codes are shown as sentences next to the field; forms use 30 px controls with visible labels. Pages cannot read a query string.
**Acceptance tests:** No unit tests (platform-only code). Walked live by P1-16.
**Out of scope:** Document lists (Phase 2); admin.
**Verification:** `kukulu_verify`; `node tools/compiler-mem.mjs` at or under 3300 MB now that `policy.ts` is reachable from a page.
**Depends on:** P1-10

### P1-12: Admin page: people, join code, default access

**Goal:** Build `/admin/` for people and organization settings.
**Files touched:** `sp/app/admin/page.tsx`, `sp/app/admin/people/page/[n]/page.tsx`, `sp/ui/peopleTable.tsx`
**Design constraints:** SPEC 6.3 (`/admin/`, `/admin/people/page/[n]/`, both `org.manage`; anyone else gets the 404 page) and `docs/mock/Admin.dc.html` for content, built with the library shell look of SPEC 6.6 (no gray rounded cards). People table: name ("(you)" on the actor's own row), role select (Admin, Member, Guest) bound to `setMemberRole`, status as text, documents owned, and one action per row: Approve (with a member or guest choice) for pending, Deactivate for active, Reactivate for deactivated. Below it the sentence from the mock on members, guests and joining by code. Organization section: join code field ("Join code (16 characters or more)") and "New documents start as" (Private to the owner, Everyone can view, Everyone can comment), saved by `saveJoinCode` and `saveDefaultAccess`. `config.limits.pageSize` people per page with previous and next links. Labels come from the `policy.ts` label helpers; no literal role or status comparison here (rule 7).
**Acceptance tests:** No unit tests (platform-only code). Walked live by P1-16.
**Out of scope:** Counts and document recovery (P6-13); demo data (P1-14).
**Verification:** `kukulu_verify`.
**Depends on:** P1-11

### P1-13: Demo organization fixture and generator

**Goal:** Write the demo organization as data and generate the module the server loads it from.
**Files touched:** `docs/fixtures/demo-org.json`, `tools/gen-demo.mjs`, `sp/data/demoContent.ts`
**Design constraints:** SPEC 6.7 (the persona table and "The demo organization") and the six mocks. `demo-org.json` holds: `org` (name "Tidewater Supply Co.", join code "tidewater-docs-2027-q1"); `people` (Maya Lindqvist admin; Ines Halloran, Dev Okafor, Renee Marsh, Tomas Varga, Aiko Tanabe members; Priya Raman guest; Wren Tolliver guest, pending; Luis Ferreira member, deactivated), each with a stable `key`; `folders` (Planning, Planning / 2027, Policies, Letters, owned by Maya); and `documents`, one entry per demo document with `key`, title, folder, owner, general access, named grants, open and resolved thread counts and edited order: the seven of `Main.dc.html` (Q1 2027 operating plan, Supplier onboarding policy, Checkout incident review, Nov 30, Warehouse lease renewal letter, Peak season staffing memo, Returns handbook, 4th edition, Board update, November), the two of `Admin.dc.html`'s recovery list owned by Luis Ferreira (Returns carrier contract notes, Vendor scorecard template), and Holiday shipping cutoffs, owned by Dev Okafor and in the trash. The plan's access is exactly SPEC 6.7's table: general access viewer; Ines editor and Dev commenter and Priya viewer by name; Renee commenter through the folder "Planning / 2027"; the home account editor. Everything is fictional. `tools/gen-demo.mjs` reads the fixture and writes `sp/data/demoContent.ts` (generated, committed, ASCII only, header comment "generated by tools/gen-demo.mjs"), exporting the people, folders and document metadata as typed constants; document bodies are added by P8-10. Running it twice gives an identical file.
**Acceptance tests:** None (data and a generator). Acceptance: `node tools/gen-demo.mjs && git diff --exit-code sp/data/demoContent.ts` after the commit.
**Out of scope:** Document text (P8-08, P8-09); the loader (P1-14).
**Verification:** `kukulu_verify`.
**Depends on:** P1-01

### P1-14: Demo members, Load demo data and View as

**Goal:** Let an admin load the demo members and view the application as any of them.
**Files touched:** `sp/data/demo.ts`, `sp/actions/demo.ts`, `sp/app/admin/page.tsx`
**Design constraints:** SPEC 6.7. `demo.status(actor)` and `demo.load(actor, nowMs)` need `org.manage`. `demo.load` creates each person of `demoContent` who does not exist yet (matched by display name among `isDemo` members) with the fixture's role and status and `isDemo` true, and no account; it is idempotent (a second run adds nothing and changes nothing), writes one audit row per run, and returns `{ complete: boolean }`. It never touches a non-demo row. On `/admin/` add a "Demo data" section: a "Load demo data" button bound to `loadDemo`, a status line ("Demo data: not loaded", "partly loaded", "loaded"), and, once members exist, the list of demo members with a "View as" button each, bound to `startViewAs`. The acting bar from P1-10 then shows on every page. Walks rely on these exact control names.
**Acceptance tests:** No unit tests (platform-only code). Walked live by P1-16 (load twice, view as Dev Okafor, return).
**Out of scope:** Demo folders and documents (P8-11, P8-12).
**Verification:** `kukulu_verify`.
**Depends on:** P1-12, P1-13

### P1-15: Session tool: member status and View as

**Goal:** Make `npm run space:session` report who the flight's one account is inside the application.
**Files touched:** `tools/session.mjs`
**Design constraints:** SPEC 8 Phase 1 and Appendix B (tasks extend `session.mjs` as Phase 1 says and otherwise leave the starter tools as they are); the session and secrets protocols. Additive only: after the existing session check, request `/home/` with the saved state and print two more lines, `member: <anonymous|unjoined|waiting|off|ok>` and `viewing-as: <display name|none>`, read from the `data-visitor` and `data-viewing-as` attributes that `sp/app/layout.tsx` puts on `<body>` (P1-10); when the attributes are absent print `member: unknown`. Exit codes are unchanged (4 still means no session). Never print a cookie, a token or the state file.
**Acceptance tests:** None (a tool against the live Space). Acceptance: with a session, the two lines print; without one, exit 4 as before.
**Out of scope:** Opening a sign-in page; changing `tools/lib/browser.mjs`.
**Verification:** `kukulu_verify`; `npm run space:session` (record the output lines, or `Session: UNAVAILABLE (human)`).
**Depends on:** none

### P1-16: Phase 1 walk

**Goal:** Write the live walk for identity, setup, admin and "View as".
**Files touched:** `tools/walks/phase1.mjs`, `tools/lib/setup.mjs`
**Design constraints:** SPEC 6.8 "Live walk" and "Seeding"; read `tools/walk.mjs` and `tools/lib/browser.mjs` for the walk contract. `tools/lib/setup.mjs` exports `completeSetup(page)`: when `/` leads to `/setup/`, save a still of the page to `video/assets/captures/setup-before.png`, fill organization "Tidewater Supply Co.", leave the prefilled display name (or "Home Account" when empty), the join code from `docs/fixtures/demo-org.json`, submit, and save `setup-after.png`; when an organization already exists it does nothing. The first run can be seen only once, which is why the stills are taken here. Walk steps, each reported by name: complete setup; `/home/` shows one `h1`; `/admin/` lists the home account as Admin, Active; save the join code unchanged; "Load demo data" twice, the people count identical after the second; "View as" Dev Okafor shows the bar and `/admin/` is the 404 page; "Return to your account" removes the bar. Sandbox rules of SPEC 6.8 bind: never approve Wren Tolliver, always return to the home account.
**Acceptance tests:** None offline. Acceptance: `node --check tools/walks/phase1.mjs` and the walk passing live in P1-17.
**Out of scope:** Publishing.
**Verification:** `kukulu_verify`.
**Depends on:** P1-14

### P1-17: Phase 1 publish and live walk

**Goal:** Publish Phase 1 to the linked Space and walk it.
**Files touched:** `docs/publish-log.md`
**Design constraints:** SPEC 6.8. Follow the publish, session and live walk protocols in CLAUDE.md exactly: `npm run build:client`, `npm run check`, `npm run space:publish -- --message "P1-17"`, `npm run space:status`, then `node tools/walk.mjs phase1`; at most 3 publishes in this task. Fix what the hosted build or the walk finds (rule 10: the hosted build is the judge) and re-publish inside the budget. Create `docs/publish-log.md` and append one line per publish: task id, version, result, walk result.
**Acceptance tests:** The walk `phase1` passes live, or the task ends with `Session: UNAVAILABLE (human)` (not blocked), `Publish: FAILED <last error>` (blocked) or `Live walk: FAILED <steps>` (blocked).
**Out of scope:** `sf env set`, `sf access`, `sf share`, `sf delete`, `sf login`, `sf open`, and `sf publish` with `--team`, `--slug`, `--name` or `--access`.
**Verification:** `kukulu_verify`; `npm run space:status`.
**Depends on:** P1-16

### P1-18: Phase 1 end: push and manual check

**Goal:** Push the branch and list what a human must check.
**Files touched:** `docs/manual-checks.md`
**Design constraints:** SPEC 8 Phase 1 and the phase end protocol. Append a section "Phase 1": sign in as the first admin; a second real account joins with the code, is approved as a guest, and sees an empty library; the two shells match `Main.dc.html` and `Editor.dc.html` in structure. Each `NOT VERIFIED (human)`; the second-account check needs a person.
**Acceptance tests:** None.
**Out of scope:** Doing the check.
**Verification:** `kukulu_verify`; `git push` succeeds; the log line `Manual check: NOT VERIFIED (human)` is written.
**Depends on:** none

## Phase 2 — Library

### P2-01: Core: folders

**Goal:** Implement the pure folder-tree rules.
**Files touched:** `sp/lib/folders.ts`, `tests/lib/folders.test.ts`
**Design constraints:** SPEC 6.1 "sp/lib/folders.ts"; rules 1, 2, 9, 13, 14 and the core limits. `ancestors(folders: { id: number; parentId: number | null }[], id): number[]` nearest first, stopping at a missing parent and at a repeated id (a stored loop must not hang). `wouldCreateLoop(folders, childId, parentId): boolean` is true when `parentId` is `childId` or one of its descendants. `depthOf(folders, id): number`, a root folder being 1. `validateMove(folders, childId, parentId | null, maxDepth): string[]` with codes in the order `missing_parent`, `loop`, `too_deep`; `too_deep` counts the moved folder's own deepest descendant, and `maxDepth` is a parameter (rule 9). Every returned list has the stated order (rule 14).
**Acceptance tests:** `tests/lib/folders.test.ts`: "ancestors are nearest first", "ancestors stop at a missing parent", "ancestors stop on a stored loop", "moving a folder into itself is a loop", "moving a folder into its grandchild is a loop", "a root folder has depth 1", "a move that would exceed the depth is too_deep", "a subtree's depth counts against the limit", "a move to a missing parent is missing_parent", "a move to the root is valid".
**Out of scope:** Database access.
**Verification:** `kukulu_verify`.
**Depends on:** P0-02

### P2-02: Core: library ordering and trash

**Goal:** Implement list ordering, the trash clock and the two body helpers creation needs.
**Files touched:** `sp/lib/library.ts`, `sp/lib/trash.ts`, `tests/lib/library.test.ts`, `tests/lib/trash.test.ts`
**Design constraints:** SPEC 6.1 "sp/lib/library.ts" and "sp/lib/trash.ts"; rules 1, 2, 9, 13, 14 and the core limits (no `localeCompare`). `orderDocs(rows, by: "edited" | "title")`: `edited` is `updatedAt` descending then `id` descending; `title` is the lower-cased title compared with `<`, then `id` ascending; the input is not mutated. `emptyBody(schemaVersion): string` returns `{"schemaVersion":<n>,"type":"doc","content":[]}`. `bodyKeyFor(documentId, rev): string` returns `d<documentId>r<rev>`. `purgeDue(nowMs, trashedAt, keepDays): boolean` is true when `nowMs >= (trashedAt + keepDays * 86400) * 1000`. `daysLeft(nowMs, trashedAt, keepDays): number` is the whole days remaining, rounded up, never below 0. Time arrives as `nowMs`; `trashedAt` is epoch seconds.
**Acceptance tests:** `tests/lib/library.test.ts`: "edited order is newest first with id as the tie-break", "title order ignores case and breaks ties by id", "orderDocs does not mutate its input", "emptyBody passes validateBody", "bodyKeyFor is stable for a document and revision". `tests/lib/trash.test.ts`: "a document is not due one second before the limit", "it is due at the limit", "daysLeft rounds up", "daysLeft never goes below zero".
**Out of scope:** Database access.
**Verification:** `kukulu_verify`.
**Depends on:** P1-04

### P2-03: Data: folders

**Goal:** Create, rename, move, trash and read folders with policy applied.
**Files touched:** `sp/data/folders.ts`
**Design constraints:** SPEC 6.2 "Library" and 4 "Request flow"; rules 3, 4, 5, 7, 9, 10. `folders.create(actor, name, parentId, nowMs)` needs `folder.create`, and `folder.manage` on the parent when there is one; `rename(actor, id, name)`, `move(actor, id, parentId)` and `trash(actor, id, nowMs)` need `folder.manage`. `move` and `create` run `validateMove` with `config.folder.maxDepth` and throw `Invalid` with its codes; `trash` also trashes every document and subfolder inside it. `folders.get(actor, id)` returns the folder with its breadcrumb (root first) and needs `folder.read`, where the subject's `folderGrants` are the actor's own grants on the folder and its ancestors (via `ancestors`); a folder the actor cannot read is `NotFound`, never `Forbidden`. `folders.listOwned(actor)` returns the actor's own untrashed folders as a tree in name order (lower-cased, then id), for the rail; `folders.listChildren(actor, id)` the readable subfolders. Names are validated with `validateFolderName` and `config.limits.titleMax`.
**Acceptance tests:** No unit tests (platform-only code). Walked live by P2-12.
**Out of scope:** Sharing a folder (P6-04).
**Verification:** `kukulu_verify`.
**Depends on:** P2-01, P1-05

### P2-04: Data: documents — facts, create, rename, move

**Goal:** Add the document aggregate's fact loader and its first mutations.
**Files touched:** `sp/data/documents.ts`
**Design constraints:** SPEC 6.2 "Loading facts" and "Library"; rules 3, 4, 5, 7, 9, 10; the digest's "Policy shape" for `factsFor`. `documents.factsFor(actor, id)` reads the document row, the actor's grant on it, and the actor's grants on its ancestor folders (via `ancestors`, nearest first) and returns `DocFacts` plus the row; a missing document is `NotFound`. Every document function calls it once and passes the result to `can`. `documents.create(actor, title, folderId, nowMs)` needs `doc.create` (and `folder.manage` on the folder when given): inserts the row with `config.docDefaults` (Letter, portrait, 1000 mil margins, no header text, footer `number_center`, `firstPageDifferent` true), the org's `defaultGeneralAccess`, `rev` 1, `bodyKey` `bodyKeyFor(id, 1)`, `schemaVersion` `config.body.schemaVersion`, and writes one `bodyChunks` row (`seq` 0) holding `emptyBody(...)`; the title "Untitled document" when none is given. `rename(actor, id, title, nowMs)` needs `doc.edit`; `move(actor, id, folderId, nowMs)` needs `doc.trash` (the owner) and `folder.manage` on the destination. `documents.meta(actor, id)` returns title, breadcrumb, owner name, `rev` and `capsFor(...)` for the document shell and needs `doc.read`; without it the answer is `NotFound`.
**Acceptance tests:** No unit tests (platform-only code). Walked live by P2-12.
**Out of scope:** Bodies beyond the empty one (Phase 3); lists (P2-06).
**Verification:** `kukulu_verify`.
**Depends on:** P2-02, P2-03

### P2-05: Data: trash, restore, delete forever, stars, opens

**Goal:** Finish the document life cycle and the two per-member marks.
**Files touched:** `sp/data/documents.ts`, `sp/data/stars.ts`
**Design constraints:** SPEC 6.2 "Library"; rules 3, 4, 7, 10, 15. `documents.trash(actor, id, nowMs)` needs `doc.trash` and sets `trashedAt`; `restoreFromTrash(actor, id, nowMs)` needs `doc.restore_trash` (owner or an admin; when an admin who is not the owner restores, write an audit row); `deleteForever(actor, id)` needs `doc.delete` and the document to be trashed (`Invalid` code `not_trashed` otherwise) and removes the row with its chunks, snapshots, grants, threads, comments, stars, opens and images, one write at a time (no bulk writes, no `Promise.all`; rule 10). A trashed document whose `purgeDue(nowMs, trashedAt, config.trash.keepDays)` is true is treated as gone on every read, whether or not the cron ever runs. `stars.star(actor, documentId)` and `stars.unstar(actor, documentId)` need `doc.read` and are idempotent. `stars.recordOpen(actor, documentId, nowMs)` creates or updates the actor's `opens` row (kept in `stars.ts`, since SPEC's file list has no `opens` file).
**Acceptance tests:** No unit tests (platform-only code). Walked live by P2-12.
**Out of scope:** The cron (P6-08).
**Verification:** `kukulu_verify`.
**Depends on:** P2-04

### P2-06: Data: library lists

**Goal:** Produce every document list of the library with paging.
**Files touched:** `sp/data/documents.ts`
**Design constraints:** SPEC 6.2 "Library", 6.3 and this plan's decision on `/home/`; rules 3, 4, 7, 10, 14. Each list returns `{ rows, page, pages, total }` with `config.limits.pageSize` rows per page, and each row carries `id`, `title`, `location` (the folder path, or "Shared with me" when the actor does not own it), `ownerName` ("You" for the actor), `access` (the `roleLabel` of the actor's effective role), `openThreads`, `updatedAt`, `starred`. Every row is filtered through `can(actor, "doc.read", ...)`, and trashed or purge-due documents are left out. `listHome(actor, page, nowMs)`: documents the actor owns or has an `opens` row for, in `orderDocs(..., "edited")` order. `listRecent(actor, nowMs)`: the five most recently opened. `listFolder(actor, folderId, page, nowMs)`. `listShared(actor, page, nowMs)`: readable documents the actor does not own, found through the actor's document grants, folder grants (the documents of those folders and their descendants) and, for members and admins, documents whose `generalAccess` grants access. `listStarred(actor, page, nowMs)`. `listTrash(actor, page, nowMs)`: the actor's own trashed documents with `daysLeft`. Load grants and thread counts with `in` queries over the page's ids, never one query per row inside an async callback (rule 10). The platform has no `contains`; nothing here searches text.
**Acceptance tests:** No unit tests (platform-only code). Walked live by P2-12.
**Out of scope:** The title filter (browser side, P2-11).
**Verification:** `kukulu_verify`.
**Depends on:** P2-05

### P2-07: Actions: folders and documents

**Goal:** Expose the library's mutations.
**Files touched:** `sp/actions/folders.ts`, `sp/actions/documents.ts`
**Design constraints:** Rules 7, 10, 12 (`rateLimit: config.rate.write` on the `mutation(` line); every body inside `guard`. Actions: `createFolder`, `renameFolder`, `moveFolder`, `trashFolder`; `renameDocument`, `moveDocument`, `trashDocument`, `restoreDocument`, `deleteDocumentForever`, `starDocument`, `unstarDocument`. Each calls `requireActor(ctx)`, reads the time from `sp/platform/clock.ts` and calls one `sp/data/` function. Ids arrive as form fields and are parsed as integers; anything else is `Invalid`.
**Acceptance tests:** No unit tests (platform-only code). The constraint `mutations-throttled` passes.
**Out of scope:** Document creation by route (P2-09).
**Verification:** `kukulu_verify`.
**Depends on:** P2-06

### P2-08: Pages: home with the document table

**Goal:** Build `/home/` and its paging as in the mock.
**Files touched:** `sp/app/home/page.tsx`, `sp/app/home/page/[n]/page.tsx`, `sp/ui/docTable.tsx`, `sp/ui/docRow.tsx`, `sp/ui/thumbs.tsx`, `sp/app/app.css`
**Design constraints:** SPEC 6.3 (`/home/`, `/home/page/[n]/`), `docs/mock/Main.dc.html` and SPEC 6.6; rules 5, 7, 10, 11, 19. Header row: `h1` "Home", a text input "Filter by title", "Import .docx" (present but disabled until P7-07) and "New folder" (a small form bound to `createFolder`). "Recently opened": up to five placeholder sheets (a 155 by 201 px white sheet with the page edge and shadow of the mock, showing the title in Source Serif 4, and carrying `data-doc-id`) with title and edited time beneath; real thumbnails arrive in P4-19. "All documents": a dense table with 36 px rows and the columns Name, Location, Owner, Your access, Comments ("N open" or empty), Edited; each row ends with a "More" disclosure (`<details>`, no script) holding Rename, Move to folder, Star or Unstar, and Move to trash, each a form bound to its action. Under the table: "N of M. The filter matches titles; full-text search is not in this version." with previous and next links. The main column carries `data-nebula-mount="library"` and every row `data-title`, so the client can filter. The page loads the bundle per the digest's "Mount recipe".
**Acceptance tests:** No unit tests (platform-only code). Walked live by P2-12.
**Out of scope:** The filter's script (P2-11); the draft notice (P3-24).
**Verification:** `kukulu_verify`.
**Depends on:** P2-07

### P2-09: Pages: folder, new document, document placeholder

**Goal:** Add the folder page and the routes that create and open a document.
**Files touched:** `sp/app/folder/[id]/page.tsx`, `sp/app/d/new/page.tsx`, `sp/app/d/new/[folderId]/page.tsx`, `sp/app/d/[id]/page.tsx`
**Design constraints:** SPEC 6.3; rules 5, 7, 10, 11. `/folder/[id]/` (`folder.read`): breadcrumb, subfolders, the same document table, "New document" linking to `/d/new/<id>/`, and for the folder's owner Rename, Move and Move to trash. `/d/new/` and `/d/new/[folderId]/` (`doc.create`): create an untitled document and `redirect()` to `/d/<id>/` from the page (a redirect works from a page, not from a mutation). `/d/[id]/` (`doc.read`): for now the `DocumentShell` with the title and the line "The editor arrives in the next phase."; it records the open with `stars.recordOpen`. Unknown ids and forbidden reads both render the 404 page (a reader without access gets `NotFound`, never `Forbidden`).
**Acceptance tests:** No unit tests (platform-only code). Walked live by P2-12.
**Out of scope:** The editor (Phase 3).
**Verification:** `kukulu_verify`.
**Depends on:** P2-08

### P2-10: Pages: shared, starred, trash; rail folders and counts

**Goal:** Add the three filtered lists and make the rail show real folders and counts.
**Files touched:** `sp/app/shared/page.tsx`, `sp/app/starred/page.tsx`, `sp/app/trash/page.tsx`, `sp/data/shell.ts`, `sp/ui/rail.tsx`
**Design constraints:** SPEC 6.3 (`/shared/`, `/starred/`, `/trash/`, active members); `docs/mock/Main.dc.html` for the rail. Each page is a `LibraryShell` with one `h1` ("Shared with me", "Starred", "Trash") and the document table. Trash rows show "N days left" and offer Restore and Delete forever (with a confirming second form, no script). `railData` now returns the actor's folder tree (nested, indented as in the mock), the count of documents shared with the actor, and the count in the actor's trash. Each list has a one-sentence empty state.
**Acceptance tests:** No unit tests (platform-only code). Walked live by P2-12.
**Out of scope:** The notification count (P6-12).
**Verification:** `kukulu_verify`.
**Depends on:** P2-09

### P2-11: Client: title filter

**Goal:** Filter the visible document rows by title in the browser.
**Files touched:** `client/lib/titleFilter.ts`, `tests/client/titleFilter.test.ts`, `client/ui/libraryFilter.ts`, `client/main.ts`
**Design constraints:** SPEC 2 (non-goal: full-text search; "The filter matches titles in the browser"); rules 2, 11, 13, 17, 18, 19. `matchesTitle(title: string, needle: string): boolean` in `client/lib/` is pure: trimmed, case-insensitive substring; an empty needle matches everything. `client/ui/libraryFilter.ts` finds the input labeled "Filter by title" inside the `data-nebula-mount="library"` element and toggles the `hidden` attribute of rows by their `data-title`; it also updates a polite live region with "N of M shown". `client/main.ts` now dispatches on the mount kind: `library` mounts the filter; other kinds still only mark the root ready.
**Acceptance tests:** `tests/client/titleFilter.test.ts`: "an empty needle matches every title", "matching ignores case", "matching trims the needle", "a needle that is not in the title does not match".
**Out of scope:** Server-side search.
**Verification:** `kukulu_verify`; `npm run build:client`.
**Depends on:** P0-03

### P2-12: Phase 2 walk

**Goal:** Write the live walk for the library.
**Files touched:** `tools/walks/phase2.mjs`, `tools/lib/sandbox.mjs`
**Design constraints:** SPEC 6.8 "Live walk" (the sandbox is binding). `tools/lib/sandbox.mjs` exports `ensureSandbox(page)`, which finds or creates a root folder named "Flight sandbox" owned by the home account and returns its id; every later walk creates documents only inside it. Steps: every list route (`/home/`, `/shared/`, `/starred/`, `/trash/`) returns 200 with one `h1`; create a document in the sandbox, rename it, star it, find it on `/starred/`; create a subfolder and move the document into it; build a chain of folders `config.folder.maxDepth` deep and confirm one more level is refused with a sentence, not an error page; move the document to the trash, find it on `/trash/` with days left, restore it; filter `/home/` by part of its title and see only matching rows; an unknown document id renders the 404 page. Leave the sandbox tidy: trash what the walk created except the sandbox folder.
**Acceptance tests:** None offline. Acceptance: `node --check tools/walks/phase2.mjs` and the walk passing live in P2-13.
**Out of scope:** Publishing; touching any demo row.
**Verification:** `kukulu_verify`.
**Depends on:** P2-10, P2-11

### P2-13: Phase 2 publish and live walk

**Goal:** Publish Phase 2 and walk it.
**Files touched:** `docs/publish-log.md`
**Design constraints:** SPEC 6.8; the publish, session and live walk protocols in CLAUDE.md, with the message `"P2-13"` and at most 3 publishes. Run `node tools/walk.mjs phase1` and then `phase2`. Schema changes since the first publish must be additive.
**Acceptance tests:** Both walks pass live, or the task ends with one of the protocol's recorded outcomes.
**Out of scope:** The forbidden `sf` commands listed in the publish protocol.
**Verification:** `kukulu_verify`; `npm run space:status`.
**Depends on:** P2-12

### P2-14: Phase 2 end: push and manual check

**Goal:** Push the branch and list what a human must check.
**Files touched:** `docs/manual-checks.md`
**Design constraints:** SPEC 8 Phase 2 and the phase end protocol. Append "Phase 2": `/home/` matches `Main.dc.html` in structure (rail, recently opened, the dense table); a document moved into a folder nine levels deep is refused; the trash shows days left. Each `NOT VERIFIED (human)`.
**Acceptance tests:** None.
**Out of scope:** Doing the check.
**Verification:** `kukulu_verify`; `git push` succeeds; the log line `Manual check: NOT VERIFIED (human)` is written.
**Depends on:** none

## Phase 3 — Editor and saving

### P3-01: Client toolchain: dependencies, production build, harness test runner, license check

**Goal:** Install the editor's dependencies and make `npm run build:client`, `npm run test:editor` and `node tools/licenses.mjs` real.
**Files touched:** `package.json`, `package-lock.json`, `tools/build-client.mjs`, `tools/test-editor.mjs`, `tools/licenses.mjs`, `tests/editor/playwright.config.ts`, `tests/editor/harness.spec.ts`, `client/ui/editor.css`, `client/main.ts`
**Design constraints:** SPEC 7 ("Added by the task named") and 4; rules 19, 23, 24. Add as `dependencies`: `@tiptap/core`, `@tiptap/pm` and the open-source Tiptap 3 extension packages that provide the nodes and marks of SPEC 6.4 (paragraph, heading, blockquote, code block, the three lists, table, image, horizontal rule, hard break, bold, italic, underline, strike, subscript, superscript, code, link, undo and redo, text alignment). Nothing from `@tiptap-pro`, nothing hosted, no CDN. `tools/build-client.mjs`: production mode (minified, no source maps in the published files), `client/main.ts` to `nebula-editor.js`, the CSS it imports to `nebula-editor.css` (start `client/ui/editor.css` and import it from `client/main.ts`), then the copy step to the location the digest's "Static recipe" names (P0-09 normally added it; add it here if it is missing, and if the recipe is the fallback route, say so under Interpretation and leave the route to the first publish task that needs it). `tools/test-editor.mjs` (script `"test:editor"`): runs the client build, starts `tools/harness/serve.mjs` on an ephemeral port, runs `npx playwright test -c tests/editor/playwright.config.ts` with the harness URL in `HARNESS_URL`, stops the server, and exits with Playwright's code; headless Chromium only; a fixed port is never used, because two worktrees may run this at once. `tools/licenses.mjs`: for every production dependency in the lockfile, read its `license` and exit 1, naming the package, unless it is one of MIT, ISC, BSD-2-Clause, BSD-3-Clause, Apache-2.0, MPL-2.0, OFL-1.1, GPL-2.0-or-later, GPL-3.0-or-later (an SPDX `OR` expression passes when one side is allowed). From this task `docs/kukulu.json` runs `npm run test:editor` for `client/` and `node tools/licenses.mjs` for `package.json`.
**Acceptance tests:** `tests/editor/harness.spec.ts`: "the harness serves the bundle and marks the root ready".
**Out of scope:** Any editor behavior; fonts (P4-06); the converter (P7-01).
**Verification:** `kukulu_verify`; `npm run test:editor`; `node tools/licenses.mjs`.
**Depends on:** P0-04

### P3-02: Core: page setup

**Goal:** Implement page geometry, the only source of page and margin sizes.
**Files touched:** `sp/lib/pagesetup.ts`, `tests/lib/pagesetup.test.ts`
**Design constraints:** SPEC 6.1 "sp/lib/pagesetup.ts" and rule 22; rules 1, 2, 9, 13, 14 and the core limits. The file imports nothing but `./types` (the client imports it under rule 17). `PageSetup` exactly as SPEC writes it. `pageBox(setup, dpi)`: Letter is 8500 by 11000 mil and A4 is 8268 by 11693 mil; landscape swaps width and height; every pixel value is `Math.round(mil * dpi / 1000)`; `textWidthPx` and `textHeightPx` are the page minus the two margins, computed from the rounded pixel values. `validatePageSetup(setup, marginMinMil, textMinMil): string[]` with codes in the order `margin_too_small` (any margin below the minimum), `text_too_narrow`, `text_too_short` (text width or height in mil below the minimum). `dpi` and the minimums are parameters; tests read them from `config`, never as literals (rule 9).
**Acceptance tests:** `tests/lib/pagesetup.test.ts`: "Letter portrait is 816 by 1056 with a 624 by 864 text box", "A4 portrait is 794 by 1123", "landscape swaps width and height", "margins round per side", "a margin under the minimum is margin_too_small", "wide side margins are text_too_narrow", "tall margins are text_too_short", "the default setup is valid".
**Out of scope:** Storing the setup (P4-13).
**Verification:** `kukulu_verify`.
**Depends on:** P0-02

### P3-03: Shared types for the editor

**Goal:** Declare, once, the types both the server and the client use for a document head.
**Files touched:** `sp/lib/types.ts`
**Design constraints:** SPEC 6.1, 6.2 "Reading" and 6.4 "Capabilities"; rule 17 (the client imports `sp/lib/types.ts`). This is shared wiring: no streamed task edits this file, so declare everything Phases 3 to 6 need now. Add: `FooterKind = "number_center" | "x_of_y_right" | "none"`; `DocSetup = { page: PageSetup; headerText: string; footerKind: FooterKind; firstPageDifferent: boolean }` (import the type from `./pagesetup`); `LockState = "free" | "mine" | "held" | "expired"`; `LockView = { state: LockState; holderName: string }`; `Anchor = { blockId: string; start: number; end: number; quote: string }`; `AnchorUpdate = { threadId: number; start: number; end: number }`; `CommentView = { id: number; authorName: string; body: string; createdAt: number; edited: boolean; deleted: boolean; mine: boolean; canDelete: boolean }`; `ThreadView = { id: number; anchor: Anchor; open: boolean; authorName: string; createdAt: number; canResolve: boolean; comments: CommentView[] }`; `Head = { body: string; rev: number; title: string; caps: Caps; setup: DocSetup; lock: LockView; threads: ThreadView[] }`; `StaleDetail = { headRev: number; editorName: string }`; `VersionRow = { rev: number; kind: string; label: string; authorName: string; wordCount: number; createdAt: number; current: boolean }`. The per-viewer booleans (`mine`, `canDelete`, `canResolve`) exist because the client never decides access (rule 7). Types only: no function, so no test file is required.
**Acceptance tests:** None (types only). `npm run typecheck` passes.
**Out of scope:** Any function.
**Verification:** `kukulu_verify`.
**Depends on:** P3-02

### P3-04: Server seam: client/platform/server.ts and the in-memory server

**Goal:** Fix the one interface through which the client reaches the server, and give the harness an in-memory implementation of it.
**Files touched:** `client/platform/server.ts`, `tools/harness/memoryServer.ts`, `tools/harness/harness.ts`, `tests/editor/server.spec.ts`
**Design constraints:** SPEC 4 ("only `client/platform/server.ts` talks to the server", "The harness") and 6.2; rules 3, 11, 17, 18, 19. Shared wiring: no streamed task edits `client/platform/server.ts`. Export `type Server` with: `readHead(docId): Promise<Head>`; `save(docId, body, baseRev, wordCount, anchors: AnchorUpdate[]): Promise<{ rev: number }>`; `acquireLock(docId)`, `heartbeat(docId)`, `breakLock(docId)`, each `Promise<LockView>`; `releaseLock(docId): Promise<void>`; `rename(docId, title): Promise<void>`; `createDocument(title, folderId: number | null): Promise<{ id: number }>`; `putImage(docId, mime, bytes: Uint8Array): Promise<{ imageId: number }>`; `imageUrl(imageId): string`. Export `class ServerError` with `status`, `code` (for example `stale`, `no_lock`, `too_large`, `forbidden`, `not_found`, `network`), `codes: string[]` and `detail: StaleDetail | null`; every method rejects with it and nothing else. Export `getServer()` and `setServer(server)`; until P3-30 the default server rejects every call with code `not_wired`. `tools/harness/memoryServer.ts` implements `Server` over in-memory maps with the server's own rules for `save` (lock must be held by the caller, `baseRev` must equal the head, `rev + 1`, body validated as ASCII with the envelope) and a fault API on `window.nebulaHarness` (`failNext(method, code)`, `setHead(docId, head)`, `setLockHolder(docId, name)`, `calls()`), so tests can force `stale`, `no_lock` and network failures. `harness.ts` installs it with `setServer` before mounting and exposes `window.nebulaHarness`.
**Acceptance tests:** `tests/editor/server.spec.ts`: "the in-memory server saves and returns the next revision", "a stale baseRev is refused with the head revision and editor name", "a save without the lock is refused as no_lock", "failNext makes exactly one call fail".
**Out of scope:** The real transport (P3-30); threads, setup, snapshots and import methods (added by later wiring tasks).
**Verification:** `kukulu_verify`; `npm run test:editor`.
**Depends on:** P3-01, P3-03

### P3-05: Document schema: text blocks and marks

**Goal:** Define the first part of the document schema and a minimal editor that renders it on the harness.
**Files touched:** `client/editor/schema.ts`, `client/editor/editor.ts`, `client/lib/links.ts`, `tests/client/links.test.ts`, `client/main.ts`, `tools/harness/harness.ts`, `tests/editor/schema-text.spec.ts`
**Design constraints:** SPEC 6.4 "Schema" and "Links"; rules 11, 17, 21, 23. Shared wiring: `client/editor/schema.ts` is edited only by P3-05 to P3-07. Nodes here: `doc` (content: an optional `title`, then one or more blocks), `title`, `heading` (levels 1 to 4), `paragraph`, `blockquote`, `codeBlock`, `horizontalRule`, `pageBreak` (a block atom; the only pagination-related node, and there is no page node and no raw HTML node), `hardBreak`, `text`. Marks: `bold`, `italic`, `underline`, `strike`, `subscript`, `superscript`, `code`, `link` (`href`). Every block node has an `id` attribute (default null; P3-18 fills it), kept in the DOM as `data-id`; text blocks have `align` (`left`, `center`, `right`, `justify`; default `left`). The `doc` node has attributes `bodyFont` and `bodySizePt` defaulting to `config.docDefaults`. `client/lib/links.ts` exports the pure `safeHref(href: string): string | null`, which returns the trimmed href only when its scheme is `http:`, `https:` or `mailto:`; the link mark drops anything else on input, paste and parse. `client/editor/editor.ts` exports `createEditor(element, options)` returning the Tiptap editor built from this schema with `@tiptap/core` directly (no React); `client/main.ts` `mount` now returns a handle `{ editor }` for the `editor` kind, and the harness puts it on `window.nebulaHarness.editor`.
**Acceptance tests:** `tests/client/links.test.ts`: "http, https and mailto pass", "javascript and data are dropped", "the href is trimmed", "a relative href is dropped". `tests/editor/schema-text.spec.ts`: "every text block type round-trips through JSON", "every mark round-trips", "a pasted link with a javascript href loses the link", "the schema has no page node", "pageBreak is an atom".
**Out of scope:** Lists, tables, images, footnotes; ids; toolbar.
**Verification:** `kukulu_verify`; `npm run test:editor`.
**Depends on:** P3-04

### P3-06: Document schema: lists and tables

**Goal:** Add lists and tables to the schema.
**Files touched:** `client/editor/schema.ts`, `tests/editor/schema-lists-tables.spec.ts`
**Design constraints:** SPEC 6.4 "Schema"; rules 11, 21, 23. Nodes: `bulletList`, `orderedList`, `taskList`, `listItem`, `taskItem` (`checked`), with nesting to any depth; `table`, `tableRow`, `tableHeader`, `tableCell`, with `colspan` and `rowspan` on cells (merged cells arrive through `.docx` import in Phase 7). Each is a block node with the `id` attribute. Use the open-source Tiptap list and table extensions, configured to our node names. Tab and Shift+Tab indent and outdent a list item; Tab in a table moves to the next cell.
**Acceptance tests:** `tests/editor/schema-lists-tables.spec.ts`: "bulleted, numbered and check lists round-trip with nesting", "Tab nests a list item and Shift+Tab lifts it", "a table with a header row round-trips", "merged cells keep colspan and rowspan", "a checked task item stays checked".
**Out of scope:** Toolbar controls (P3-21).
**Verification:** `kukulu_verify`; `npm run test:editor`.
**Depends on:** P3-05

### P3-07: Document schema: images and footnotes

**Goal:** Add images and footnotes to the schema.
**Files touched:** `client/editor/schema.ts`, `client/editor/footnotes.ts`, `tests/editor/schema-footnotes.spec.ts`
**Design constraints:** SPEC 6.4 "Schema"; rules 11, 21. `image` is a block atom with `imageId`, `alt`, `widthPx`; its `src` is never stored, only derived from `imageId` through `getServer().imageUrl(...)`. `footnoteRef` is an inline atom with `noteId`; `footnotes` is one container at the end of the document (the `doc` content becomes: optional `title`, blocks, optional `footnotes`) holding `footnote` nodes (`noteId`, block content of paragraphs). `client/editor/footnotes.ts` keeps them consistent in one appended transaction: inserting a reference creates its footnote (and the container if absent); deleting a reference deletes its footnote; footnotes are ordered as their references appear; the container is removed when empty; displayed numbers are derived from order, never stored. With this task the schema is `schemaVersion` 1 (`config.body.schemaVersion`) and complete.
**Acceptance tests:** `tests/editor/schema-footnotes.spec.ts`: "an image round-trips with imageId, alt and widthPx", "inserting a footnote creates the container and one note", "deleting the reference deletes the note", "notes are renumbered in reference order", "the container disappears with the last note", "undo restores a deleted reference and its note together".
**Out of scope:** Uploading images (P3-29); placing footnotes at the page foot (P4-10).
**Verification:** `kukulu_verify`; `npm run test:editor`.
**Depends on:** P3-06

### P3-08: Core: chunks and locks

**Goal:** Implement body chunking and the advisory lock's state rules.
**Files touched:** `sp/lib/chunks.ts`, `sp/lib/locks.ts`, `tests/lib/chunks.test.ts`, `tests/lib/locks.test.ts`
**Design constraints:** SPEC 6.1 "sp/lib/chunks.ts" and "sp/lib/locks.ts"; rules 1, 2, 9, 13, 14, 20 and the core limits. `splitBody(body, chunkChars): string[]`: consecutive slices, the last may be shorter, an empty body gives one empty chunk. `joinBody(chunks: { seq: number; body: string }[]): string`: sorted by `seq` (the input is not mutated), throws `Invalid` with code `chunk_gap` on a gap or when the first `seq` is not 0. `lockState(nowMs, lockMemberId, lockAt, actorId, ttlMs)`: `free` when there is no holder; `expired` when `nowMs - lockAt * 1000 >= ttlMs`; else `mine` or `held` by whether the holder is the actor. `mayAcquire(state, canBreak)`: true for `free`, `mine` and `expired`, true for `held` only when `canBreak`.
**Acceptance tests:** `tests/lib/chunks.test.ts`: "split then join returns the body", "an empty body is one empty chunk", "a body of exactly chunkChars is one chunk", "join sorts by seq", "join throws on a gap". `tests/lib/locks.test.ts`: "no holder is free", "my own live lock is mine", "another person's live lock is held", "a lock at the ttl is expired", "held may be acquired only with canBreak".
**Out of scope:** Database access.
**Verification:** `kukulu_verify`.
**Depends on:** P0-02
**Stream:** server

### P3-09: Core: versions

**Goal:** Implement the snapshot schedule and pruning rules.
**Files touched:** `sp/lib/versions.ts`, `tests/lib/versions.test.ts`
**Design constraints:** SPEC 6.1 "sp/lib/versions.ts"; rules 1, 2, 9, 13, 14 and the core limits. `snapshotReason(nowMs, lastSnapshotAt, lastEditedBy, savingMemberId, minIntervalMs)`: `author_change` when the saver differs from `lastEditedBy` and a previous editor exists (`lastEditedBy` is not 0); else `interval` when `nowMs - lastSnapshotAt * 1000 >= minIntervalMs`; else `none`. `pruneAuto(snaps: { id: number; kind: string; createdAt: number }[], keep): number[]`: the ids of `auto` snapshots beyond the newest `keep` (newest by `createdAt`, then `id`), returned oldest first; never an id of another kind.
**Acceptance tests:** `tests/lib/versions.test.ts`: "a different saver is author_change", "the first save by anyone is not author_change", "the same saver after the interval is interval", "the same saver inside the interval is none", "pruneAuto keeps the newest keep automatic snapshots", "pruneAuto never returns a named, pre_restore or import snapshot", "pruneAuto returns oldest first", "the 201st automatic snapshot removes exactly the oldest automatic one" (with `keep` read from config).
**Out of scope:** Database access.
**Verification:** `kukulu_verify`.
**Depends on:** P0-02
**Stream:** server

### P3-10: Data: reading the head

**Goal:** Read a document's current body, setup, lock and capabilities in one call.
**Files touched:** `sp/data/bodies.ts`
**Design constraints:** SPEC 6.2 "Reading"; rules 3, 4, 5, 7, 9, 10. `bodies.readHead(actor, id, nowMs): Head` (the type of P3-03): `factsFor`, then `can(doc.read)` or `NotFound`; reads the chunks under the document's `bodyKey` in `seq` order and joins them with `joinBody`; `caps` from `capsFor`; `setup` from the typed columns; `lock` as `{ state: lockState(nowMs, lockMemberId, lockAt, actor.memberId, config.lock.ttlMs), holderName }`, with an empty `holderName` when free or expired (an expired lock is treated as free on read whether or not the cron ran); `threads` is `[]` until P6-06. Internal helpers `readChunks(bodyKey)`, `writeChunks(bodyKey, body)` (one row per `splitBody(body, config.body.chunkChars)` slice, written in order, after deleting any rows already under that key) and `deleteChunks(bodyKey)` live here, are not exported beyond `sp/data/`, and write one row at a time (no bulk writes, no `Promise.all`).
**Acceptance tests:** No unit tests (platform-only code). Walked live by P3-31.
**Out of scope:** Saving (P3-11).
**Verification:** `kukulu_verify`.
**Depends on:** P3-08, P3-03, P2-04
**Stream:** server

### P3-11: Data: bodies.save

**Goal:** Save a body with optimistic concurrency, in the exact order SPEC gives.
**Files touched:** `sp/data/bodies.ts`
**Design constraints:** SPEC 6.2 "Saving", rule 20 and the digest's "Save protocol" and "Atomicity"; rules 3, 4, 7, 9, 10. `bodies.save(actor, id, body, baseRev, wordCount, anchors, nowMs): { rev: number }`, in this order: (1) `can(doc.edit)` or `Forbidden`; (2) `validateBody(body, config.body.maxBytes, config.body.schemaVersion)` and `validateRev(baseRev)`, `Invalid` with the codes; (3) `lockState(...)` must be `mine`, else `Conflict` with code `no_lock`; (4) `baseRev === documents.rev`, else `Conflict` with code `stale` and detail `{ headRev, editorName }` (the last editor's display name), after writing an audit row `doc.conflict`; (5) write the chunks under the new key `bodyKeyFor(id, rev + 1)`; (6) if `snapshotReason(nowMs, lastSnapshotAt, lastEditedBy, actor.memberId, config.snapshot.minIntervalMs)` is not `none`, insert a `snapshots` row of kind `auto` pointing at the old `bodyKey` (with the old `rev`, size, word count and `lastEditedBy` as author), else delete the old chunks; (7) update the `documents` row last: `bodyKey`, `rev + 1`, `sizeBytes` (`body.length`, which is bytes because bodies are ASCII), `wordCount`, `lastEditedBy`, `updatedAt`, `lastSnapshotAt` when a snapshot was taken, `lockAt`; (8) write an audit row `doc.save`; (9) `anchors` are validated as `AnchorUpdate[]` and otherwise ignored until P6-07 applies them. A torn write therefore leaves the old body intact. If the digest's "Save protocol" is `parts`, also export `bodies.appendPart(actor, id, baseRev, seq, part, nowMs)` (checks 1 and 3, writes one chunk under the pending key) and `bodies.commit(actor, id, baseRev, wordCount, anchors, nowMs)` (reads the pending chunks back and performs steps 2 to 9); if it is `single`, do not add them.
**Acceptance tests:** No unit tests (platform-only code); every rule it applies is tested in `sp/lib/`. Walked live by P3-31 (save, reload, forced stale).
**Out of scope:** Pruning (P5-02); applying anchors (P6-07).
**Verification:** `kukulu_verify`.
**Depends on:** P3-10, P3-09
**Stream:** server

### P3-12: Data: locks

**Goal:** Acquire, keep, release and break the advisory editing lock.
**Files touched:** `sp/data/documents.ts`
**Design constraints:** SPEC 6.2 "Locks" and 6.4 "Lock"; rules 3, 4, 7, 10. `documents.acquireLock(actor, id, nowMs)`, `heartbeat(actor, id, nowMs)`, `releaseLock(actor, id, nowMs)`, `breakLock(actor, id, nowMs)`, each returning `LockView`. `acquireLock` needs `doc.edit` and `mayAcquire(state, false)`; when the lock is held by another person it changes nothing and returns `{ state: "held", holderName }` (acquiring never blocks reading, and this is not an error). `heartbeat` refreshes `lockAt` only when the state is `mine`, and otherwise returns the current view. `releaseLock` clears the lock only when it is the actor's. `breakLock` needs `lock.break` (the owner) and takes the lock whatever its state, writing an audit row.
**Acceptance tests:** No unit tests (platform-only code). Walked live by P3-31.
**Out of scope:** The client's heartbeat timer (P3-25).
**Verification:** `kukulu_verify`.
**Depends on:** P3-10
**Stream:** server

### P3-13: Data and route: images

**Goal:** Store and serve image bytes with the document's access.
**Files touched:** `sp/data/images.ts`, `sp/app/api/img/[id]/route.ts`
**Design constraints:** SPEC 6.2 "Images", 6.3 (`/api/img/[id]/`, `image.read`) and the digest's "Image recipe"; rules 3, 4, 7, 9, 10, 19. `images.put(actor, documentId, mime, bytes)` needs `doc.edit`; `Invalid` with `bad_type` unless `mime` is in `config.image.types`, and `too_large` above `config.image.maxBytes`; stores the bytes as the recipe says (a private Storage object with `storageRef`, never public; or base64 text in `imageChunks` rows) and inserts the `images` row; returns `{ imageId }`. `images.get(actor, imageId)` needs `image.read` on the image's document and returns `{ mime, bytes }`; no access is `NotFound`. The route answers `GET` with the bytes, the stored content type and a private cache header, and renders 404 for an unknown id or a forbidden read. It is not public: it is reached only with a session.
**Acceptance tests:** No unit tests (platform-only code). Walked live by P3-31 (upload, reload, the image loads; another persona without access gets 404).
**Out of scope:** The upload control (P3-29).
**Verification:** `kukulu_verify`.
**Depends on:** P3-10
**Stream:** server

### P3-14: Editor endpoints on the S1 transport

**Goal:** Expose every editor operation of this phase to the browser through the transport S1 chose.
**Files touched:** `sp/actions/bodies.ts`, `sp/actions/images.ts`, `sp/app/api/doc/`
**Design constraints:** The editor transport protocol in CLAUDE.md and the digest's "Transport recipe"; rules 7, 10, 12. Operations, by name: `doc.head` (read), `doc.save`, `doc.lockAcquire`, `doc.lockHeartbeat`, `doc.lockRelease`, `doc.lockBreak`, `doc.rename`, `doc.create`, `img.put`; plus `doc.appendPart` and `doc.commit` when the "Save protocol" is `parts`. If the recipe is the actions endpoint, each is a `query` or a `mutation` in `sp/actions/` (`doc.save`, `doc.appendPart` and `doc.commit` with `rateLimit: config.rate.save`, the rest `config.rate.write`). If it is JSON routes, each is a handler under `sp/app/api/doc/`, every `POST` requires `content-type: application/json` and an `Origin` header equal to the Space's own origin, and a route applies the same limits the recipe records. Either way: `requireActor(ctx)`, the time from `sp/platform/clock.ts`, one `sp/data/` call, errors mapped by `guard` so the browser receives the status, the code, the codes of an `Invalid` and the `detail` of a stale `Conflict`. No member id, role or capability is accepted from the browser. Touch only the directory the recipe names; leave the other one out of the commit.
**Acceptance tests:** No unit tests (platform-only code). The constraint `mutations-throttled` passes. Walked live by P3-31.
**Out of scope:** `client/platform/server.ts` (P3-30).
**Verification:** `kukulu_verify`.
**Depends on:** P3-11, P3-12, P3-13
**Stream:** server

### P3-15: Page: /d/[id]/ with the mount element

**Goal:** Replace the placeholder document page with the shell that mounts the editor.
**Files touched:** `sp/app/d/[id]/page.tsx`, `sp/ui/topbar.tsx`, `sp/app/app.css`
**Design constraints:** SPEC 6.3 (`/d/[id]/`, `doc.read`; read-only when the actor cannot edit or another person holds the lock), 6.4 "Capabilities", `docs/mock/Editor.dc.html` and the digest's "Mount recipe"; rules 5, 7, 10, 11, 19. The page renders the `DocumentShell`: the 48 px title bar with the link back to the library, the breadcrumb, the title as the one `h1`, an empty element `data-nebula-save-state` with `role="status"`, and History and Share links only when `caps.history` and `caps.share`. Under it, one element `id="nebula-root"` with `data-nebula-mount="editor"`, `data-doc-id`, `data-caps` (the `Caps` booleans as JSON text) and `data-title`. The body is not inlined; the client fetches it with `doc.head`. The page records the open (`stars.recordOpen`) and loads the bundle and its CSS as the recipe says. An unknown id or a forbidden read renders the 404 page. The "2 reading" indicator of the mock is not built (Decisions).
**Acceptance tests:** No unit tests (platform-only code). Walked live by P3-31.
**Out of scope:** `/d/[id]/setup/` (P4-13); history and share pages.
**Verification:** `kukulu_verify`.
**Depends on:** P3-10
**Stream:** server

### P3-16: Client core: ascii and words

**Goal:** Implement ASCII-escaped JSON serialization and the word count.
**Files touched:** `client/lib/ascii.ts`, `client/lib/words.ts`, `tests/client/ascii.test.ts`, `tests/client/words.test.ts`
**Design constraints:** SPEC 6.1 "client/lib/ascii.ts" and "client/lib/words.ts", rule 20; rules 2, 9, 13, 17. `toAsciiJson(value: unknown): string`: JSON in which every character above 0x7E is written as a `\uXXXX` escape (four lowercase or uppercase hex digits, chosen once and tested), a character outside the Basic Multilingual Plane as two escapes for its surrogate pair; key order is insertion order, so a document object built as `{ schemaVersion, type: "doc", ... }` starts with the envelope the server checks. `fromAsciiJson(text: string): unknown` is `JSON.parse`. `countWords(text: string): number` counts runs of non-whitespace. No clock, no randomness; imports start with `./`.
**Acceptance tests:** `tests/client/ascii.test.ts`: "plain ASCII is unchanged JSON", "a character above 0x7E becomes an escape", "0x7E itself is not escaped", "an emoji becomes two escapes", "the output never contains a character above 0x7E", "fromAsciiJson reverses toAsciiJson", "a document object starts with the schemaVersion envelope". `tests/client/words.test.ts`: "an empty string has no words", "runs of whitespace separate words", "tabs and newlines count as whitespace", "punctuation attached to a word is one word".
**Out of scope:** Using them in the saver (P3-23).
**Verification:** `kukulu_verify`.
**Depends on:** P0-03
**Stream:** client

### P3-17: Client core: outline and find

**Goal:** Implement the outline builder and text search.
**Files touched:** `client/lib/outline.ts`, `client/lib/find.ts`, `tests/client/outline.test.ts`, `tests/client/find.test.ts`
**Design constraints:** SPEC 6.1 "client/lib/outline.ts" and "client/lib/find.ts"; rules 2, 13, 17. `buildOutline(headings: { blockId: string; level: number; text: string; page: number }[])` returns rows in document order, each `{ blockId, text, page, indent }` with `indent = level - minLevel` over the given headings; an empty input gives an empty list. `findAll(blocks: { id: string; text: string }[], needle, matchCase): { blockId: string; start: number; end: number }[]` in document order, non-overlapping (after a match the search resumes at its end), an empty needle giving no matches; without `matchCase` both sides are lower-cased.
**Acceptance tests:** `tests/client/outline.test.ts`: "rows keep document order", "indent is relative to the shallowest heading", "an empty list gives an empty outline", "page numbers pass through". `tests/client/find.test.ts`: "matches are in document order", "matches do not overlap", "an empty needle finds nothing", "matchCase distinguishes case", "a match at the end of a block is found".
**Out of scope:** The outline rail and the find panel (P3-27, P3-28).
**Verification:** `kukulu_verify`.
**Depends on:** P0-03
**Stream:** client

### P3-18: Block ids

**Goal:** Give every block node a stable, unique id.
**Files touched:** `client/lib/blockId.ts`, `tests/client/blockId.test.ts`, `client/platform/ids.ts`, `client/editor/blockIds.ts`, `client/editor/editor.ts`, `tests/editor/block-ids.spec.ts`
**Design constraints:** SPEC 6.4 "Block ids" and 6.1 `validateAnchor` (`^[a-z0-9]{8,32}$`); rules 2, 3, 13, 17. `client/lib/blockId.ts` exports the pure `formatBlockId(seed: number, n: number): string` (base 36 of the seed and the counter, at least 8 and at most 32 characters, lowercase letters and digits only). `client/platform/ids.ts` exports `createIdSource()`, a counter seeded once from `client/platform/clock.ts`; no `Math.random` anywhere. `client/editor/blockIds.ts` is a ProseMirror plugin that, in an appended transaction, gives an id to every block node without one and a fresh id to the second and later holders of a duplicated id, so that: an id is stable across edits to its block; splitting a block keeps the id on the first half and gives the second half a new one; joining keeps the first block's id; pasted and duplicated blocks get new ids; ids are unique in the document. Register it in `createEditor`.
**Acceptance tests:** `tests/client/blockId.test.ts`: "ids match the anchor pattern", "ids differ for consecutive counters", "ids differ for different seeds". `tests/editor/block-ids.spec.ts`: "every block has an id after load", "typing in a block keeps its id", "splitting keeps the first id and creates a new second id", "joining keeps the first id", "copy and paste gives the pasted blocks new ids", "no two blocks ever share an id", "undo after a split restores the original id".
**Out of scope:** Comment anchors (Phase 6).
**Verification:** `kukulu_verify`; `npm run test:editor`.
**Depends on:** P3-07
**Stream:** client

### P3-19: Editor core: mount, input rules, history, the continuous sheet

**Goal:** Mount a working editor on the page: load the head, show it on a sheet at the page width, and build the surrounding frame.
**Files touched:** `client/main.ts`, `client/editor/editor.ts`, `client/ui/frame.ts`, `client/ui/editor.css`, `tests/editor/editor-core.spec.ts`
**Design constraints:** SPEC 6.4 ("Input rules", "Capabilities"), 8 Phase 3 (a single continuous sheet at the page width with the page's side margins) and `docs/mock/Editor.dc.html`; rules 9, 11, 17, 19, 22. `client/ui/frame.ts` builds, with `createElement` and `textContent` only, inside `#nebula-root`: a 40 px toolbar row (`role="toolbar"`, label "Formatting"), then a row of a 200 px outline column, the desk (`#EEF0F2`, scrolling, `tabindex="0"`, label "Document pages") and nothing else yet, then a 26 px status bar. On the desk, one white sheet with the page edge and shadow of the mock, whose width and left and right padding come from `pageBox(head.setup.page, config.page.dpi)` and from nothing else (never from the window; no literal page size). `mount` for the `editor` kind reads `data-doc-id` and `data-caps`, calls `getServer().readHead`, parses the body with `fromAsciiJson`, and creates the editor; an empty document gets one empty paragraph. The editor is read-only when `caps.edit` is false. Markdown-style input rules are on for headings, lists, quote, code, bold and italic; undo and redo work. Document type follows the mock tokens: Source Serif 4 at the document's `bodySizePt` on a line of `config.docDefaults.lineHeight`; title 26 pt, heading 1 16 pt, heading 2 13 pt, headings 3 and 4 at the body size in semibold and semibold italic; `bodyFont` and `bodySizePt` are applied through CSS custom properties on the sheet.
**Acceptance tests:** `tests/editor/editor-core.spec.ts`: "the editor loads the head body", "an empty document shows one paragraph", "the sheet is as wide as pageBox says", "typing '# ' starts a heading and '- ' a bulleted list", "**bold** and *italic* autoformat", "undo and redo restore typed text", "without caps.edit the editor is read-only".
**Out of scope:** Toolbar controls, saving, pages (Phase 4), fonts as files (P4-06).
**Verification:** `kukulu_verify`; `npm run test:editor`.
**Depends on:** P3-18, P3-16
**Stream:** client

### P3-20: Toolbar: styles, marks, undo and redo

**Goal:** Build the first half of the toolbar.
**Files touched:** `client/ui/toolbar.ts`, `client/ui/controls.ts`, `client/ui/editor.css`, `client/main.ts`, `tests/editor/toolbar-marks.spec.ts`
**Design constraints:** SPEC 6.4, 6.6 (controls 28 px high in toolbars, every control has an accessible name) and `docs/mock/Editor.dc.html`; rules 11, 17. `client/ui/controls.ts` holds the small DOM builders (button, select, separator, menu) every UI file reuses; icons are inline SVG built with `createElementNS` (the namespace string is the one absolute URL the same-origin constraint allows). Controls, in the mock's order: Undo, Redo; then a separator and space kept for Zoom (P4-12); Paragraph style (a select: Body text, Title, Heading 1, Heading 2, Heading 3, Heading 4, Quote, Code); Bold, Italic, Underline, Strikethrough; and a "More formatting" menu with Subscript, Superscript and Inline code. Toggle buttons carry `aria-pressed` and follow the selection; the style select shows the current block's style. The whole toolbar is hidden when `caps.edit` is false, and is one tab stop with arrow-key movement inside it (the toolbar pattern).
**Acceptance tests:** `tests/editor/toolbar-marks.spec.ts`: one test per command named "<control> applies and removes <format>" for Bold, Italic, Underline, Strikethrough, Subscript, Superscript, Inline code; "each paragraph style sets its block type" (eight cases); "aria-pressed follows the selection"; "Undo and Redo buttons act on the history"; "the toolbar is absent without caps.edit"; "arrow keys move between toolbar controls".
**Out of scope:** Links, alignment, lists, insert, tables (P3-21); font and size (P3-22); zoom.
**Verification:** `kukulu_verify`; `npm run test:editor`.
**Depends on:** P3-19
**Stream:** client

### P3-21: Toolbar: links, alignment, lists, insert, tables

**Goal:** Build the rest of the formatting controls.
**Files touched:** `client/ui/toolbar.ts`, `client/ui/linkDialog.ts`, `client/ui/tableMenu.ts`, `client/ui/dialog.ts`, `client/ui/editor.css`, `tests/editor/toolbar-blocks.spec.ts`
**Design constraints:** SPEC 6.4 and `docs/mock/Editor.dc.html`; rules 11, 17, 19. `client/ui/dialog.ts` is the one modal helper (focus moves in, Escape closes, focus returns, `role="dialog"` with a label). Link: a dialog with a URL field; the href passes through `safeHref`, and an unsafe one is refused with a sentence; Remove link when the selection has one. Align: a menu with Left, Center, Right, Justify setting `align` on the selected text blocks. Bulleted list, Numbered list, Checklist buttons. Insert (a select or menu): Table (a small dialog for rows and columns, with a header row), Footnote, Page break, Horizontal rule; Image is listed and wired by P3-29. When the selection is in a table, a Table menu offers: add row above and below, add column left and right, delete row, delete column, delete table, merge cells, split cell, toggle header row.
**Acceptance tests:** `tests/editor/toolbar-blocks.spec.ts`: "Link adds a link with a safe href", "Link refuses a javascript href", "Remove link clears it", "each alignment sets align" (four cases), "each list button toggles its list" (three cases), "Insert Table creates the requested rows and columns with a header row", "Insert Footnote adds a reference and a note", "Insert Page break adds a pageBreak", "Insert Horizontal rule adds a rule", "add and delete row and column", "merge and split cells".
**Out of scope:** Image upload (P3-29); the comment button (P6-17); Page setup and Print (Phase 4).
**Verification:** `kukulu_verify`; `npm run test:editor`.
**Depends on:** P3-20
**Stream:** client

### P3-22: Font and size controls

**Goal:** Let the author choose the document's body font and size.
**Files touched:** `client/ui/toolbar.ts`, `client/editor/docAttrs.ts`, `tests/editor/font-size.spec.ts`
**Design constraints:** SPEC 5 (`fonts.document`) and this plan's decision that font and size are document-level attributes (`bodyFont`, `bodySizePt` on the `doc` node), since SPEC 6.4 defines no font mark; rules 9, 11, 17. The Font select lists `config.fonts.document`; the "Size in points" select lists `config.fonts.sizesPt`; neither list is written anywhere else. `client/editor/docAttrs.ts` exports `setBodyFont` and `setBodySize` commands that change the `doc` attribute in one undoable transaction (a document-attribute step) and update the sheet's custom properties. Headings and the title keep their own fixed sizes; only body text, lists, quotes and table text follow `bodySizePt`.
**Acceptance tests:** `tests/editor/font-size.spec.ts`: "the Font select lists exactly the configured fonts", "choosing a font changes the doc attribute and the rendered font-family", "choosing a size changes the doc attribute and the rendered size", "undo restores the previous font", "the attributes survive a JSON round trip".
**Out of scope:** Per-selection fonts or sizes; shipping font files (P4-06).
**Verification:** `kukulu_verify`; `npm run test:editor`.
**Depends on:** P3-20
**Stream:** client

### P3-23: Save state machine and the title bar

**Goal:** Autosave the document and show exactly one of three save states.
**Files touched:** `client/lib/saveState.ts`, `tests/client/saveState.test.ts`, `client/editor/saver.ts`, `client/ui/saveStatus.ts`, `client/main.ts`, `tests/editor/saving.spec.ts`
**Design constraints:** SPEC 6.4 "Saving" and 5 (`save.idleMs`, `save.minIntervalMs`, `save.retryMs`); rules 2, 3, 9, 13, 17. `client/lib/saveState.ts` is pure (time arrives as `nowMs`): `nextSaveAt(lastChangeMs, lastSaveStartMs, idleMs, minIntervalMs): number` (the later of quiet-since-change and the minimum interval); `retryDelay(attempt, retryMs: number[]): number | null` (null after the last entry); `saveLabel(state: "saved" | "saving" | "unsaved", rev: number): string` returning exactly "Saved · version N", "Saving" or "Not saved". `client/editor/saver.ts` schedules with those functions and `client/platform/clock.ts`: after `config.save.idleMs` of quiet and never more often than `config.save.minIntervalMs`, it sends `toAsciiJson(doc)` (the object built as `{ schemaVersion: config.body.schemaVersion, type: "doc", ... }`), `baseRev`, `countWords` of the document text, and an empty anchors list (P6-21 fills it). One save is in flight at a time. A network or server failure is retried after each entry of `config.save.retryMs`; `stale` and `no_lock` are never retried here (P3-25, P3-26) and are passed to handlers the saver exposes. If the "Save protocol" in the digest is `parts`, that is the server module's concern: the saver calls `save` once. `client/ui/saveStatus.ts` writes the label into the page's `data-nebula-save-state` element. Mod+S saves now.
**Acceptance tests:** `tests/client/saveState.test.ts`: "a save waits for the idle time", "a save never starts inside the minimum interval", "retry delays follow the configured list and then stop", "the three labels read exactly as specified". `tests/editor/saving.spec.ts`: "typing saves after the idle time and shows Saved · version N+1", "the label is Saving while a save is in flight", "two bursts of typing never produce two saves inside the minimum interval", "the saved body is ASCII and starts with the envelope", "a failed save is retried and then succeeds", "Mod+S saves immediately".
**Out of scope:** The stale and no_lock flows (P3-25, P3-26); the draft buffer (P3-24).
**Verification:** `kukulu_verify`; `npm run test:editor`.
**Depends on:** P3-19
**Stream:** client

### P3-24: Draft buffer

**Goal:** Keep unsaved text across a closed tab and offer it back.
**Files touched:** `client/platform/draftBuffer.ts`, `client/ui/draftPrompt.ts`, `client/ui/draftNotice.ts`, `client/editor/saver.ts`, `client/main.ts`, `tests/editor/draft.spec.ts`
**Design constraints:** SPEC 6.4 "Draft buffer", rule 18 (`indexedDB` appears only in `client/platform/draftBuffer.ts`; `localStorage`, `sessionStorage` and `document.cookie` appear nowhere) and `docs/mock/Main.dc.html` for the notice; rules 3, 11, 17. `draftBuffer.ts` exports `putDraft(docId, { body, baseRev, title, wordCount, atMs })`, `getDraft(docId)`, `clearDraft(docId)`, `listDrafts()`, over one IndexedDB store keyed by document id; a failure to open the database degrades to no buffer, never to an error the author sees. Every change writes the unsaved body (debounced to one write per animation frame at most); a successful save clears it. On opening a document whose buffered body differs from the head body, a prompt offers "Restore unsaved text" and "Discard"; restoring puts the draft in the editor with its own `baseRev`, so a draft older than the head goes through the stale flow on its next save. On the `library` mount, when any draft exists, `draftNotice.ts` renders the mock's notice (`role="status"`): "Unsaved text on this device." then the title, word count and time of the newest draft, with Review (a link to `/d/<id>/`) and Discard.
**Acceptance tests:** `tests/editor/draft.spec.ts`: "an unsaved change is in the buffer before the save fires", "a successful save clears the buffer", "reopening with a buffered draft offers Restore and Discard", "Restore puts the draft text in the editor", "Discard clears the buffer and keeps the head", "the library notice names the newest draft".
**Out of scope:** Offline opening of documents.
**Verification:** `kukulu_verify`; `npm run test:editor`.
**Depends on:** P3-23
**Stream:** client

### P3-25: Editing lock in the client

**Goal:** Acquire, keep and release the editing lock, and make the editor read-only while another person holds it.
**Files touched:** `client/editor/lock.ts`, `client/ui/lockLine.ts`, `client/editor/saver.ts`, `client/main.ts`, `tests/editor/lock.spec.ts`
**Design constraints:** SPEC 6.4 "Lock" and "Saving" (the `no_lock` rule) and 5 (`lock.heartbeatMs`); rules 3, 9, 11, 17. Opening a document with `caps.edit` calls `acquireLock`; while the state is `mine` a heartbeat goes out every `config.lock.heartbeatMs`; closing the page (`pagehide`) calls `releaseLock`. While another person holds the lock the editor is read-only and a line above the sheet reads "<name> is editing. You can read and comment." with, when `caps.breakLock` is true, a "Take over" button that calls `breakLock` and makes the editor editable. While read-only for this reason the client asks again on each heartbeat interval and becomes editable when the lock is free. When a save answers `no_lock`, the saver re-acquires once and retries once; if that fails it goes to the read-only line. The heartbeat uses the clock in `client/platform/`.
**Acceptance tests:** `tests/editor/lock.spec.ts`: "opening an editable document acquires the lock", "a heartbeat is sent on the configured interval" (with the clock advanced by the test), "closing releases the lock", "a held lock makes the editor read-only with the holder's name", "Take over is shown only with caps.breakLock and makes the editor editable", "a no_lock answer re-acquires once and the retry saves", "the editor becomes editable when the other person releases".
**Out of scope:** Server lock rules (P3-12).
**Verification:** `kukulu_verify`; `npm run test:editor`.
**Depends on:** P3-23
**Stream:** client

### P3-26: Conflict and failure flows

**Goal:** Handle a stale save and a save that keeps failing without losing text.
**Files touched:** `client/ui/conflictNotice.ts`, `client/ui/failureNotice.ts`, `client/editor/toHtml.ts`, `client/editor/saver.ts`, `tests/editor/conflict.spec.ts`
**Design constraints:** SPEC 6.4 "Saving"; rule 11 (no `innerHTML`, `outerHTML`, `insertAdjacentHTML`, `document.write`); rules 17, 19. On `stale`: the editor goes read-only and a notice reads "A newer version was saved by <name>" with Reload (fetch the head again, replacing the text; the draft stays in the buffer until the author decides) and "Save as a copy" (`createDocument` with the title plus " (copy)", acquire its lock, save the local body at its `rev`, then go to `/d/<new id>/`). A `stale` answer is never retried. After the last retry of `config.save.retryMs` has failed: a persistent notice "Not saved" with "Download a copy", which builds the document as an `.html` file in the browser and downloads it through a Blob URL with no server call. `client/editor/toHtml.ts` exports `documentToHtml(editor, title): string`: serialize the document with ProseMirror's DOM serializer into a detached document, wrap it in a minimal page (title, UTF-8 meta), and turn it into text with `XMLSerializer`; footnotes appear as a numbered list at the end.
**Acceptance tests:** `tests/editor/conflict.spec.ts`: "a stale save shows the newer-version notice with the editor's name and makes the editor read-only", "Reload replaces the text with the head", "Save as a copy creates a new document holding the local text", "a stale save is not retried", "after the last retry the Not saved notice appears and stays", "Download a copy produces an html file containing the document's headings and text", "the downloaded html contains no script element".
**Out of scope:** Word export (Phase 7).
**Verification:** `kukulu_verify`; `npm run test:editor`.
**Depends on:** P3-25, P3-24
**Stream:** client

### P3-27: Outline rail and status bar

**Goal:** Show the document's outline and word count.
**Files touched:** `client/ui/outlineRail.ts`, `client/ui/statusBar.ts`, `client/main.ts`, `client/ui/editor.css`, `tests/editor/outline.spec.ts`
**Design constraints:** SPEC 2 ("outline with page numbers, word and page count"), `docs/mock/Editor.dc.html`; rules 11, 17. The outline column (`nav`, label "Outline") lists the title and headings through `buildOutline`, indented 12 px per level, updated on every change; choosing a row scrolls its block into view, moves the selection there, and marks the row current. Page numbers are passed as 1 for every heading until P4-16. The status bar shows the word count ("2,418 words", grouped with a comma, from `countWords`) updated on change (debounced), with places kept for the page indicator, the paper line and the zoom (P4-16).
**Acceptance tests:** `tests/editor/outline.spec.ts`: "the outline lists headings in document order with indents", "adding a heading adds a row", "choosing a row moves the selection to that heading", "the word count follows typing", "the outline is a labeled navigation region".
**Out of scope:** Page numbers (P4-16).
**Verification:** `kukulu_verify`; `npm run test:editor`.
**Depends on:** P3-19, P3-17
**Stream:** client

### P3-28: Find and replace

**Goal:** Find text in the document and replace it.
**Files touched:** `client/ui/findPanel.ts`, `client/editor/findDecorations.ts`, `client/main.ts`, `tests/editor/find.spec.ts`
**Design constraints:** SPEC 2 ("find and replace") and 6.1 `findAll`; rules 11, 17. Mod+F opens a panel at the top right of the desk with a "Find" field, a "Match case" checkbox, Previous and Next, a count ("3 of 12", in a polite live region) and Close; Mod+Shift+H opens it with a "Replace with" field, Replace and Replace all. Matches come from `findAll` over the text blocks (block id and text) and are drawn as decorations, the current one in the accent tint; they never enter the document. Replace changes the current match in one undoable step; Replace all changes every match in one undoable step. Replacing is unavailable when the editor is read-only. Escape closes the panel and returns focus to the editor.
**Acceptance tests:** `tests/editor/find.spec.ts`: "typing a needle highlights every match and shows the count", "Next and Previous move the current match and wrap", "Match case narrows the matches", "Replace changes one match and moves on", "Replace all changes every match and one undo restores them", "highlights are not part of the saved document", "replace is disabled when read-only".
**Out of scope:** Regular expressions; searching other documents.
**Verification:** `kukulu_verify`; `npm run test:editor`.
**Depends on:** P3-19, P3-17
**Stream:** client

### P3-29: Images in the editor

**Goal:** Insert, show and resize images.
**Files touched:** `client/editor/imageView.ts`, `client/ui/imageInsert.ts`, `client/ui/toolbar.ts`, `tools/harness/memoryServer.ts`, `tests/editor/images.spec.ts`
**Design constraints:** SPEC 6.4 (`image` with `imageId`, `alt`, `widthPx`), 6.2 "Images" and 5 (`image.maxBytes`, `image.types`); rules 9, 11, 17, 19. Insert, then Image opens a file chooser limited to `config.image.types`; a file over `config.image.maxBytes` or of another type is refused with a sentence before any upload; otherwise the bytes go to `getServer().putImage` and an `image` node is inserted with the returned `imageId`, the natural width capped at the text width as `widthPx`, and an empty `alt`. The node view renders an `img` whose `src` is `getServer().imageUrl(imageId)`, with the `alt`; selecting it shows a width handle (drag, or arrow keys on the focused handle) and an "Alt text" field. Pasting or dropping an image file follows the same path. No image is ever embedded as a data URL in the body. The in-memory server answers `imageUrl` with a Blob URL of the stored bytes.
**Acceptance tests:** `tests/editor/images.spec.ts`: "inserting a PNG uploads it and adds an image node with its id", "a file over the size limit is refused without an upload", "a file of another type is refused", "the image is no wider than the text", "the width handle changes widthPx", "alt text is saved on the node", "the saved body contains no data URL".
**Out of scope:** Server storage (P3-13).
**Verification:** `kukulu_verify`; `npm run test:editor`.
**Depends on:** P3-21
**Stream:** client

### P3-30: Wire the real transport into server.ts

**Goal:** Make `client/platform/server.ts` call the endpoints P3-14 published, following the transport S1 chose.
**Files touched:** `client/platform/server.ts`
**Design constraints:** The editor transport protocol and the digest's "Transport recipe" and "Save protocol"; rules 11, 17, 19 (same origin only: relative URLs, no absolute `http` URL). Replace the `not_wired` default with the real implementation of every `Server` method against the operations `doc.head`, `doc.save`, `doc.lockAcquire`, `doc.lockHeartbeat`, `doc.lockRelease`, `doc.lockBreak`, `doc.rename`, `doc.create`, `img.put`. Map every failure to `ServerError`: 409 with its code (`stale` with `detail`, `no_lock`), 422 with its codes, 403 `forbidden`, 404 `not_found`, 429 `rate_limited`, anything else and network errors `network`. When the save protocol is `parts`, `save` splits the body into parts of the recorded size, sends them in order to `doc.appendPart` and finishes with `doc.commit`; the method's signature does not change. `releaseLock` on `pagehide` uses the delivery the recipe says survives a closing page. `imageUrl(id)` is `/api/img/<id>/`. The harness keeps using the in-memory server.
**Acceptance tests:** No new offline test (the transport exists only on the platform); `npm run test:editor` stays green. Exercised live by P3-31 and P3-32.
**Out of scope:** Changing the `Server` type.
**Verification:** `kukulu_verify`; `npm run test:editor`.
**Depends on:** P3-14, P3-04

### P3-31: Phase 3 walk

**Goal:** Write the live walk for editing and saving.
**Files touched:** `tools/walks/phase3.mjs`
**Design constraints:** SPEC 6.8 "Live walk" and its sandbox; documents are created only inside "Flight sandbox" (`ensureSandbox` from `tools/lib/sandbox.mjs`). Steps: create a document; type a title, a heading, a paragraph, a list and a table; wait for "Saved · version N"; reload and find the same text; insert a footnote and a small image generated in the walk, reload, both are there and `/api/img/<id>/` returns the image; force a stale save (save once through a second page of the same session, then type in the first) and see the newer-version notice; close a page with unsaved text and see the "Unsaved text on this device" notice on `/home/`; "View as" Dev Okafor and confirm the sandbox document is the 404 page for him; return to the home account. Never edit a demo document.
**Acceptance tests:** None offline. Acceptance: `node --check tools/walks/phase3.mjs` and the walk passing live in P3-32.
**Out of scope:** Publishing.
**Verification:** `kukulu_verify`.
**Depends on:** P3-30, P3-15, P3-29

### P3-32: Phase 3 publish and live walk

**Goal:** Publish Phase 3 and walk it.
**Files touched:** `docs/publish-log.md`
**Design constraints:** SPEC 6.8; the publish, session and live walk protocols, with the message `"P3-32"` and at most 3 publishes. Run the walks `phase1`, `phase2`, `phase3`. The hosted build is the judge of rule 10; `node tools/compiler-mem.mjs` must be at or under 3300 MB before each publish. Record the bundle's size (raw and gzip) in the publish log.
**Acceptance tests:** The three walks pass live, or the task ends with one of the protocol's recorded outcomes.
**Out of scope:** The forbidden `sf` commands listed in the publish protocol.
**Verification:** `kukulu_verify`; `npm run space:status`.
**Depends on:** P3-31

### P3-33: Phase 3 end: push and manual check

**Goal:** Push the branch and list what a human must check.
**Files touched:** `docs/manual-checks.md`
**Design constraints:** SPEC 8 Phase 3 and the phase end protocol. Append "Phase 3": type 3,000 words with a table, an image and two footnotes, reload, and nothing is lost; open the same document as a second editor through "View as" and see the read-only line. Each `NOT VERIFIED (human)`.
**Acceptance tests:** None.
**Out of scope:** Doing the check.
**Verification:** `kukulu_verify`; `git push` succeeds; the log line `Manual check: NOT VERIFIED (human)` is written.
**Depends on:** none

## Phase 4 — Pages

### P4-01: Phase 4 wiring: dependencies and the setup seam

**Goal:** Add this phase's dependencies and extend the server seam for page setup, before any page work starts.
**Files touched:** `package.json`, `package-lock.json`, `client/platform/server.ts`, `tools/harness/memoryServer.ts`, `tests/editor/server.spec.ts`
**Design constraints:** SPEC 6.5 "Fonts" and "Page setup panel", the digest's "Pagination engine" and "Print recipe"; rules 19, 23, 24. Add as `dependencies` the font packages (`@fontsource/source-serif-4`, and `geist` or the `@fontsource` packages for Geist and Geist Mono; all OFL-1.1) and the pagination package the digest names, if it names one (not for `own-line` or `own-block`). Add as a dev dependency the PDF text reader the "Print recipe" names, for the fidelity test. Extend `type Server` with `saveSetup(docId, setup: DocSetup): Promise<void>`; the default implementation calls the operation `doc.saveSetup` over the same transport as the other operations (P4-13 adds the endpoint); the in-memory server validates with `validatePageSetup` and the limits from `config`, stores the setup, and returns it in `readHead`.
**Acceptance tests:** `tests/editor/server.spec.ts`: "saveSetup stores the setup and readHead returns it", "saveSetup refuses a margin under the minimum".
**Out of scope:** Font files and `@font-face` (P4-06); the panel (P4-14).
**Verification:** `kukulu_verify`; `npm run test:editor`; `node tools/licenses.mjs`.
**Depends on:** P3-30

### P4-02: Paging: types, hard breaks, whole blocks, pageOf

**Goal:** Start `paginate` with the rules that never split a block.
**Files touched:** `client/lib/paging.ts`, `tests/client/paging.test.ts`
**Design constraints:** SPEC 6.1 "client/lib/paging.ts" and rule 21; rules 2, 9, 13, 14, 17. Types exactly as SPEC: `Measured = { blockId; kind: "text" | "table" | "image" | "break"; lineHeights: number[]; keepWithNext: boolean; rowHeights: number[]; headerRows: number }` and `PageBreak = { beforeBlockId: string; beforeLine: number; beforeRow: number }`. `paginate(blocks, textHeightPx, footnoteHeights): PageBreak[]` returns the breaks in document order; a break with `beforeLine` 0 and `beforeRow` 0 is before the whole block. In this task: a `break` block starts a new page (the break is recorded before the block that follows it; a trailing break adds no page); a block that does not fit the remaining height moves whole to the next page; `footnoteHeights` is accepted and ignored. A block's height is the sum of its `lineHeights` (text, image) or `rowHeights` (table); spacing between blocks is already folded into those heights by the measurer. `pageOf(breaks, blockId, line, order: string[]): number` returns the 1-based page of a line, where `order` is the block ids in document order; the fourth parameter is this plan's addition, because the three SPEC gives cannot place a block that no break names (see Spec issues). Pure, deterministic, no clock; results in a stated total order.
**Acceptance tests:** `tests/client/paging.test.ts`, a table of cases: "blocks that fit stay on one page", "a block that does not fit moves whole", "a break block starts a new page", "two breaks in a row make an empty page", "a trailing break adds no page", "an empty document has no breaks", "pageOf is 1 before the first break", "pageOf counts breaks before a later block", "pageOf of a line after a break inside its block".
**Out of scope:** Splitting text and tables, images, footnotes (P4-03 to P4-05).
**Verification:** `kukulu_verify`.
**Depends on:** P0-03

### P4-03: Paging: splitting text with widow and orphan control

**Goal:** Let a text block split between lines.
**Files touched:** `client/lib/paging.ts`, `tests/client/paging.test.ts`
**Design constraints:** SPEC 6.1 `paginate` rules; rules 2, 13, 14. A text block may split between lines, leaving at least 2 lines on each side (widow and orphan control); when it cannot (fewer than 4 lines, or the remaining height holds fewer than 2), it moves whole. The split is recorded as `{ beforeBlockId, beforeLine: <index of the first line on the new page>, beforeRow: 0 }`, and a block may split more than once. A heading (`keepWithNext`) never ends a page: if the block after it starts a new page, the heading goes with it; a chain of `keepWithNext` blocks moves together. The widow and orphan minimum is the constant 2 that SPEC states (a rule, not a tunable).
**Acceptance tests:** `tests/client/paging.test.ts` adds: "a long paragraph splits where the page ends", "a split never leaves one line behind", "a split never carries one line over", "a three-line paragraph moves whole", "a paragraph spanning three pages splits twice", "a heading moves with the paragraph that follows it", "two headings in a row move together", "a heading followed by a split paragraph stays with its first lines".
**Out of scope:** Tables, images, footnotes.
**Verification:** `kukulu_verify`.
**Depends on:** P4-02

### P4-04: Paging: tables, images and oversized blocks

**Goal:** Split tables between rows, keep images whole, and cut anything taller than a page.
**Files touched:** `client/lib/paging.ts`, `tests/client/paging.test.ts`
**Design constraints:** SPEC 6.1 `paginate` rules; rules 2, 13, 14. A table splits only between rows (`beforeRow` is the index of the first body row on the new page, `beforeLine` 0) and repeats its `headerRows` rows after the break, so the repeated header's height counts against the new page; a table never breaks between its header rows and the first body row. An image never splits. A block taller than a page (a text block that cannot honor the 2-line rule, a single table row, an image) is split at the page height: for text, at the last line that fits; for a row or an image, the block starts a page and the following content starts the next.
**Acceptance tests:** `tests/client/paging.test.ts` adds: "a table splits between rows", "the repeated header height is charged to the new page", "a table never splits inside its header rows", "an image that does not fit moves whole", "an image taller than a page gets a page of its own", "a table row taller than a page gets a page of its own", "a paragraph taller than a page is cut at the page height".
**Out of scope:** Footnotes.
**Verification:** `kukulu_verify`.
**Depends on:** P4-03

### P4-05: Paging: footnotes

**Goal:** Reserve room at the foot of the page for the footnotes referenced on it.
**Files touched:** `client/lib/paging.ts`, `tests/client/paging.test.ts`
**Design constraints:** SPEC 6.1 `paginate` rules; rules 2, 13, 14. `footnoteHeights: Record<string, number>`: the key `"<blockId>:<line>"` (or `"<blockId>:<row>"` for a table) gives the total height of the footnotes whose references sit on that line; the key `"rule"` gives the height of the separator, reserved once on any page that holds at least one footnote. A footnote's height is reserved at the foot of the page that holds its reference; if the reference line and its footnote cannot share the page, the line moves to the next page (taking the widow and orphan rule with it). Read only the keys the blocks name; never iterate the keys of the record (rule 14's spirit: no order taken from a caller's object).
**Acceptance tests:** `tests/client/paging.test.ts` adds: "a footnote's height shortens its page", "the separator is charged once per page", "a line whose footnote does not fit moves with it", "two footnotes on one page both reserve room", "a footnote on the second page does not shorten the first", "a table row with a footnote reserves room", "paginate is deterministic for the same input".
**Out of scope:** Drawing footnotes (P4-10).
**Verification:** `kukulu_verify`.
**Depends on:** P4-04

### P4-06: Document fonts

**Goal:** Ship the three document fonts as files of the Space and hold the first paint until they are loaded.
**Files touched:** `tools/build-client.mjs`, `client/ui/fonts.css`, `client/platform/fonts.ts`, `client/main.ts`, `sp/app/app.css`, `tests/editor/fonts.spec.ts`
**Design constraints:** SPEC 6.5 "Fonts" and the digest's "Static recipe"; rules 11, 17, 19. `tools/build-client.mjs` copies the `.woff2` files of Source Serif 4 (regular, italic, semibold, semibold italic), Geist (regular, medium, semibold) and Geist Mono (regular) from the installed packages to `dist/client/fonts/` and on to the published location. `client/ui/fonts.css` declares them with `@font-face`, `font-display: block` and relative URLs; `sp/app/app.css` declares Geist the same way for the server-rendered pages. `client/platform/fonts.ts` exports `fontsReady(): Promise<void>` (awaits `document.fonts.load` for each face in use, then `document.fonts.ready`); the editor does not paint a page before it resolves. Inside a page the font stacks name only the three families of `config.fonts.document`, with no system fallback, so metrics match across machines and in print. The harness serves the same files.
**Acceptance tests:** `tests/editor/fonts.spec.ts`: "the three families are loaded before the sheet is shown", "every font file is fetched from the harness origin", "document text computes to a configured family and not a fallback".
**Out of scope:** Fonts for the film (P10-02).
**Verification:** `kukulu_verify`; `npm run test:editor`.
**Depends on:** P4-01

### P4-07: Measuring blocks

**Goal:** Turn the rendered document into the `Measured` list that `paginate` takes.
**Files touched:** `client/editor/measure.ts`, `tests/editor/measure.spec.ts`
**Design constraints:** SPEC 6.5 "Pagination" (line boxes come from `Range.getClientRects`) and 6.1 `Measured`; rules 11, 17, 22. `measureBlocks(view): { blocks: Measured[]; footnoteHeights: Record<string, number>; order: string[] }`. Leaf blocks in document order: every text block (title, heading, paragraph, code block, and the paragraphs inside lists and quotes) as `text` with one height per line box; each table as one `table` with a height per row and its count of header rows; each image as `image`; each `pageBreak` as `break`. The footnotes container is not in the flow: each footnote's rendered height goes into `footnoteHeights` under the key of its reference's line, and the separator's under `"rule"`. A block's bottom margin is folded into its last line and the container padding of lists and quotes into the first line of their first block. Headings and the title are `keepWithNext`. Measurements are taken in unscaled CSS pixels (divide by the current zoom scale), so they are identical at every zoom. With the fallback engine `own-block`, every text block is reported with a single line.
**Acceptance tests:** `tests/editor/measure.spec.ts`: "a three-line paragraph reports three line heights", "a heading is keepWithNext", "a table reports its rows and header rows", "an image is one block of its rendered height", "a footnote's height is keyed to its reference line", "measurements are identical at zoom 50, 100 and 200", "order lists every leaf block once".
**Out of scope:** Drawing anything (P4-08).
**Verification:** `kukulu_verify`; `npm run test:editor`.
**Depends on:** P4-05, P4-06

### P4-08: Pagination plugin: pages on the desk

**Goal:** Show the document as fixed-size pages with gaps, as decorations, on the engine S8 chose.
**Files touched:** `client/editor/pagination.ts`, `client/editor/pageReport.ts`, `client/editor/editor.ts`, `client/ui/frame.ts`, `client/ui/pages.css`, `tests/editor/pages.spec.ts`
**Design constraints:** SPEC 6.5 "Geometry" and "Pagination", rules 21 and 22, and the digest's "Pagination engine"; rules 9, 11, 17. The plugin runs after `config.paging.debounceMs` of quiet, measures with `measureBlocks`, calls `paginate` with `pageBox(...).textHeightPx`, and repaginates from the first changed block onward, reusing the breaks before it. Pages are drawn as decorations only: nothing is added to the document, and `pageBreak` stays the only pagination-related node. Each page is a white box of `pageBox(setup, config.page.dpi)` width and height with the mock's 1 px edge and shadow, stacked on the desk with `config.page.gapPx` between them; the four margins come from the same box. Use the layer the digest names (a package, `own-line` or `own-block`) for the gap inside a paragraph; `paginate` decides every break in all three cases. `client/editor/pageReport.ts` exports `pageReport()`, returning `{ count, pages: [{ firstWords, lastWords }] }` (the first and last eight words of each page, read from the document by the breaks), exposed as `window.nebulaDocs.pageReport`, and keeps `data-page-count` on `#nebula-root` current; tests, the smoke check and the film read these. No page, margin or font size is computed from the window.
**Acceptance tests:** `tests/editor/pages.spec.ts`: "a short document is one page of the pageBox size", "typing past the end of a page adds a page", "pages are separated by the configured gap", "a pageBreak node starts a new page", "the saved body contains no page or gap node", "data-page-count follows the document", "pageReport returns eight first and last words per page", "an edit on page 3 leaves the breaks of pages 1 and 2 untouched".
**Out of scope:** Header, footer, page numbers (P4-09); footnotes at the foot (P4-10); zoom (P4-12).
**Verification:** `kukulu_verify`; `npm run test:editor`.
**Depends on:** P4-07

### P4-09: Header, footer and page numbers

**Goal:** Draw the running header, the footer and page numbers in the page margins.
**Files touched:** `client/editor/pageFurniture.ts`, `client/editor/pagination.ts`, `client/ui/pages.css`, `tests/editor/furniture.spec.ts`
**Design constraints:** SPEC 6.5 "Header and footer" and `docs/mock/Editor.dc.html`; rules 11, 17, 21. All furniture is decoration. `headerText` sits in the top margin, left aligned, in Geist 11 px muted; the footer follows `footerKind`: `number_center` is the page number centered, `x_of_y_right` is "Page X of Y" at the right, `none` draws nothing. When `firstPageDifferent` is true, page 1 has no header and no footer text, except that the page number still prints on page 1. The furniture is positioned from `pageBox` only (44 px from the page edge in the mock's Letter layout corresponds to the middle of a 96 px margin: place it at half the margin). Compare `footerKind` through a small lookup, since the literal `"none"` is one of rule 7's words and this file must not grow into policy.
**Acceptance tests:** `tests/editor/furniture.spec.ts`: "page 2 carries the header text", "page 1 has no header when firstPageDifferent is true", "page 1 still shows its page number", "number_center centers the number", "x_of_y_right reads Page X of Y", "footer none draws no footer", "furniture is not part of the saved document".
**Out of scope:** The fields that edit these (P4-14).
**Verification:** `kukulu_verify`; `npm run test:editor`.
**Depends on:** P4-08

### P4-10: Footnotes at the page foot and repeated table headers

**Goal:** Draw each footnote at the foot of the page that holds its reference, and repeat a table's header rows after a page break.
**Files touched:** `client/editor/footnotePlacement.ts`, `client/editor/tableHeaders.ts`, `client/editor/pagination.ts`, `client/ui/pages.css`, `tests/editor/footnotes-pages.spec.ts`
**Design constraints:** SPEC 6.1 `paginate` rules, 6.5 and the first page of `docs/mock/Editor.dc.html`; rules 11, 17, 21. Footnote text stays in the `footnotes` container of the document (it is edited there, at the end of the document, which is hidden from the flow and shown as a region labeled "Footnotes" after the last page while editing a note). On each page that holds references, the notes are drawn above the bottom margin, under a 160 px rule, numbered as in the text, in the reserved room `paginate` left. Choosing a drawn footnote moves the selection to its note in the container. After a break inside a table, a decoration repeats the table's header rows at the top of the continuation; the repeat is never part of the document and never selectable.
**Acceptance tests:** `tests/editor/footnotes-pages.spec.ts`: "a footnote is drawn on the page of its reference", "moving the reference to the next page moves the footnote", "two notes on a page are drawn in reference order under one rule", "the page body ends above the footnotes", "a table that crosses a page repeats its header row", "the repeated header is not in the saved document".
**Out of scope:** Endnotes; footnotes that continue across pages (a note taller than its page is drawn in full and the page shortened to its minimum).
**Verification:** `kukulu_verify`; `npm run test:editor`.
**Depends on:** P4-09

### P4-11: Ruler

**Goal:** Show the ruler above the pages with the margins shaded.
**Files touched:** `client/ui/ruler.ts`, `client/ui/frame.ts`, `client/ui/pages.css`, `tests/editor/ruler.spec.ts`
**Design constraints:** SPEC 6.5 "Geometry" and `docs/mock/Editor.dc.html`; rules 9, 11, 17, 22. A sticky, 20 px, `aria-hidden` strip above the page stack, exactly as wide as the page: the left and right margins shaded, numbered ticks across the text width in inches for Letter and centimeters for A4, all positions derived from `pageBox` and `config.page.dpi`. It scales with the zoom transform, follows horizontal scroll, and redraws when the setup changes.
**Acceptance tests:** `tests/editor/ruler.spec.ts`: "the ruler is as wide as the page", "the shaded ends equal the side margins", "Letter shows inches and A4 shows centimeters", "changing the left margin moves the shading", "the ruler is hidden from assistive technology".
**Out of scope:** Dragging margins on the ruler.
**Verification:** `kukulu_verify`; `npm run test:editor`.
**Depends on:** P4-08

### P4-12: Zoom

**Goal:** Zoom the page stack by transform only.
**Files touched:** `client/lib/zoom.ts`, `tests/client/zoom.test.ts`, `client/ui/zoomControl.ts`, `client/ui/toolbar.ts`, `client/ui/statusBar.ts`, `tests/editor/zoom.spec.ts`
**Design constraints:** SPEC 6.5 "Zoom" and rule 22 (the CSS property `zoom` is never set; line breaks and page breaks are identical at every zoom); rules 2, 9, 13, 17. `client/lib/zoom.ts` is pure: `fitWidthScale(deskWidthPx, pageWidthPx, paddingPx): number` and `twoPagesScale(deskWidthPx, pageWidthPx, gapPx, paddingPx): number`, each clamped to the smallest and largest of the configured steps passed in. The toolbar's Zoom select lists `config.zoom.steps` as percentages plus "Fit width" and "Two pages". The control applies `transform: scale(...)` with a top-left origin to the page stack and sizes the scroll area to the scaled stack, so scrolling stays right; "Two pages" also lays the pages out two to a row. The desk width is read from the desk element (a `ResizeObserver`), never from the window. Name state fields `scale` or `zoomPct`: a property spelled `zoom:` is what the constraint for rule 22 looks for. The status bar shows the current zoom ("100%", "Two pages · 56%").
**Acceptance tests:** `tests/client/zoom.test.ts`: "fit width fills the desk less its padding", "two pages fits two pages and a gap", "scales are clamped to the step range". `tests/editor/zoom.spec.ts`: "each step applies a scale transform and never the zoom property", "the page report is identical at 50, 100 and 200", "the scroll area matches the scaled stack", "Two pages lays pages out in pairs", "the status bar names the zoom".
**Out of scope:** Pinch zoom; browser zoom shortcuts.
**Verification:** `kukulu_verify`; `npm run test:editor`.
**Depends on:** P4-11

### P4-13: Data, endpoint and route for page setup

**Goal:** Store a document's page setup and add the route that opens the panel.
**Files touched:** `sp/data/documents.ts`, `sp/lib/validate.ts`, `tests/lib/validate.test.ts`, `sp/actions/bodies.ts`, `sp/app/api/doc/`, `sp/app/d/[id]/setup/page.tsx`
**Design constraints:** SPEC 6.5 "Page setup panel", 6.3 (`/d/[id]/setup/`, `doc.read`) and the editor transport protocol; rules 3, 4, 7, 9, 10, 12. `documents.saveSetup(actor, id, setup: DocSetup, nowMs)` needs `doc.edit`; `Invalid` with the codes of `validatePageSetup(setup.page, config.page.marginMinMil, config.page.textMinMil)`, `validateHeaderText(setup.headerText, config.limits.headerMax)` and `validateFooterKind`; add the pure `validatePaper(paper, orientation): string[]` (`bad_paper`, `bad_orientation`) to `sp/lib/validate.ts`. It updates the typed columns and `updatedAt` and does not change `rev` (the setup is not part of the body). Expose it as the operation `doc.saveSetup` on the transport the digest names (`rateLimit: config.rate.write`). `/d/[id]/setup/` renders the same shell and mount element as `/d/[id]/` with `data-open-panel="setup"`; the mock's `/d/[id]/print/` is this route. Touch only the transport directory the recipe names.
**Acceptance tests:** `tests/lib/validate.test.ts` adds "validatePaper accepts letter and a4 in both orientations" and "validatePaper rejects anything else". Walked live by P4-21.
**Out of scope:** The panel (P4-14).
**Verification:** `kukulu_verify`.
**Depends on:** P4-01, P3-15

### P4-14: Page setup panel

**Goal:** Build the Page setup panel that repaginates as its fields change.
**Files touched:** `client/ui/setupPanel.ts`, `client/ui/toolbar.ts`, `client/ui/statusBar.ts`, `client/ui/pages.css`, `client/main.ts`, `tests/editor/setup-panel.spec.ts`
**Design constraints:** SPEC 6.5 "Page setup panel" and `docs/mock/Print.dc.html`; rules 9, 11, 17, 22. A 320 px panel (`aside`, label "Page setup") on the right of the desk with: Paper (Letter, 8.5 x 11 in; A4, 210 x 297 mm; the mock's "Trade" option is not built, SPEC allows two papers), Orientation (Portrait, Landscape as pressed buttons), Top, Bottom, Left, Right (text fields accepting "1 in", "25 mm" or a bare number in the paper's unit, stored as mil), Header (text), Footer (Page number, centered; Page X of Y, right; None), the checkbox "No header on the first page", the sentence "The document repaginates as you change these. The dashed lines are the margins and do not print.", and an Export section whose buttons P4-15 and P7-07 wire. Changing a field validates with `validatePageSetup` and the limits from `config` (errors shown as sentences by the field), repaginates the open document immediately, and saves through `getServer().saveSetup` (debounced; `caps.edit` required, otherwise the fields are read-only). Dashed margin guides are drawn on every page only while the panel is open and never print. "Page setup" in the toolbar and the paper line in the status bar ("Letter · 8.5 x 11 in · 1 in margins") open it; `data-open-panel="setup"` on the root opens it on load; Done closes it.
**Acceptance tests:** `tests/editor/setup-panel.spec.ts`: "changing the left margin to 1.5 in changes the text width and repaginates", "switching to A4 resizes the pages", "landscape swaps the page's width and height", "a margin under the minimum shows a sentence and is not saved", "margin guides show only while the panel is open", "a change is saved through saveSetup", "header, footer and the first-page rule update the furniture at once", "the panel opens from data-open-panel".
**Out of scope:** Print and Word export (P4-15, P7-07).
**Verification:** `kukulu_verify`; `npm run test:editor`.
**Depends on:** P4-12, P4-10

### P4-15: Print

**Goal:** Print the editor's own pages, so the browser never paginates on its own.
**Files touched:** `client/platform/print.ts`, `client/ui/print.css`, `client/ui/setupPanel.ts`, `client/ui/toolbar.ts`, `tests/editor/print.spec.ts`
**Design constraints:** SPEC 6.5 "Print" and "Browsers" and the digest's "Print recipe"; rules 11, 17, 22. `client/platform/print.ts` exports `printDocument(setup)`: it waits for `fontsReady()` and a finished pagination, injects `@page { size: <paper> <orientation>; margin: 0 }` for the current setup, switches the document to print layout (each computed page is a block of the exact page size with `break-after: page`; the zoom transform is removed; the desk background, ruler, outline, toolbar, status bar, panels, comment cards, highlights, find marks and margin guides are hidden), and calls `window.print()`; the layout returns to normal afterwards. Header, footer, page numbers and footnotes print as drawn. Wire the toolbar's Print button, Mod+P and the panel's "Print or save as PDF". In Firefox, as the digest decides, first show "For exact pages, print from a Chromium-based browser" and then proceed.
**Acceptance tests:** `tests/editor/print.spec.ts`: "the PDF has as many pages as the editor", "the first and last words of each PDF page match the page report" (a two-page document here; the fixtures follow in P4-18), "the PDF page size is the paper size", "chrome, ruler and margin guides are absent from the PDF", "the editor returns to its zoom after printing".
**Out of scope:** A server-side PDF.
**Verification:** `kukulu_verify`; `npm run test:editor`.
**Depends on:** P4-14

### P4-16: Page numbers in the outline and status bar

**Goal:** Show real page numbers beside the outline and "Page X of Y" in the status bar.
**Files touched:** `client/ui/outlineRail.ts`, `client/ui/statusBar.ts`, `tests/editor/outline.spec.ts`
**Design constraints:** SPEC 2 ("outline with page numbers, word and page count") and the mock's status bar ("Page 1 of 9", "2,418 words"); rules 11, 17. Each outline row's page comes from `pageOf` with the current breaks and order; the rail updates after every repagination. The status bar shows "Page X of Y", where X is the page of the selection (or of the top of the viewport when the editor is not focused) and Y the page count.
**Acceptance tests:** `tests/editor/outline.spec.ts` adds: "outline rows show the page of their heading", "a heading pushed to the next page updates its number", "the status bar reads Page X of Y for the selection".
**Out of scope:** A go-to-page control.
**Verification:** `kukulu_verify`; `npm run test:editor`.
**Depends on:** P4-08

### P4-17: Fidelity fixtures

**Goal:** Generate the five fixture documents the page-fidelity test reads.
**Files touched:** `tools/gen-fixtures.mjs`, `docs/fixtures/fidelity/plain-50.json`, `docs/fixtures/fidelity/tables.json`, `docs/fixtures/fidelity/footnotes.json`, `docs/fixtures/fidelity/images.json`, `docs/fixtures/fidelity/a4-750.json`, `docs/fixtures/fidelity/README.md`
**Design constraints:** SPEC 6.5 "Page-fidelity test". `tools/gen-fixtures.mjs fidelity` writes, deterministically (a seeded generator of its own; the same output on every run): a 50-page plain document (headings and paragraphs); one with tables that cross pages (header rows included); one with footnotes on several pages; one with images near page ends (small PNGs generated by the tool and stored in the fixture as base64 beside the body, which the in-memory server loads; the body itself holds only `imageId`s); and one A4 document with 750 mil margins. Each file is `{ setup: DocSetup, body: <the document object>, images: [...] }` under schema version 1, with valid block ids and text made of distinct numbered words (so the first and last eight words of every page are unique). Text is fictional filler; no real company, product or person. The README states how to regenerate.
**Acceptance tests:** None (data). Acceptance: `node tools/gen-fixtures.mjs fidelity && git diff --exit-code docs/fixtures/fidelity/` after the commit.
**Out of scope:** The test (P4-18); `.docx` fixtures (P7-08).
**Verification:** `kukulu_verify`.
**Depends on:** P3-07

### P4-18: Page-fidelity test

**Goal:** Prove that what is on screen is what prints.
**Files touched:** `tests/editor/fidelity.spec.ts`, `tests/editor/lib/pdfText.ts`, `tools/harness/harness.ts`
**Design constraints:** SPEC 6.5 "Page-fidelity test", verbatim: for each of the five fixtures in `docs/fixtures/fidelity/`, load it in the harness, read the editor's page count and the first and last eight words of every page (`window.nebulaDocs.pageReport()`), produce a PDF with Chromium's `page.pdf({ preferCSSPageSize: true })` through the print layout of P4-15, extract its text per page (with the reader the digest's "Print recipe" names, in `tests/editor/lib/pdfText.ts`), and require the same page count and the same first and last eight words on every page. Then repeat at zoom 50 and 200 and require identical editor results. Words belonging to the header, footer, page number and footnotes are excluded on both sides by the same rule. `tools/harness/harness.ts` gains `loadFixture(name)`. The test's timeout must not be written as a number that is also a tunable's value (rule 9).
**Acceptance tests:** `tests/editor/fidelity.spec.ts`: "plain-50: PDF pages equal editor pages", "tables: PDF pages equal editor pages", "footnotes: PDF pages equal editor pages", "images: PDF pages equal editor pages", "a4-750: PDF pages equal editor pages", and for each fixture "<name>: identical at zoom 50 and 200".
**Out of scope:** Weakening the comparison. If a fixture fails, the pagination code is fixed, not the test; a failure that survives two honest attempts blocks this task with the failing pages listed.
**Verification:** `kukulu_verify`; `npm run test:editor` (through `kukulu_verify` it has a 30-minute timeout).
**Depends on:** P4-15, P4-17

### P4-19: Thumbnails on home

**Goal:** Replace the placeholder sheets on `/home/` with the real first page of each recent document.
**Files touched:** `client/ui/thumbs.ts`, `client/main.ts`, `client/ui/pages.css`, `tests/editor/thumbs.spec.ts`
**Design constraints:** SPEC 8 Phase 4 ("the first page rendered small from the stored body by the client") and `docs/mock/Main.dc.html`; rules 11, 17, 22. On the `library` mount, for each placeholder sheet (it carries `data-doc-id`), fetch the head with `getServer().readHead`, render the document read-only in a hidden editor at full page size, paginate, and show page 1 in the 155 by 201 px frame under a `transform: scale(...)` computed from the frame and `pageBox`; nothing is editable or focusable and the frame stays `aria-hidden`. Thumbnails load one after another, after the fonts, and a failure leaves the placeholder. The sheets already carry `data-doc-id` (P2-08), so no server file changes.
**Acceptance tests:** `tests/editor/thumbs.spec.ts`: "a thumbnail shows the first page of the document at the frame's scale", "the thumbnail is not focusable or editable", "a failed head leaves the placeholder".
**Out of scope:** Server-rendered thumbnails.
**Verification:** `kukulu_verify`; `npm run test:editor`.
**Depends on:** P4-08

### P4-20: Tune paging.debounceMs and paging.budgetMs

**Goal:** Measure repagination after a keystroke on the 50-page fixture and settle the two paging values.
**Files touched:** `sp/lib/config.ts`, `docs/tuning.md`, `tests/editor/paging-budget.spec.ts`
**Design constraints:** SPEC 5 marks `paging.debounceMs` (60) and `paging.budgetMs` (150) as assumptions: "Repaginate after a keystroke within the budget on a 50-page document". Follow the tuning protocol in CLAUDE.md. Measure on the harness with `plain-50`: the time from a keystroke in the middle of the document to the finished repagination, median and 95th percentile of 50 keystrokes, with the defaults (before). If the 95th percentile is over the budget, first make the plugin cheaper (reuse more of the earlier breaks); change a value only when the code cannot meet it, and then measure again (after). The numbers stay in `sp/lib/config.ts` only. Add `tests/editor/paging-budget.spec.ts`, which asserts the median stays under `config.paging.budgetMs` read from config (generous enough not to flake: the median, not the worst case). Append both keys to `docs/tuning.md` with before, measured, after and why.
**Acceptance tests:** `tests/editor/paging-budget.spec.ts`: "median repagination on plain-50 is within the paging budget".
**Out of scope:** Other tunables.
**Verification:** `kukulu_verify`; `npm run test:editor`. Record before and after in the commit message and the progress log.
**Depends on:** P4-18

### P4-21: Phase 4 walk

**Goal:** Write the live walk for pages, setup and print.
**Files touched:** `tools/walks/phase4.mjs`
**Design constraints:** SPEC 6.8 "Live walk" and its sandbox. In a sandbox document: paste enough text for three pages and read `data-page-count`; open `/d/<id>/setup/` and see the panel; set the left margin to 1.5 in and see the page count change, then set it back; switch the footer to "Page X of Y, right" and read it on page 2; set zoom to 50 and 200 and confirm `pageReport()` is unchanged; produce a PDF with `page.pdf({ preferCSSPageSize: true })` and compare its page count with the editor's; open `/home/` and confirm a thumbnail rendered. The walk also exports `measureRepagination(page)`, which P4-22 uses: it loads the `plain-50` fixture body into a sandbox document and returns the median time from a keystroke to the finished repagination on the live Space.
**Acceptance tests:** None offline. Acceptance: `node --check tools/walks/phase4.mjs` and the walk passing live in P4-22.
**Out of scope:** Publishing.
**Verification:** `kukulu_verify`.
**Depends on:** P4-19, P4-16, P4-13

### P4-22: Phase 4 publish, live walk and repagination measurement

**Goal:** Publish Phase 4, walk it, and record repagination time on the live Space.
**Files touched:** `docs/publish-log.md`, `docs/tuning.md`
**Design constraints:** SPEC 6.8 and 8 Phase 4 ("The Phase 4 publish task also measures repagination time on the 50-page fixture and records it"); the publish, session and live walk protocols, message `"P4-22"`, at most 3 publishes. Run the walks `phase1` to `phase4`. Then run the measurement from `tools/walks/phase4.mjs` and append the live median to the `paging.budgetMs` row of `docs/tuning.md` and to the progress log. Without a session, record `Session: UNAVAILABLE (human)` and the measurement as not taken.
**Acceptance tests:** The four walks pass live, or the task ends with one of the protocol's recorded outcomes.
**Out of scope:** The forbidden `sf` commands listed in the publish protocol; changing a tunable here.
**Verification:** `kukulu_verify`; `npm run space:status`.
**Depends on:** P4-21

### P4-23: Phase 4 end: push and manual check

**Goal:** Push the branch and list what a human must check.
**Files touched:** `docs/manual-checks.md`
**Design constraints:** SPEC 8 Phase 4 and the phase end protocol. Append "Phase 4": the editor matches `Editor.dc.html`; change the left margin to 1.5 in and watch the page count change; print to PDF and compare three pages by eye. Each `NOT VERIFIED (human)`.
**Acceptance tests:** None.
**Out of scope:** Doing the check.
**Verification:** `kukulu_verify`; `git push` succeeds; the log line `Manual check: NOT VERIFIED (human)` is written.
**Depends on:** none

## Phase 5 — History

### P5-01: Phase 5 wiring: the snapshot seam

**Goal:** Extend the server seam so the client can read a past version.
**Files touched:** `client/platform/server.ts`, `tools/harness/memoryServer.ts`, `tests/editor/server.spec.ts`
**Design constraints:** SPEC 6.2 "Reading" (`snapshots.read(actor, id, rev)`) and the editor transport protocol; rules 11, 17, 19. Add to `type Server`: `readSnapshot(docId, rev): Promise<{ body: string; rev: number; title: string; setup: DocSetup }>`, implemented over the operation `doc.snapshot` on the transport the digest names (P5-04 adds the endpoint). The in-memory server keeps every saved revision and answers from it; an unknown revision rejects with `not_found`.
**Acceptance tests:** `tests/editor/server.spec.ts` adds: "readSnapshot returns the body saved at that revision", "an unknown revision is not_found".
**Out of scope:** Restore, name and copy, which are server-rendered forms (P5-04, P5-06).
**Verification:** `kukulu_verify`; `npm run test:editor`.
**Depends on:** P4-01

### P5-02: Data: snapshot list, read and pruning on save

**Goal:** List and read versions, and prune automatic snapshots whenever a save takes one.
**Files touched:** `sp/data/snapshots.ts`, `sp/data/bodies.ts`
**Design constraints:** SPEC 6.2 "History" and "Maintenance" (every state the cron cleans is also right if it never runs) and 5 (`snapshot.keepAuto`); rules 3, 4, 7, 9, 10. `snapshots.list(actor, id, page)` needs `doc.history` and returns `VersionRow[]` newest first, the head first with `current: true`, `config.limits.pageSize` per page; a reader without the capability gets `NotFound`. `snapshots.read(actor, id, rev)` needs `doc.history` and returns the body (joined chunks of that snapshot's `bodyKey`, or the head when `rev` is the head's), the title and the document's setup. In `bodies.save`, immediately after a snapshot row is inserted, call `pruneAuto(<this document's snapshots>, config.snapshot.keepAuto)` and delete each returned snapshot and its chunks, one write at a time; a named, `pre_restore` or `import` snapshot is never deleted. Record the word count on every snapshot row.
**Acceptance tests:** No unit tests (platform-only code); `pruneAuto` is tested in `tests/lib/versions.test.ts`. Walked live by P5-07.
**Out of scope:** Restore, name, copy (P5-03).
**Verification:** `kukulu_verify`.
**Depends on:** P3-11

### P5-03: Data: name, restore, copy to new

**Goal:** Name a version, restore one, and make a new document from one.
**Files touched:** `sp/data/snapshots.ts`
**Design constraints:** SPEC 6.2 "History"; rules 3, 4, 7, 9, 10. `snapshots.name(actor, id, rev, label, nowMs)` needs `doc.history`; the label passes `validateTitle` with `config.limits.titleMax`; the snapshot's kind becomes `named`. `snapshots.restore(actor, id, rev, nowMs)` needs `doc.restore_version` (`rev` may be the head's own); the lock must be acquirable by the actor without breaking it (`mayAcquire(lockState(...), false)`), else `Conflict` with code `locked`; then, in order: insert a `pre_restore` snapshot pointing at the head's `bodyKey` (the head's chunks are therefore kept), write the chosen snapshot's body under `bodyKeyFor(id, rev + 1)`, and update the `documents` row last (`rev + 1`, the new key, size, word count, `lastEditedBy`, `updatedAt`, `lastSnapshotAt`); write an audit row `doc.restore`. `snapshots.copyToNew(actor, id, rev, nowMs)` needs `doc.history` on the source and `doc.create`; it creates a document owned by the actor, in no folder, titled "<title> (copy)", private, with the snapshot's body under its own key and the source's page setup, and returns its id.
**Acceptance tests:** No unit tests (platform-only code). Walked live by P5-07 (restore leaves a "Before restore" version above the restored one).
**Out of scope:** Deleting a named version (SPEC lists no such function).
**Verification:** `kukulu_verify`.
**Depends on:** P5-02

### P5-04: History actions and endpoint

**Goal:** Expose naming, restoring and copying as form actions, and reading a version to the editor.
**Files touched:** `sp/actions/snapshots.ts`, `sp/app/api/doc/`
**Design constraints:** Rules 7, 10, 12; the editor transport protocol. Mutations `nameVersion`, `restoreVersion`, `copyVersion` in `sp/actions/snapshots.ts`, each with `rateLimit: config.rate.write` on the `mutation(` line, inside `guard`, calling `requireActor(ctx)` and one data function. The read operation `doc.snapshot` goes on the transport the digest names: a `query` in `sp/actions/snapshots.ts`, or a `GET` handler under `sp/app/api/doc/`; touch only the directory the recipe names.
**Acceptance tests:** No unit tests (platform-only code). The constraint `mutations-throttled` passes.
**Out of scope:** Pages.
**Verification:** `kukulu_verify`.
**Depends on:** P5-03

### P5-05: Client: read-only preview mount

**Goal:** Render a past version read-only, on pages, for the history preview.
**Files touched:** `client/main.ts`, `client/ui/preview.ts`, `tests/editor/preview.spec.ts`
**Design constraints:** SPEC 6.3 (`/d/[id]/history/[rev]/`: read-only preview) and `docs/mock/History.dc.html`; rules 11, 17, 22. A new mount kind `preview`: the element carries `data-doc-id` and `data-rev`; the client calls `getServer().readSnapshot`, renders the body with the same schema, fonts and pagination as the editor, non-editable, with no toolbar, outline, lock, saver or draft buffer, under a line "Read-only preview". It never acquires the lock and never saves.
**Acceptance tests:** `tests/editor/preview.spec.ts`: "the preview shows the body of the requested revision", "the preview is not editable", "the preview acquires no lock and saves nothing", "the preview is paginated like the editor".
**Out of scope:** Comparing versions.
**Verification:** `kukulu_verify`; `npm run test:editor`.
**Depends on:** P5-01, P4-08

### P5-06: Pages: version list and preview

**Goal:** Build `/d/[id]/history/` and `/d/[id]/history/[rev]/`.
**Files touched:** `sp/app/d/[id]/history/page.tsx`, `sp/app/d/[id]/history/[rev]/page.tsx`, `sp/ui/versionList.tsx`, `sp/app/app.css`
**Design constraints:** SPEC 6.3 (both `doc.history`; otherwise the 404 page), 6.6 (History uses the document shell: the 48 px title bar with the breadcrumb and a "Back to document" link, a centered column up to 760 px, no cards on rounded gray grounds) and `docs/mock/History.dc.html` for content; rules 5, 7, 10, 11. `h1` "Version history". The list: each version's label ("Current version (N)", "Version N", or its name), its kind as text (Current, Automatic, Named, Before restore, Import), time, author, word count; the selected one marked with `aria-current`. Under the list the retention sentence from the mock, with the interval and the count read from `config` and written as words ("Automatic versions are saved at most every 10 minutes while someone is editing, and whenever a different person saves. The newest 200 are kept. Named versions are kept until you delete them." is the wording; compute the two numbers). On `/d/[id]/history/[rev]/`: the heading "Version N" with its name, a Name field with Rename (bound to `nameVersion`), "Make a copy" (`copyVersion`; the result page links to the new document), "Restore this version" (`restoreVersion`) with the sentence "Restoring keeps everything. The current text is saved as its own version first, so you can come back to it.", and the element `data-nebula-mount="preview"` with `data-doc-id` and `data-rev`. A locked document shows why restore is unavailable.
**Acceptance tests:** No unit tests (platform-only code). Walked live by P5-07.
**Out of scope:** Diffs between versions.
**Verification:** `kukulu_verify`.
**Depends on:** P5-04

### P5-07: Phase 5 walk

**Goal:** Write the live walk for version history.
**Files touched:** `tools/walks/phase5.mjs`
**Design constraints:** SPEC 6.8 "Live walk" and its sandbox. In a sandbox document: save text A; open the history page of the current version and choose "Restore this version" (restoring the head is allowed and is the walk's way to get a kept version inside the snapshot interval: it leaves a "Before restore" version holding A); change the text to B and save; open `/d/<id>/history/`, choose the "Before restore" version, name it "Walk checkpoint", and see the read-only preview holding A; "Make a copy" and find the copy on `/home/`; "Restore this version" and find a second "Before restore" entry above it and the editor holding A at a higher version number. As Dev Okafor through "View as", the history URL of the sandbox document is the 404 page. Return to the home account.
**Acceptance tests:** None offline. Acceptance: `node --check tools/walks/phase5.mjs` and the walk passing live in P5-08.
**Out of scope:** Publishing.
**Verification:** `kukulu_verify`.
**Depends on:** P5-06, P5-05

### P5-08: Phase 5 publish and live walk

**Goal:** Publish Phase 5 and walk it.
**Files touched:** `docs/publish-log.md`
**Design constraints:** SPEC 6.8; the publish, session and live walk protocols, message `"P5-08"`, at most 3 publishes. Run the walks `phase1` to `phase5`.
**Acceptance tests:** The five walks pass live, or the task ends with one of the protocol's recorded outcomes.
**Out of scope:** The forbidden `sf` commands listed in the publish protocol.
**Verification:** `kukulu_verify`; `npm run space:status`.
**Depends on:** P5-07

### P5-09: Phase 5 end: push and manual check

**Goal:** Push the branch and list what a human must check.
**Files touched:** `docs/manual-checks.md`
**Design constraints:** SPEC 8 Phase 5 and the phase end protocol. Append "Phase 5": restore an earlier version and find a "Before restore" version above it; name a version and find the name in the list. Each `NOT VERIFIED (human)`.
**Acceptance tests:** None.
**Out of scope:** Doing the check.
**Verification:** `kukulu_verify`; `git push` succeeds; the log line `Manual check: NOT VERIFIED (human)` is written.
**Depends on:** none

## Phase 6 — Sharing, comments, notifications

### P6-01: Phase 6 wiring: the thread seam

**Goal:** Extend the server seam with the thread operations before the server and the client build their halves in parallel.
**Files touched:** `client/platform/server.ts`, `tools/harness/memoryServer.ts`, `tools/harness/harness.ts`, `tests/editor/server.spec.ts`
**Design constraints:** SPEC 6.2 "Threads", 6.6 "Comments" and the types of P3-03 (`Anchor`, `AnchorUpdate`, `ThreadView`, `CommentView`); rules 11, 17, 19. Shared wiring: no streamed task edits `client/platform/server.ts`. Add to `type Server`, each returning the document's full, fresh `ThreadView[]` (open and resolved, ascending thread id): `listThreads(docId)`, `createThread(docId, anchor: Anchor, body: string)`, `reply(docId, threadId, body)`, `editComment(docId, commentId, body)`, `deleteComment(docId, commentId)`, `resolveThread(docId, threadId)`, `reopenThread(docId, threadId)`. The default implementation rejects with `not_wired` until P6-22. The in-memory server implements them with the server's rules: creating a thread never changes `rev`; a deleted comment stays as `deleted: true` with an empty body; a thread whose only comment is deleted is removed; `save` applies `anchors` to the named threads of that document only. `window.nebulaHarness` gains `setViewer({ name, caps })` and `seedThreads(docId, threads)`, so tests can act as an owner, a commenter and a viewer; the in-memory server computes `mine`, `canDelete` and `canResolve` for that viewer.
**Acceptance tests:** `tests/editor/server.spec.ts` adds: "createThread adds an open thread and leaves rev unchanged", "a deleted comment stays as deleted", "deleting a thread's only comment removes the thread", "save applies anchor updates to that document's threads only".
**Out of scope:** Server data (P6-06); the comments UI.
**Verification:** `kukulu_verify`; `npm run test:editor`.
**Depends on:** P5-01

### P6-02: Core: notifications

**Goal:** Implement who is notified and how a notification is deduplicated.
**Files touched:** `sp/lib/notify.ts`, `tests/lib/notify.test.ts`
**Design constraints:** SPEC 6.1 "sp/lib/notify.ts" and 6.6 "Notifications"; rules 1, 2, 9, 13, 14 and the core limits. `dedupeKey(kind, documentId, threadId, actorId): string` is `<kind>:<documentId>:<threadId or 0>:<actorId>`. `NotifyFacts = { actorId: number; ownerId: number; editorIds: number[]; participantIds: number[]; threadAuthorId: number; granteeId: number; newOwnerId: number }`. `recipients(kind, facts): number[]`, ascending member id, without duplicates, never including the actor: `shared` to the grantee; `comment` to the owner and the editors with a named grant; `reply` to the earlier participants of the thread; `resolved` to the thread's author; `ownership` to the new owner. Kinds are compared with plain `if` statements; an unknown kind gives an empty list.
**Acceptance tests:** `tests/lib/notify.test.ts`: "the key is stable for the same inputs and differs by kind, document, thread and actor", "shared goes to the grantee", "comment goes to the owner and named editors", "reply goes to earlier participants", "resolved goes to the thread's author", "ownership goes to the new owner", "the actor is never a recipient", "recipients are ascending and unique", "an unknown kind has no recipients".
**Out of scope:** Database access.
**Verification:** `kukulu_verify`.
**Depends on:** P0-02
**Stream:** server

### P6-03: Data: notifications

**Goal:** Write, list and mark notifications.
**Files touched:** `sp/data/notifications.ts`
**Design constraints:** SPEC 6.6 "Notifications" ("One row per recipient per `dedupeKey`") and 6.3; rules 3, 4, 7, 9, 10. `notifications.notify(actor, kind, target: { documentId: number; folderId: number | null; threadId: number | null }, facts, nowMs)`: for each id of `recipients(kind, facts)` in order, look for a row with that member and `dedupeKey(...)`; when none exists create it; when one exists and is read, clear `readAt` and set `createdAt` to now; when one exists and is unread, leave it. `notifications.list(actor, page)` returns the actor's own rows newest first (`createdAt` descending, then id descending), `config.limits.pageSize` per page, each with the actor's display name, the document or folder title and a sentence for its kind ("<name> shared <title> with you", "<name> commented on <title>", "<name> replied on <title>", "<name> resolved your comment on <title>", "<name> made you the owner of <title>"); a notification whose document the member can no longer read shows no title. `notifications.open(actor, id, nowMs)` marks it read and returns where to go (`/d/<id>/` or `/folder/<id>/`); another member's notification is `NotFound`. `notifications.unreadCount(actor)`. `config.notify.email.enabled` is false and no email path exists.
**Acceptance tests:** No unit tests (platform-only code). Walked live by P6-23.
**Out of scope:** Pages (P6-12).
**Verification:** `kukulu_verify`.
**Depends on:** P6-02
**Stream:** server

### P6-04: Data: grants and general access

**Goal:** Share a document or a folder with a named person, remove a grant, and set a document's organization-wide access.
**Files touched:** `sp/data/grants.ts`
**Design constraints:** SPEC 6.2 "Sharing" and 2 (an organization-wide access level that never applies to guests); rules 3, 4, 7, 9, 10, 15. `grants.shareSet(actor, targetKind, targetId, memberId, role, nowMs)` needs `doc.share` or `folder.share` by kind; the target member must be active (`Invalid` code `not_active` otherwise) and must not be the owner; creates the grant or updates its role (there is no upsert: read, then create or update); writes one audit row and a `shared` notification (for a folder grant the notification carries `folderId`). `grants.shareRemove(actor, targetKind, targetId, memberId, nowMs)` deletes the grant and writes one audit row; it sends no notification, since SPEC defines no kind for a removal (see Spec issues). `grants.shareGeneralAccess(actor, documentId, access, nowMs)` needs `doc.share`, sets `documents.generalAccess`, and writes one audit row. Guests are unaffected by general access because `effectiveRole` says so; nothing here special-cases them.
**Acceptance tests:** No unit tests (platform-only code). `tests/rules/rules.test.ts` "admin, manage, share and transfer functions write an audit row" passes with these. Walked live by P6-23.
**Out of scope:** Ownership (P6-05).
**Verification:** `kukulu_verify`.
**Depends on:** P6-03
**Stream:** server

### P6-05: Data: ownership transfer and people with access

**Goal:** Transfer a document's ownership and list who can reach a document and why.
**Files touched:** `sp/data/grants.ts`
**Design constraints:** SPEC 6.2 "Sharing" and `docs/mock/Share.dc.html` ("Comes from"); rules 3, 4, 7, 10, 15. `grants.transferOwnership(actor, documentId, newOwnerId, nowMs)` needs `doc.transfer` (the owner, or an active admin with no role on the document; it works on a trashed document); the new owner must be active; sets `ownerId`, removes any grant the new owner held on the document, gives the previous owner an `editor` grant when the previous owner is active and the actor is that owner (an admin's recovery transfer gives the departed owner nothing), writes one audit row and an `ownership` notification. `grants.listAccess(actor, documentId)` needs `doc.share` and returns rows in this order: the owner; then people with a direct grant; then people whose access comes from an ancestor folder, each with `name`, `orgRoleLabel`, `roleLabel` of their effective role, `from` ("Created the document", "Added by <name>, <date>", `Folder "<path>"`) and `editable` (true only for a direct grant). `grants.listFolderAccess(actor, folderId)` needs `folder.share` and returns the folder's direct grants.
**Acceptance tests:** No unit tests (platform-only code). Walked live by P6-23.
**Out of scope:** Pages (P6-11).
**Verification:** `kukulu_verify`.
**Depends on:** P6-04
**Stream:** server

### P6-06: Data: threads — create, reply, list

**Goal:** Let a signed-in commenter start a thread on a passage and reply to one.
**Files touched:** `sp/data/threads.ts`, `sp/data/bodies.ts`
**Design constraints:** SPEC 6.2 "Threads" and 6.6; rules 3, 4, 7, 9, 10. `threads.create(actor, documentId, anchor, body, nowMs)` needs `doc.comment`; `Invalid` with the codes of `validateAnchor(anchor, config.limits.quoteMax)` and `validateComment(body, config.limits.commentMax)`; inserts the thread (`revAtCreate` the document's `rev`) and its first comment, sends a `comment` notification, and never changes `documents.rev` or the body. `threads.reply(actor, documentId, threadId, body, nowMs)` needs `doc.comment`, checks that the thread belongs to the document, and sends a `reply` notification to the earlier participants. `threads.list(actor, documentId)` needs `doc.read` and returns `ThreadView[]` in ascending thread id with comments in ascending id; the booleans are computed here for this actor: `mine`, `canDelete` (the comment's author who can still comment, or anyone who can `comment.delete_any`), `canResolve` (`thread.resolve` with the thread's author as `authorId`); a deleted comment has `deleted: true` and an empty body. `bodies.readHead` now fills `threads` from `threads.list`. `limits.openThreadsMax` is a warning the client shows, never a block here.
**Acceptance tests:** No unit tests (platform-only code). Walked live by P6-23.
**Out of scope:** Edit, delete, resolve (P6-07).
**Verification:** `kukulu_verify`.
**Depends on:** P6-03
**Stream:** server

### P6-07: Data: threads — edit, delete, resolve, reopen; anchors on save

**Goal:** Finish the thread life cycle and make a save carry refreshed anchors.
**Files touched:** `sp/data/threads.ts`, `sp/data/bodies.ts`
**Design constraints:** SPEC 6.2 "Threads" and "Saving" (the last step); rules 3, 4, 7, 10. `threads.editComment(actor, documentId, commentId, body, nowMs)` needs `comment.edit_own` (the author only) and sets `editedAt`. `threads.deleteComment(actor, documentId, commentId, nowMs)`: the author, or the owner through `comment.delete_any`; the row is kept with `deletedAt` set (it renders as "Comment deleted"); a thread whose only comment is deleted is removed with it. `threads.resolve(actor, documentId, threadId, nowMs)` and `reopen(...)` need `thread.resolve`; resolve sets the status, `resolvedBy` and `resolvedAt` and sends a `resolved` notification to the thread's author. Every function checks that the comment or thread belongs to the document it was called with. In `bodies.save`, replace the placeholder of step 9: for each `AnchorUpdate`, when the thread belongs to this document and is open, set `startOffset` and `endOffset`; updates naming a thread of another document are ignored silently.
**Acceptance tests:** No unit tests (platform-only code). Walked live by P6-23.
**Out of scope:** The cards (client stream).
**Verification:** `kukulu_verify`.
**Depends on:** P6-06
**Stream:** server

### P6-08: Maintenance tick and the cron route

**Goal:** Purge, prune and unlock once a day, behind a secret.
**Files touched:** `sp/data/maintenance.ts`, `sp/app/api/cron/daily/scheduled/route.ts`
**Design constraints:** SPEC 6.2 "Maintenance", 6.3 (the cron row), rule 8 (`"anyone"` appears only in `sp/app/page.tsx` and under `sp/app/api/cron/`) and rule 26; rules 3, 4, 10. `maintenance.tick(nowMs)` takes no actor (a SPEC 6.2 exception): deletes every trashed document for which `purgeDue(nowMs, trashedAt, config.trash.keepDays)` is true, with its chunks, snapshots, grants, threads, comments, stars, opens and images; applies `pruneAuto` with `config.snapshot.keepAuto` to every document; clears locks older than `config.lock.ttlMs`. It works in bounded passes (at most `config.limits.pageSize` documents per kind of work per run), so one run cannot exhaust a request. The route is a literal path, `GET` only, public to the platform but answering 404 unless the bearer header equals the Space variable `CRON_KEY` or, when set, `CRON_SECRET`; on a match it runs the tick with the time from `sp/platform/clock.ts` and responds 204. The secret is read as the digest says and is never logged, echoed or returned.
**Acceptance tests:** No unit tests (platform-only code). Run live once by P9-08.
**Out of scope:** `sf env set`; scheduling the cron.
**Verification:** `kukulu_verify`.
**Depends on:** P3-11
**Stream:** server

### P6-09: Data: admin counts and document lists

**Goal:** Give the admin page its numbers and its recovery list without ever returning a body.
**Files touched:** `sp/data/org.ts`, `sp/data/documents.ts`
**Design constraints:** SPEC 6.2 "Admin" (`adminListDocuments`: titles, owners, sizes, trash state; never a body) and `docs/mock/Admin.dc.html`; rules 3, 4, 7, 9, 10, 15. `org.adminCounts(actor, nowMs)` needs `org.manage` and returns people (members, guests, pending), documents (total, in the trash), storage (text bytes from `documents.sizeBytes` and snapshot sizes; image bytes from `images.sizeBytes`), and the counts of `doc.save` and `doc.conflict` audit rows in the last `config.admin.countDays` days. `documents.adminListDocuments(actor, nowMs)` needs `doc.list_meta` and returns two lists of `{ id, title, ownerName, sizeBytes, updatedAt }`: documents owned by a deactivated member, and trashed documents with `daysLeft`. Each is a rule-15 name and writes one audit row per call (`admin.counts`, `admin.list_documents`). An admin's `transferOwnership` and `restoreFromTrash` already exist; nothing here reads `bodyChunks`.
**Acceptance tests:** No unit tests (platform-only code). `tests/rules/rules.test.ts` rule-15 test passes. Walked live by P6-23.
**Out of scope:** The page (P6-13).
**Verification:** `kukulu_verify`.
**Depends on:** P2-06
**Stream:** server

### P6-10: Actions and endpoints: sharing, threads, notifications, recovery

**Goal:** Expose this phase's operations: form actions for the pages, and the thread operations for the editor.
**Files touched:** `sp/actions/grants.ts`, `sp/actions/threads.ts`, `sp/actions/notifications.ts`, `sp/actions/documents.ts`, `sp/app/api/doc/`
**Design constraints:** Rules 7, 10, 12 and the editor transport protocol. Form mutations (`rateLimit: config.rate.write` on the `mutation(` line, inside `guard`, one data call each): `shareSetGrant`, `shareRemoveGrant`, `shareSetGeneralAccess`, `transferDocument`, `shareFolderSet`, `shareFolderRemove` in `grants.ts`; `adminRestoreDocument` and `adminTransferDocument` in `documents.ts` (they call `restoreFromTrash` and `transferOwnership` with the admin actor). Editor operations on the transport the digest names, each returning the fresh `ThreadView[]`: `thread.list`, `thread.create`, `thread.reply`, `comment.edit`, `comment.delete`, `thread.resolve`, `thread.reopen` (a `query` and mutations in `sp/actions/threads.ts`, or handlers under `sp/app/api/doc/` with the JSON and `Origin` checks; touch only the directory the recipe names). `sp/actions/notifications.ts` is added only if a page needs a mutation; opening a notification is a page (P6-12).
**Acceptance tests:** No unit tests (platform-only code). The constraint `mutations-throttled` passes.
**Out of scope:** `client/platform/server.ts` (P6-22).
**Verification:** `kukulu_verify`.
**Depends on:** P6-07, P6-09
**Stream:** server

### P6-11: Pages: share, and folder sharing

**Goal:** Build `/d/[id]/share/` and the folder page's sharing section.
**Files touched:** `sp/app/d/[id]/share/page.tsx`, `sp/app/folder/[id]/page.tsx`, `sp/ui/accessTable.tsx`, `sp/app/app.css`
**Design constraints:** SPEC 6.3 (`/d/[id]/share/`, `doc.share`; a non-owner gets the 404 page), 6.6 (Share uses the document shell: title bar, "Back to document", a centered column up to 760 px, no gray rounded cards; access is written exactly "Owner", "Can edit", "Can comment", "Can view") and `docs/mock/Share.dc.html` for content; rules 5, 7, 10, 11. `h1` `Share "<title>"`. Section "Everyone at <organization>": a select "Members who are not listed below" (No access, Can view, Can comment, Can edit) with Save, and the sentence "Guests never get access this way. A guest sees a document only when you add them by name." Section "People with access": a table of Person (name and organization role), Role on this document, Comes from, Change (a role select and Remove for direct grants only; for folder access the note "Change it on the folder"). "Add a person": a select of active members and guests not yet listed, a role select, Add; and the sentence about joining first. Section "Ownership": who owns it, "Transfer to" (active members and admins) with "Transfer ownership", and "Every change on this page is recorded in the audit log with your name and the time." On `/folder/[id]/`, for the folder's owner, add a "Share this folder" section with the same add, role and remove controls and the sentence that documents in the folder inherit the access.
**Acceptance tests:** No unit tests (platform-only code). Walked live by P6-23.
**Out of scope:** Link sharing (a non-goal).
**Verification:** `kukulu_verify`.
**Depends on:** P6-10
**Stream:** server

### P6-12: Pages: notifications and the rail count

**Goal:** Build the notification list, the page that opens one, and the unread count in the rail.
**Files touched:** `sp/app/notifications/page.tsx`, `sp/app/notifications/[id]/page.tsx`, `sp/data/shell.ts`, `sp/ui/rail.tsx`
**Design constraints:** SPEC 6.3 (`/notifications/`, `/notifications/[id]/`: opening one marks it read and redirects to its document) and 6.6 "Notifications"; rules 5, 7, 10, 11. `/notifications/` is a `LibraryShell` page with `h1` "Notifications": each row is a link to `/notifications/<id>/` with its sentence and time, unread ones marked with the word "New" (not by color alone), an empty state, and paging. `/notifications/[id]/` calls `notifications.open` and `redirect()`s from the page; an unknown or foreign id is the 404 page. `railData` now returns `unreadCount`, shown beside "Notifications" as in the mock.
**Acceptance tests:** No unit tests (platform-only code). Walked live by P6-23.
**Out of scope:** Email or any outbound notification (a non-goal).
**Verification:** `kukulu_verify`.
**Depends on:** P6-10
**Stream:** server

### P6-13: Admin page: counts and document recovery

**Goal:** Complete `/admin/` with the counts and the recovery list.
**Files touched:** `sp/app/admin/page.tsx`, `sp/ui/counts.tsx`, `sp/app/app.css`
**Design constraints:** SPEC 6.3 (`/admin/`: counts, people, organization settings, document recovery, demo data), AD-9 in `docs/TDD.md` ("admins recover, they do not read") and `docs/mock/Admin.dc.html` for content, in the library shell look; rules 5, 7, 10, 11. Counts as four plain blocks: People ("N members, N guests, N pending"), Documents ("N in the trash"), Storage ("Text N MB, images N MB"), "Saves, last 7 days" with the number of days read from `config.admin.countDays` ("N conflicts"). Document recovery: the sentence "Admins see titles and owners, never the text. Transferring or restoring a document is recorded in the audit log.", then one row per document of `adminListDocuments`: title, a detail line ("Owner: <name> (deactivated) · last edited <date>" or "In the trash, deleted by <owner> on <date> · N days left"), and one action: "Transfer ownership" (a select of active members and admins, bound to `adminTransferDocument`) or "Restore" (`adminRestoreDocument`), each with an accessible name that includes the title. No link from this section opens a document.
**Acceptance tests:** No unit tests (platform-only code). Walked live by P6-23.
**Out of scope:** Reading a body as an admin.
**Verification:** `kukulu_verify`.
**Depends on:** P6-10
**Stream:** server

### P6-14: Client core: anchors

**Goal:** Implement anchor resolution and refresh.
**Files touched:** `client/lib/anchors.ts`, `tests/client/anchors.test.ts`
**Design constraints:** SPEC 6.1 "client/lib/anchors.ts"; rules 2, 13, 14, 17. `resolveAnchor(anchor, block: { id: string; text: string } | null): { state: "exact" | "moved" | "block" | "detached"; start: number; end: number }`: `detached` (offsets 0 and 0) when `block` is null; `exact` when `block.text.slice(start, end) === quote`; else `moved` with the offsets of the first occurrence of `quote` in `block.text`; else `block` with offsets 0 and 0. An empty quote is `exact` only at its own offsets and otherwise `block`. `refreshAnchors(threads, blocks): { threadId: number; start: number; end: number }[]`: only threads whose state is `moved`, with their new offsets, in ascending thread id; `threads` are `{ id, anchor }` and `blocks` the document's text blocks.
**Acceptance tests:** `tests/client/anchors.test.ts`: "an unchanged quote at its offsets is exact", "a quote that shifted inside its block is moved to its first occurrence", "an edited quote falls back to the block", "a missing block is detached", "text inserted before the quote moves it", "refreshAnchors returns only moved threads", "refreshAnchors is in ascending thread id", "an exact thread is not refreshed".
**Out of scope:** Drawing anything.
**Verification:** `kukulu_verify`.
**Depends on:** P0-03
**Stream:** client

### P6-15: Client core: card layout

**Goal:** Compute where comment cards sit so they never overlap.
**Files touched:** `client/lib/cards.ts`, `tests/client/cards.test.ts`
**Design constraints:** SPEC 6.6 "Comments" ("Cards sit in the desk margin at the vertical position of their anchor ... never overlapping (a later card is pushed down)"); rules 2, 13, 14, 17. `stackCards(cards: { id: number; anchorTop: number; height: number }[], gapPx: number): { id: number; top: number }[]`: ordered by `anchorTop` then `id`; each card's `top` is its `anchorTop`, or the previous card's bottom plus `gapPx` when that is lower; the input is not mutated; the result is in the same order.
**Acceptance tests:** `tests/client/cards.test.ts`: "cards that do not collide sit at their anchors", "a colliding card is pushed below the one above with the gap", "a chain of collisions pushes each card in turn", "equal anchors are ordered by id", "an empty list gives an empty list".
**Out of scope:** DOM.
**Verification:** `kukulu_verify`.
**Depends on:** P0-03
**Stream:** client

### P6-16: Comment highlights

**Goal:** Draw each open thread's anchor in the text, in its resolved state.
**Files touched:** `client/editor/commentDecorations.ts`, `client/editor/editor.ts`, `client/ui/comments.css`, `tests/editor/comment-highlights.spec.ts`
**Design constraints:** SPEC 6.6 "Comments" and `docs/mock/README.md` (comment highlight `#FFE58A`, paragraph tint `#FFF6D6`); rules 11, 17, 21. On open and after every repagination and every change, run `resolveAnchor` for each open thread against its block (found by `data-id`; the block's text is its plain text content) and draw, as decorations that never enter the document: `exact` and `moved` as a highlight on the range; `block` as a tint on the whole block; `detached` draws nothing. Resolved threads draw nothing. The plugin keeps the resolved states in its plugin state, with each anchor's top position in page coordinates, and notifies listeners when they change (the margin reads them). The selected thread's highlight is outlined in the accent color. Highlights are hidden in print (P4-15's print layout already hides them by class).
**Acceptance tests:** `tests/editor/comment-highlights.spec.ts`: "an exact anchor is highlighted on its range", "typing before the quote keeps the highlight on the quote", "editing the quoted words tints the whole paragraph", "deleting the paragraph removes the highlight and reports the thread detached", "a resolved thread draws nothing", "highlights are not in the saved document".
**Out of scope:** Cards (P6-18).
**Verification:** `kukulu_verify`; `npm run test:editor`.
**Depends on:** P6-14, P6-01
**Stream:** client

### P6-17: Starting a thread

**Goal:** Let a person with the comment capability comment on a selection.
**Files touched:** `client/ui/commentComposer.ts`, `client/ui/toolbar.ts`, `client/main.ts`, `tests/editor/comment-create.spec.ts`
**Design constraints:** SPEC 6.6 "Comments" ("Selecting text with `caps.comment` shows Comment"), 6.1 `validateAnchor` and 5 (`limits.commentMax`, `limits.quoteMax`, `limits.openThreadsMax`); rules 9, 11, 17. With `caps.comment` and a non-empty selection inside one text block, a "Comment" button appears by the selection and the toolbar's "Comment on selection" is enabled (Mod+Alt+M does the same); they work in a read-only editor too, since a commenter cannot edit. The composer is a card in the margin with a text area labeled "Comment", Comment and Cancel. The anchor is `{ blockId, start, end, quote }` in the block's plain text; a selection spanning blocks is cut to its first block; a quote longer than `config.limits.quoteMax` is cut to that length from its start. An empty comment or one over `config.limits.commentMax` is refused with a sentence. On success the threads are replaced by the returned list. When the open threads reach `config.limits.openThreadsMax`, a warning line is shown above the cards and commenting still works. Without `caps.comment` there is no control.
**Acceptance tests:** `tests/editor/comment-create.spec.ts`: "a selection with caps.comment shows Comment", "submitting creates a thread anchored to the selected words", "a selection across two blocks anchors to the first", "an empty comment is refused", "a viewer sees no comment control", "a commenter can comment while the editor is read-only", "creating a thread does not change the save state or the revision".
**Out of scope:** Replies and resolving (P6-19).
**Verification:** `kukulu_verify`; `npm run test:editor`.
**Depends on:** P6-16
**Stream:** client

### P6-18: Comment cards in the margin

**Goal:** Show threads as cards beside their anchors.
**Files touched:** `client/ui/commentsMargin.ts`, `client/ui/commentCard.ts`, `client/ui/frame.ts`, `client/ui/comments.css`, `tests/editor/comment-cards.spec.ts`
**Design constraints:** SPEC 6.6 "Comments" and `docs/mock/Editor.dc.html`; rules 11, 17, 22. The desk gains a margin to the right of the page stack; cards are 252 px wide and sit at the vertical position of their anchor (from P6-16's plugin state), placed by `stackCards`, and they scale and scroll with the pages. A line above them counts "N open", "N detached", "N resolved" (the last two are buttons wired in P6-20). A card (`section` labeled "Comment from <author>") shows the author, the time, and the first comment; only the selected thread shows its replies in full and the reply box; other cards show the first comment and "N replies". A `block`-state thread adds the line "Attached to the paragraph. The quoted words changed after this comment." Selecting a card selects its highlight and scrolls it into view, and clicking a highlight selects its card. A deleted comment reads "Comment deleted". Times come from `client/platform/clock.ts` for "today" and "yesterday" wording.
**Acceptance tests:** `tests/editor/comment-cards.spec.ts`: "each open thread has a card at its anchor's height", "two cards at the same height do not overlap", "only the selected card shows replies and the reply box", "a block-state thread shows the attached-to-paragraph line", "clicking a highlight selects its card", "the count line reads open, detached and resolved".
**Out of scope:** Thread actions (P6-19); lists (P6-20).
**Verification:** `kukulu_verify`; `npm run test:editor`.
**Depends on:** P6-17, P6-15
**Stream:** client

### P6-19: Thread actions: reply, edit, delete, resolve, reopen

**Goal:** Make the cards act.
**Files touched:** `client/ui/commentCard.ts`, `client/ui/commentsMargin.ts`, `tests/editor/comment-actions.spec.ts`
**Design constraints:** SPEC 6.2 "Threads" and 6.6; rule 7 (the client never decides access: every control is shown from a boolean the server sent) and rules 11, 17. Reply (a field labeled "Reply to <author>") when `caps.comment`; Edit on a comment with `mine`; Delete on a comment with `canDelete`, after a confirming step inside the card; Resolve on an open thread with `canResolve`; Reopen on a resolved thread with `canResolve`. Each calls its `Server` method and replaces the threads with the returned list; a refusal from the server shows a sentence in the card and changes nothing. An edited comment shows "edited". Enter submits a reply, Shift+Enter adds a line, Escape leaves the field.
**Acceptance tests:** `tests/editor/comment-actions.spec.ts`: "a reply is added to the thread", "the author can edit their comment and it shows edited", "Delete is offered only with canDelete and leaves Comment deleted", "deleting a thread's only comment removes the card", "Resolve hides the card and raises the resolved count", "a viewer sees threads with no reply box and no buttons", "a refused action shows a sentence and keeps the thread".
**Out of scope:** Notifications UI (server pages).
**Verification:** `kukulu_verify`; `npm run test:editor`.
**Depends on:** P6-18
**Stream:** client

### P6-20: Detached and resolved lists, and the narrow layout

**Goal:** Reach detached and resolved threads, and collapse the margin when the desk is narrow.
**Files touched:** `client/ui/commentsPanel.ts`, `client/ui/commentsMargin.ts`, `client/ui/comments.css`, `tests/editor/comment-lists.spec.ts`
**Design constraints:** SPEC 6.6 "Comments" ("`detached` in the list reached from 'N detached', with the original quote"; "Resolved threads are hidden until 'N resolved' is chosen"; "Below 1180 px of desk width the margin collapses to a count that opens the list as a panel"); rules 11, 17, 22. "N detached" opens a panel listing detached threads with the original quote in quotation marks and their comments; "N resolved" lists resolved threads with Reopen where allowed. Below 1180 px of desk width (measured on the desk element with a `ResizeObserver`, never the window) the margin is replaced by one button "N comments" that opens all threads as a panel over the right edge of the desk; highlights stay. The panel is a labeled region, closes with Escape, and returns focus.
**Acceptance tests:** `tests/editor/comment-lists.spec.ts`: "a detached thread is listed with its original quote", "resolved threads appear only after N resolved is chosen", "Reopen returns a thread to the margin", "under 1180 px of desk the margin becomes a count button", "the panel opens from the count and closes with Escape".
**Out of scope:** The layout below 900 px of viewport (P8-07).
**Verification:** `kukulu_verify`; `npm run test:editor`.
**Depends on:** P6-19
**Stream:** client

### P6-21: Refreshed anchors on save

**Goal:** Send the moved anchors with every save so stored offsets follow the text.
**Files touched:** `client/editor/saver.ts`, `tests/editor/comment-anchors-save.spec.ts`
**Design constraints:** SPEC 6.4 "Saving" ("the client sends ... `refreshAnchors(...)`") and 6.1; rules 11, 17. Replace the saver's empty anchors list with `refreshAnchors(openThreads, textBlocks)` computed at the moment the body is serialized. After a successful save, the threads held by the client take the sent offsets, so the next save sends nothing for them. A commenter never saves, so nothing is sent on their behalf.
**Acceptance tests:** `tests/editor/comment-anchors-save.spec.ts`: "typing before a quote sends its new offsets with the next save", "an unmoved thread sends nothing", "after the save the thread is exact and is not sent again", "a block-state or detached thread is never sent".
**Out of scope:** Server application (P6-07).
**Verification:** `kukulu_verify`; `npm run test:editor`.
**Depends on:** P6-16
**Stream:** client

### P6-22: Wire the thread transport into server.ts

**Goal:** Make the thread methods of `client/platform/server.ts` call the endpoints P6-10 published.
**Files touched:** `client/platform/server.ts`
**Design constraints:** The editor transport protocol and the digest's "Transport recipe"; rules 11, 17, 19. Implement `listThreads`, `createThread`, `reply`, `editComment`, `deleteComment`, `resolveThread`, `reopenThread` against `thread.list`, `thread.create`, `thread.reply`, `comment.edit`, `comment.delete`, `thread.resolve`, `thread.reopen`, with the same error mapping as P3-30. The harness keeps the in-memory server.
**Acceptance tests:** No new offline test; `npm run test:editor` stays green. Exercised live by P6-23 and P6-24.
**Out of scope:** Changing the `Server` type.
**Verification:** `kukulu_verify`; `npm run test:editor`.
**Depends on:** P6-10, P6-01

### P6-23: Phase 6 walk

**Goal:** Write the live walk for sharing, comments, notifications and recovery.
**Files touched:** `tools/walks/phase6.mjs`
**Design constraints:** SPEC 6.8 "Live walk" and its sandbox, which is binding: comments are written only in "Flight sandbox" documents; never edit, share, restore or comment on a demo document; never approve Wren Tolliver; never transfer or restore the recovery-list documents; always return to the home account. Steps, in a sandbox document owned by the home account: set general access to "Can view"; add Dev Okafor as "Can comment" and Priya Raman (guest) as "Can view" on this sandbox document; "View as" Dev: the document is in `/shared/`, he selects a phrase and comments, and the editor is read-only for him; return; as the home account see the card and a notification, reply, type before the phrase and see the highlight follow, rewrite the phrase and see the paragraph tint with the attached-to-paragraph line, delete the paragraph and find the thread under "1 detached"; resolve a thread and find it under "resolved"; "View as" Tomas Varga: the document opens read-only through the company-wide level with no comment control; "View as" Priya: she sees this document and no other; set general access to "No access" and confirm Tomas gets the 404 page; `/admin/` shows the counts and the recovery list (read only; press nothing there); `/d/<id>/share/` as Dev is the 404 page. Finish by removing the grants and trashing the sandbox document.
**Acceptance tests:** None offline. Acceptance: `node --check tools/walks/phase6.mjs` and the walk passing live in P6-24.
**Out of scope:** Publishing; the cron (P9-08).
**Verification:** `kukulu_verify`.
**Depends on:** P6-22, P6-13, P6-12, P6-11, P6-21, P6-20

### P6-24: Phase 6 publish and live walk

**Goal:** Publish Phase 6 and walk it.
**Files touched:** `docs/publish-log.md`
**Design constraints:** SPEC 6.8; the publish, session and live walk protocols, message `"P6-24"`, at most 3 publishes. Run the walks `phase1` to `phase6`. `node tools/compiler-mem.mjs` must be at or under 3300 MB before each publish; this phase adds the most server code.
**Acceptance tests:** The six walks pass live, or the task ends with one of the protocol's recorded outcomes.
**Out of scope:** The forbidden `sf` commands listed in the publish protocol; running the cron.
**Verification:** `kukulu_verify`; `npm run space:status`.
**Depends on:** P6-23

### P6-25: Phase 6 end: push and manual check

**Goal:** Push the branch and list what a human must check.
**Files touched:** `docs/manual-checks.md`
**Design constraints:** SPEC 8 Phase 6 and the phase end protocol. Append "Phase 6": as Dev (through "View as" on a sandbox copy), comment on a phrase; as the owner, rewrite around it and see the highlight follow, then delete the paragraph and find the thread under "detached"; a guest never sees a document shared with everyone; with a second real account, a notification arrives for a real person. Each `NOT VERIFIED (human)`.
**Acceptance tests:** None.
**Out of scope:** Doing the check.
**Verification:** `kukulu_verify`; `git push` succeeds; the log line `Manual check: NOT VERIFIED (human)` is written.
**Depends on:** none

## Phase 7 — Import and export

### P7-01: Phase 7 wiring: converter dependencies and the import seam

**Goal:** Add the converter's dependencies and the server seam for import before the converter is built.
**Files touched:** `package.json`, `package-lock.json`, `client/platform/server.ts`, `tools/harness/memoryServer.ts`, `tests/editor/server.spec.ts`
**Design constraints:** SPEC 6.6 "Import", the digest's "Converter choice", rules 19, 23, 24. Add as `dependencies` exactly what the digest names: the pandoc WebAssembly package (GPL-2.0-or-later), or the fallback pair `mammoth` and `docx`; plus `fflate` (MIT) for reading and patching `.docx` archives. Add `docx` as a dev dependency when it is not already a dependency (P7-08 writes fixtures with it, so the fixtures do not come from the converter under test). Extend `type Server` with `importBody(docId, body, wordCount, fileName): Promise<{ rev: number }>`, implemented over the operation `doc.importBody` (P7-05 adds the endpoint); the in-memory server accepts it only for a document still at its first revision, stores the body, and records a version of kind `import` labeled "Imported from <fileName>".
**Acceptance tests:** `tests/editor/server.spec.ts` adds: "importBody fills a new document and records an import version", "importBody is refused on a document that already has saves".
**Out of scope:** The worker (P7-02).
**Verification:** `kukulu_verify`; `npm run test:editor`; `node tools/licenses.mjs`.
**Depends on:** P5-01

### P7-02: Converter worker and lazy loading

**Goal:** Run the converter in a Web Worker that is fetched only on first use.
**Files touched:** `client/convert/worker.ts`, `client/convert/converter.ts`, `tools/build-client.mjs`, `client/ui/converterProgress.ts`, `tests/editor/converter.spec.ts`
**Design constraints:** SPEC 6.6 "Converter loading" and "Export" ("Nothing is sent to the server during a conversion"), 4 (`client/convert/` imports `client/lib/` only) and the digest's "Converter choice" and "Static recipe"; rules 11, 17, 19. `tools/build-client.mjs` builds `client/convert/worker.ts` as a separate file and copies the converter binary beside it (never into the main bundle), to `dist/client/` and on to the published location. `client/convert/converter.ts` exports `convert(request: { from: "docx" | "html"; to: "html" | "docx"; input: Uint8Array | string; files: { name: string; bytes: Uint8Array }[]; referenceDoc: Uint8Array | null }): Promise<{ output: Uint8Array | string; files: { name: string; bytes: Uint8Array }[] }>`; it starts the worker on the first call, reuses it afterwards, and rejects with a plain error whose `code` is `unreadable` when the input cannot be parsed. While the worker and binary load for the first time, `converterProgress.ts` shows the line "Preparing the converter (one time)" (`role="status"`). The worker makes no network request other than fetching its own binary from the same origin. With the fallback pair, the same `convert` signature is served by `mammoth` (docx to html) and `docx` (html to docx) inside the worker.
**Acceptance tests:** `tests/editor/converter.spec.ts`: "the worker and binary are not requested until the first conversion", "the progress line shows during the first load and not the second", "html converts to a docx archive", "a docx converts to html", "garbage bytes reject with unreadable", "no request leaves the harness origin during a conversion".
**Out of scope:** Mapping to and from the editor (P7-03, P7-06).
**Verification:** `kukulu_verify`; `npm run test:editor`.
**Depends on:** P7-01

### P7-03: Document to HTML for export

**Goal:** Build the HTML the converter turns into a Word file.
**Files touched:** `client/convert/exportHtml.ts`, `client/lib/exportModel.ts`, `tests/client/exportModel.test.ts`, `tests/editor/export-html.spec.ts`
**Design constraints:** SPEC 6.6 "Export" ("builds HTML from the document ... Comments are left out") and rule 11 (the HTML string is produced from a detached DOM with `XMLSerializer`, never with `innerHTML` or `outerHTML`); rules 2, 13, 17. `client/lib/exportModel.ts` is pure: `footnoteOrder(refs: string[]): string[]` (note ids in first-reference order, without repeats) and `milToTwips(mil: number): number` (`Math.round(mil * 1.44)`, for the page size and margins of P7-04). `exportHtml(editor): { html: string; files: { name: string; bytes: Uint8Array }[] }`: headings as `h1` to `h4` and the title as a paragraph with class `title`; lists nested as in the document, check lists as lists with checkbox markers; tables with `thead` for header rows and `colspan` and `rowspan`; footnotes in the form the chosen converter reads (references in the text, notes at the end, in `footnoteOrder`); images as files named by `imageId` with their bytes fetched from `imageUrl` (same origin); alignment as a style; a `pageBreak` as the converter's page-break marker; no comment highlight, no page furniture, no block ids.
**Acceptance tests:** `tests/client/exportModel.test.ts`: "footnotes are ordered by first reference", "a repeated reference is listed once", "1000 mil is 1440 twips". `tests/editor/export-html.spec.ts`: "headings, lists and tables are exported with their structure", "merged cells keep their spans", "footnotes are exported in reference order", "comment highlights and page furniture are absent", "images are exported as files".
**Out of scope:** Producing the `.docx` (P7-04).
**Verification:** `kukulu_verify`; `npm run test:editor`.
**Depends on:** P7-02

### P7-04: Reference document and Word export

**Goal:** Produce a `.docx` download styled by a reference document and sized by the page setup.
**Files touched:** `tools/gen-reference-docx.mjs`, `client/convert/reference.docx`, `client/convert/exportDocx.ts`, `tools/build-client.mjs`, `tests/editor/export-docx.spec.ts`
**Design constraints:** SPEC 6.6 "Export" ("runs pandoc to `.docx` with `client/convert/reference.docx` for styles (page size and margins from the page setup), and downloads it"); rules 11, 17, 19. `tools/gen-reference-docx.mjs` writes `client/convert/reference.docx` deterministically: the converter's default reference document with the Normal, Title, Heading 1 to 4, Block Text, Source Code and Footnote Text styles set to the document type of the mock (Source Serif 4 11 pt; title 26 pt; headings 16 and 13 pt; Geist Mono for code). The build copies it beside the worker. `exportDocx(editor, setup, title)`: take `exportHtml`, patch a copy of the reference document's section properties with `fflate` so the page size, orientation and four margins equal the setup (`milToTwips`), call `convert` from html to docx with that reference, and download the result as "<title>.docx" through a Blob URL. With the fallback pair the same sizes are set through the `docx` package's section options. Comments are left out; nothing is sent to the server.
**Acceptance tests:** `tests/editor/export-docx.spec.ts`: "the download is a docx archive named after the title", "its section properties carry the setup's page size and margins", "A4 landscape with 750 mil margins is written as such", "its body holds the document's headings in order", "no request is made to the server during export".
**Out of scope:** The button (P7-07); fonts embedded in the file.
**Verification:** `kukulu_verify`; `npm run test:editor`.
**Depends on:** P7-03

### P7-05: Data and endpoint: import a body

**Goal:** Let a freshly created document receive an imported body with a version of kind `import`.
**Files touched:** `sp/data/bodies.ts`, `sp/actions/bodies.ts`, `sp/app/api/doc/`
**Design constraints:** SPEC 6.6 "Import" ("saved as a new document titled from the file name with a snapshot of kind `import`"), 6.2 and the editor transport protocol; rules 3, 4, 7, 9, 10, 12, 20. `bodies.importBody(actor, id, body, wordCount, fileName, nowMs): { rev: number }`: needs `doc.edit`; the actor must be the owner and the document must still be at `rev` 1 (`Conflict` code `not_new` otherwise); `validateBody` as in `save`; `fileName` passes `validateTitle`; writes the body under `bodyKeyFor(id, 2)`, writes a second copy under that key with the suffix `i` and inserts a `snapshots` row of kind `import` pointing at the copy, labeled "Imported from <fileName>" (a separate copy, so a later save that deletes the old head chunks cannot delete the import version); deletes the empty first body; updates the `documents` row last; writes an audit row `doc.import`. Expose it as the operation `doc.importBody` (`rateLimit: config.rate.save`) on the transport the digest names, with `doc.appendPart` reused when the save protocol is `parts`. Touch only the transport directory the recipe names.
**Acceptance tests:** No unit tests (platform-only code). Walked live by P7-10.
**Out of scope:** Replacing an existing document's body by import (not in SPEC).
**Verification:** `kukulu_verify`.
**Depends on:** P5-02

### P7-06: Word import

**Goal:** Turn a `.docx` file into a new document.
**Files touched:** `client/convert/importDocx.ts`, `client/editor/parseHtml.ts`, `tests/editor/import-docx.spec.ts`
**Design constraints:** SPEC 6.6 "Import" and rule 11 ("Imported HTML reaches the document only through the editor's schema parser"); rules 17, 19. `importDocx(file: File, folderId: number | null)`: read the bytes; `convert` from docx to html; if it rejects with `unreadable`, show exactly "This file could not be read as a Word document." and create nothing. `client/editor/parseHtml.ts` parses the HTML into a detached document with `DOMParser.parseFromString` and then through ProseMirror's schema parser, so anything outside the schema is dropped: links pass `safeHref` or lose the mark; scripts, styles and unknown elements vanish; merged cells keep their spans; footnotes become `footnoteRef` and `footnote` nodes; every block gets a fresh id. Then: `createDocument` titled from the file name without its extension (in the folder when given); upload each image through `putImage` and point its node at the returned `imageId` (an image over the limits is replaced by a paragraph "[Image left out: too large]"); `importBody` with `toAsciiJson` of the document and its word count; go to `/d/<id>/`. If a step after creation fails, show "The import did not finish." with a link to the partial document.
**Acceptance tests:** `tests/editor/import-docx.spec.ts`: "a docx with headings and nested lists becomes the same structure", "a table with merged cells keeps its shape", "footnotes arrive as footnotes", "images are uploaded and referenced by id", "an unreadable file shows the exact sentence and creates no document", "a javascript link in the file loses its link", "every imported block has a unique id", "the new document has an import version".
**Out of scope:** Fonts, colors, columns and section layouts of the source file (structural fidelity only).
**Verification:** `kukulu_verify`; `npm run test:editor`.
**Depends on:** P7-02, P7-01

### P7-07: Import and export controls

**Goal:** Put "Import .docx" in the library and "Download Word file" in the setup panel.
**Files touched:** `sp/app/home/page.tsx`, `sp/app/folder/[id]/page.tsx`, `client/ui/importControl.ts`, `client/ui/setupPanel.ts`, `client/main.ts`, `tests/editor/import-export-controls.spec.ts`
**Design constraints:** SPEC 6.6 ("'Import .docx' on `/home/` and in a folder"; "Download Word file") and `docs/mock/Print.dc.html`, `Main.dc.html`; rules 5, 7, 11, 17. The server pages enable the "Import .docx" button (visible only when the actor can `doc.create`; on a folder page it carries the folder id in `data-folder-id`). On the `library` mount `importControl.ts` opens a file chooser for `.docx` and runs `importDocx`. In the setup panel's Export section: "Print or save as PDF" (already wired) and "Download Word file (.docx)" calling `exportDocx`, shown with `caps.exportDoc`, then the sentence "Printing sends these N pages as they appear here: same line breaks, same page breaks. The Word file keeps structure, and Word lays it out again with its own fonts." with N the page count.
**Acceptance tests:** `tests/editor/import-export-controls.spec.ts`: "Import .docx opens a chooser and imports the chosen file", "the folder's import puts the document in that folder", "Download Word file downloads a docx", "the export sentence names the current page count", "without caps.exportDoc the download control is absent".
**Out of scope:** Markdown and EPUB (non-goals).
**Verification:** `kukulu_verify`; `npm run test:editor`.
**Depends on:** P7-06, P7-04

### P7-08: Round-trip fixtures

**Goal:** Write the five Word files the round-trip test imports.
**Files touched:** `tools/gen-fixtures.mjs`, `docs/fixtures/docx/headings-lists.docx`, `docs/fixtures/docx/tables-merged.docx`, `docs/fixtures/docx/footnotes.docx`, `docs/fixtures/docx/images.docx`, `docs/fixtures/docx/report-30.docx`, `docs/fixtures/docx/README.md`
**Design constraints:** SPEC 8 Phase 7 (the round-trip fixtures: headings and nested lists; tables with merged cells; footnotes; images; a 30-page report). `tools/gen-fixtures.mjs docx` writes them with the `docx` package, deterministically (fixed creation dates and ids, so a second run changes nothing), with fictional text. The README lists what each file holds (block kinds in order), which the test uses as its expectation's cross-check.
**Acceptance tests:** None (data). Acceptance: `node tools/gen-fixtures.mjs docx && git diff --exit-code docs/fixtures/docx/` after the commit.
**Out of scope:** The test (P7-09).
**Verification:** `kukulu_verify`.
**Depends on:** P7-01

### P7-09: Round-trip test

**Goal:** Prove that a Word file survives import, export and import again.
**Files touched:** `tests/editor/roundtrip.spec.ts`, `tests/editor/lib/blockKinds.ts`
**Design constraints:** SPEC 8 Phase 7: `tests/editor/roundtrip.spec.ts` imports each fixture of `docs/fixtures/docx/`, exports it, imports the export, and requires the same block kinds in the same order with the same text. `tests/editor/lib/blockKinds.ts` reduces a document to a list of `{ kind, text }` (kind includes the heading level, list type and depth, and for tables the shape with spans; ids are ignored). The first import is also compared with the fixture's README listing.
**Acceptance tests:** `tests/editor/roundtrip.spec.ts`: "headings-lists survives the round trip", "tables-merged survives the round trip", "footnotes survives the round trip", "images survives the round trip", "report-30 survives the round trip".
**Out of scope:** Weakening the comparison; a difference is fixed in the import or export code. A difference that the chosen converter cannot preserve (and the fallback pair may not preserve merged cells) blocks this task with the exact difference recorded.
**Verification:** `kukulu_verify`; `npm run test:editor`.
**Depends on:** P7-07, P7-08

### P7-10: Phase 7 walk

**Goal:** Write the live walk for import and export.
**Files touched:** `tools/walks/phase7.mjs`
**Design constraints:** SPEC 6.8 "Live walk" and its sandbox. Steps: on the sandbox folder's page, import `docs/fixtures/docx/headings-lists.docx`; see "Preparing the converter (one time)" once; the new document opens with its headings and lists and an "Import" version in history; import `footnotes.docx` and find a footnote at a page foot; open the setup panel and "Download Word file (.docx)", saving the download and checking it is a zip archive with `word/document.xml`; choose a text file renamed `.docx` and see "This file could not be read as a Word document." with no new document; record the converter's first-load time and transfer size on the live Space. Trash what the walk created.
**Acceptance tests:** None offline. Acceptance: `node --check tools/walks/phase7.mjs` and the walk passing live in P7-11.
**Out of scope:** Publishing.
**Verification:** `kukulu_verify`.
**Depends on:** P7-07, P7-05

### P7-11: Phase 7 publish and live walk

**Goal:** Publish Phase 7 and walk it.
**Files touched:** `docs/publish-log.md`
**Design constraints:** SPEC 6.8; the publish, session and live walk protocols, message `"P7-11"`, at most 3 publishes. Run the walks `phase1` to `phase7`. Confirm the worker, the binary and `reference.docx` are served from the Space with the cache headers the digest recorded, and note the published size of each in the publish log.
**Acceptance tests:** The seven walks pass live, or the task ends with one of the protocol's recorded outcomes.
**Out of scope:** The forbidden `sf` commands listed in the publish protocol.
**Verification:** `kukulu_verify`; `npm run space:status`.
**Depends on:** P7-10

### P7-12: Phase 7 end: push and manual check

**Goal:** Push the branch and list what a human must check.
**Files touched:** `docs/manual-checks.md`
**Design constraints:** SPEC 8 Phase 7 and the phase end protocol. Append "Phase 7": import a real Word file and export it; open the export in LibreOffice and compare headings, lists, tables and footnotes. Each `NOT VERIFIED (human)`.
**Acceptance tests:** None.
**Out of scope:** Doing the check.
**Verification:** `kukulu_verify`; `git push` succeeds; the log line `Manual check: NOT VERIFIED (human)` is written.
**Depends on:** none

## Phase 8 — Hardening

### P8-01: Phase 8 wiring: dependencies and the shortcut map

**Goal:** Add this phase's dev dependencies and write the keyboard shortcut map as data.
**Files touched:** `package.json`, `package-lock.json`, `client/lib/shortcuts.ts`, `tests/client/shortcuts.test.ts`
**Design constraints:** SPEC 9 item 11 (decided in this plan's Decisions) and 6.6 ("the shortcuts listed in a 'Keyboard shortcuts' dialog"); rules 2, 13, 17, 24. Add as dev dependencies `@axe-core/playwright` (accessibility checks), and `markdown-it` with `markdown-it-footnote` (the demo generator, P8-10). `client/lib/shortcuts.ts` exports `SHORTCUTS`, an ordered list of `{ id, group, label, keys }` with `keys` in the form `Mod+Shift+X`, and the pure `displayKeys(keys: string, mac: boolean): string` (Mod becomes Ctrl or the Command sign; Alt becomes Option on a Mac). The map, exactly: Bold Mod+B; Italic Mod+I; Underline Mod+U; Strikethrough Mod+Shift+X; Superscript Mod+.; Subscript Mod+,; Inline code Mod+E; Link Mod+K; Body text Mod+Alt+0; Heading 1 to 4 Mod+Alt+1 to Mod+Alt+4; Quote Mod+Shift+B; Code block Mod+Alt+C; Numbered list Mod+Shift+7; Bulleted list Mod+Shift+8; Checklist Mod+Shift+9; Indent Tab; Outdent Shift+Tab; Align left Mod+Shift+L, center Mod+Shift+E, right Mod+Shift+R, justify Mod+Shift+J; Undo Mod+Z; Redo Mod+Shift+Z and Mod+Y; Find Mod+F; Find and replace Mod+Shift+H; Comment Mod+Alt+M; Footnote Mod+Alt+F; Page break Mod+Enter; Print Mod+P; Save now Mod+S; Keyboard shortcuts Mod+/.
**Acceptance tests:** `tests/client/shortcuts.test.ts`: "no two shortcuts share a key combination", "every shortcut has a label and a group", "displayKeys writes Ctrl on other systems and the Command sign on a Mac", "the map lists the thirty-odd commands in a stable order".
**Out of scope:** Binding the keys (P8-02).
**Verification:** `kukulu_verify`; `node tools/licenses.mjs`.
**Depends on:** P0-03

### P8-02: Keyboard shortcuts and their dialog

**Goal:** Bind every shortcut of the map and list them in a "Keyboard shortcuts" dialog.
**Files touched:** `client/editor/keymap.ts`, `client/editor/editor.ts`, `client/ui/shortcutsDialog.ts`, `client/ui/toolbar.ts`, `tests/editor/shortcuts.spec.ts`
**Design constraints:** SPEC 6.6 ("the editor is fully usable from the keyboard, with the shortcuts listed in a 'Keyboard shortcuts' dialog"); rules 11, 17. `client/editor/keymap.ts` builds one keymap from `SHORTCUTS`, mapping each `id` to its command; where Tiptap's default binding differs from the map, the default is removed so one command has one documented binding (Redo keeps its two). The dialog (Mod+/, and a "Keyboard shortcuts" item at the end of the toolbar's "More formatting" menu) lists every entry by group with `displayKeys` for the current platform, built from the same data, so it cannot drift from the bindings. From the editor, Alt+F10 moves focus to the toolbar and Escape returns it; F6 cycles toolbar, outline, pages, comments, status bar.
**Acceptance tests:** `tests/editor/shortcuts.spec.ts`: one generated test per entry of `SHORTCUTS`, named "<label> is bound to <keys>", asserting the command's effect; "the dialog lists every shortcut in the map"; "Mod+/ opens the dialog and Escape closes it"; "Alt+F10 focuses the toolbar and Escape returns to the text"; "F6 cycles the regions".
**Out of scope:** Customizable shortcuts.
**Verification:** `kukulu_verify`; `npm run test:editor`.
**Depends on:** P8-01, P7-07

### P8-03: Accessibility: server pages

**Goal:** Make every server-rendered page correct for keyboard and assistive technology.
**Files touched:** `sp/app/layout.tsx`, `sp/app/app.css`, `sp/ui/shell.tsx`, `sp/ui/rail.tsx`, `sp/ui/docTable.tsx`, `sp/ui/peopleTable.tsx`, `sp/ui/accessTable.tsx`, `sp/ui/versionList.tsx`
**Design constraints:** SPEC 6.6 (every control has an accessible name; role and status never by color alone; controls 28 px and 30 px) and 8 Phase 8 ("names, focus order, contrast as in the mock"); rules 5, 7, 11. On every page: a "Skip to content" link first; one `main`, a labeled `nav` for the rail, one `h1`, headings in order; every input, select and button has a visible label or an `aria-label` that names its target (as the mock does: "Role for Ines Halloran", "Remove Dev Okafor"); tables have `th scope`; the current rail item has `aria-current="page"`; focus is visible (a 2 px accent outline) and follows the visual order; text and controls meet 4.5:1 against their ground with the mock's tokens (muted `#5F646D` on white passes; do not introduce a lighter gray); validation messages are tied to their field with `aria-describedby`; `lang="en"` on the document.
**Acceptance tests:** No unit tests (platform-only code). The Phase 8 walk (P8-18) runs axe on every route with no serious or critical violation.
**Out of scope:** The editor (P8-04).
**Verification:** `kukulu_verify`.
**Depends on:** P6-13

### P8-04: Accessibility: editor

**Goal:** Make the editor, its panels and its dialogs correct for keyboard and assistive technology.
**Files touched:** `client/ui/frame.ts`, `client/ui/toolbar.ts`, `client/ui/controls.ts`, `client/ui/dialog.ts`, `client/ui/setupPanel.ts`, `client/ui/commentCard.ts`, `client/ui/editor.css`, `tests/editor/a11y.spec.ts`
**Design constraints:** SPEC 6.6 and 8 Phase 8; rules 11, 17. The text area has `role="textbox"`, `aria-multiline` and the label "Document"; every toolbar control, panel field, card button and dialog has an accessible name; regions are labeled (Formatting, Outline, Document pages, Comments, Page setup); page furniture, the ruler and repeated table headers are hidden from assistive technology; state changes are announced in polite live regions (save state, find count, converter progress, page count on repagination only when it changes); focus never lands on a decoration; every dialog and panel traps and returns focus; focus is visible. Contrast as in the mock.
**Acceptance tests:** `tests/editor/a11y.spec.ts` (with `@axe-core/playwright`): "the editor has no serious or critical axe violation", "the same with the setup panel open", "the same with a comment card selected and the composer open", "the same with each dialog open" (link, table, shortcuts), "every toolbar control has an accessible name", "a document can be written, formatted, commented and printed with the keyboard only".
**Out of scope:** Server pages (P8-03).
**Verification:** `kukulu_verify`; `npm run test:editor`.
**Depends on:** P8-02

### P8-05: Empty states

**Goal:** Give every list a sentence for when it is empty.
**Files touched:** `sp/ui/docTable.tsx`, `sp/app/home/page.tsx`, `sp/app/folder/[id]/page.tsx`, `sp/app/shared/page.tsx`, `sp/app/starred/page.tsx`, `sp/app/trash/page.tsx`, `sp/app/notifications/page.tsx`, `sp/app/admin/page.tsx`, `sp/app/d/[id]/history/page.tsx`, `sp/app/d/[id]/share/page.tsx`, `client/ui/outlineRail.ts`, `client/ui/commentsMargin.ts`
**Design constraints:** SPEC 8 Phase 8 ("empty states for every list") and 6.6 (plain American English, no emoji); rules 5, 7, 11, 17. One sentence each, with the next action where there is one: Home ("No documents yet. Choose New document to start one."), a folder ("This folder is empty."), Shared with me ("Nothing has been shared with you."), Starred ("You have not starred any documents."), Trash ("The trash is empty. Documents stay here for 30 days." with the number read from `config.trash.keepDays`), Notifications ("You have no notifications."), the recovery list ("No documents need recovery."), demo members ("Demo data is not loaded."), version history ("No earlier versions yet. Versions are saved as you edit."), people with access ("Only you can open this document."), the outline ("Headings you add will appear here."), comments ("No comments.").
**Acceptance tests:** No new unit tests. `tests/editor/outline.spec.ts` adds "an empty outline shows its sentence"; the Phase 8 walk checks the server sentences that the sandbox can reach.
**Out of scope:** Illustrations.
**Verification:** `kukulu_verify`; `npm run test:editor`.
**Depends on:** P8-03

### P8-06: Not-found and error pages

**Goal:** Give a wrong address and a server failure a clear page.
**Files touched:** `sp/app/not-found.tsx`, `sp/app/error.tsx`, `sp/actions/guard.ts`, `client/ui/errorNotice.ts`, `client/main.ts`
**Design constraints:** SPEC 6.3 ("Unknown ids and forbidden reads both render the 404 page"), 8 Phase 8 ("the 404 and error pages") and the digest for the platform's file names for these two pages; rules 5, 7, 10, 11. The 404 page: one `h1` "Page not found", the sentence "The page does not exist, or you do not have access to it.", a link to `/home/`; it never says which of the two is true. The error page: `h1` "Something went wrong", "Your documents are safe. Try again in a moment.", a link to `/home/`; no stack, no error text. `guard.ts` is checked once more: a reader without access always gets 404, never 403. In the client, a failed `readHead` renders the same two messages inside `#nebula-root` (404 for `not_found`, the error message otherwise) with a Reload button.
**Acceptance tests:** `tests/editor/editor-core.spec.ts` adds: "a not_found head shows the page-not-found message", "a failed head shows the error message with Reload". The Phase 8 walk checks the server pages.
**Out of scope:** Error reporting to the server.
**Verification:** `kukulu_verify`; `npm run test:editor`.
**Depends on:** P8-03

### P8-07: Narrow layout: read and comment below 900 px

**Goal:** Below 900 px, let people read and comment, and nothing else.
**Files touched:** `sp/app/app.css`, `sp/ui/shell.tsx`, `client/ui/narrow.ts`, `client/ui/frame.ts`, `client/ui/editor.css`, `client/main.ts`, `tests/editor/narrow.spec.ts`
**Design constraints:** SPEC 2 (non-goal: editing on a phone. "Below 900 px the app reads and comments; pages pan and zoom") and rule 22 (pages keep their size; no page, margin or font size comes from the window); rules 11, 17. Server pages: below 900 px the rail becomes a top bar with a menu disclosure (`<details>`), tables scroll sideways inside their own container, forms stack. Editor: below 900 px (a `matchMedia("(max-width: 899px)")` query, the one place the viewport is consulted, and only to choose a mode) the editor is read-only whatever the capabilities, the toolbar is replaced by a bar with the title, the zoom control and Comment, the outline and the setup panel are closed, a line reads "Editing needs a wider window. You can read and comment here.", the lock is not acquired, and pages keep their exact size, panning in both directions with the zoom control available. Comments use the panel of P6-20.
**Acceptance tests:** `tests/editor/narrow.spec.ts`: "at 390 px wide the editor is read-only and says why", "no lock is acquired below 900 px", "pages keep their pageBox size at 390 px", "a commenter can still comment at 390 px", "widening past 900 px restores editing".
**Out of scope:** Touch editing.
**Verification:** `kukulu_verify`; `npm run test:editor`.
**Depends on:** P8-04

### P8-08: Demo document source: the operating plan

**Goal:** Write the nine-page "Q1 2027 operating plan" as Markdown.
**Files touched:** `docs/fixtures/demo-docs/q1-2027-operating-plan.md`
**Design constraints:** SPEC 6.7 "Demo documents". The first two pages carry the text of `docs/mock/Editor.dc.html` exactly (title, the subtitle line, "1. Where we are" with its footnote, "Peak season results" and its table, "2. Priorities for the quarter" with the nested numbered list, then "Checkout reliability", "Supplier onboarding" with its list, "3. Budget" and its table, "Owners"), with every bracketed placeholder replaced by a plausible fictional figure. The rest continues the outline the mock shows: more under "Owners", then "4. Risks" (which must start page 4), "5. Calendar" (page 6) and "Appendix: October changes" (page 7), ending on page 9, about 2,400 words in all, with at least two more footnotes and one more table. Use a line containing only `\pagebreak` where a hard page break is needed to pin a heading to its page. Front matter (YAML) carries what the generator needs: `key`, title, header text "Tidewater Supply Co. · Draft", `threads` (four open: Dev Okafor on "checkout errors at their lowest rate since we started measuring" with the reply from Maya, both worded as in the mock; Ines Halloran's "Can we name the owner here instead of in the list below?" anchored to the "We will hold checkout reliability" paragraph with a quote that no longer occurs in it; Renee Marsh's "Is this still true after the board call?" on "Hiring stays frozen"; one more from Ines whose block id names no block, so it is detached; plus eleven resolved threads spread over the document) and `versions` (the eight of `docs/mock/History.dc.html`, oldest first, each with its kind, label, author and the number of leading blocks it contains). Fictional throughout: no real company, product or person. Do not use the capitalized word "Date" in the text (a constraint reads generated server files for it).
**Acceptance tests:** None (prose). Acceptance: the text of the mock's two pages appears verbatim apart from the placeholders; the page count is checked by P8-13.
**Out of scope:** The other documents (P8-09); generating bodies (P8-10).
**Verification:** `kukulu_verify`.
**Depends on:** P1-13

### P8-09: Demo document sources: the other nine

**Goal:** Write the other nine demo documents as Markdown.
**Files touched:** `docs/fixtures/demo-docs/supplier-onboarding-policy.md`, `docs/fixtures/demo-docs/checkout-incident-review.md`, `docs/fixtures/demo-docs/warehouse-lease-renewal-letter.md`, `docs/fixtures/demo-docs/peak-season-staffing-memo.md`, `docs/fixtures/demo-docs/returns-handbook.md`, `docs/fixtures/demo-docs/board-update-november.md`, `docs/fixtures/demo-docs/returns-carrier-contract-notes.md`, `docs/fixtures/demo-docs/vendor-scorecard-template.md`, `docs/fixtures/demo-docs/holiday-shipping-cutoffs.md`
**Design constraints:** SPEC 6.7 and `docs/mock/Main.dc.html`, `Admin.dc.html`. One to three pages each, opening with the sentences the mock's thumbnails show where it shows them (Supplier onboarding policy, Checkout incident review, Warehouse lease renewal, Peak season staffing memo). Front matter as in P8-08, with the open thread counts of the mock: Supplier onboarding policy 1, Checkout incident review 9, Peak season staffing memo 2, the others none; each thread names its author (someone who can comment on that document per `docs/fixtures/demo-org.json`), its quote and its text. Fictional throughout; the capitalized word "Date" is not used.
**Acceptance tests:** None (prose). Acceptance: nine files whose `key` values match the document keys in `docs/fixtures/demo-org.json`.
**Out of scope:** Generating bodies.
**Verification:** `kukulu_verify`.
**Depends on:** P1-13

### P8-10: Demo generator: Markdown to bodies

**Goal:** Turn the demo Markdown into document bodies inside the generated server module.
**Files touched:** `tools/gen-demo.mjs`, `sp/data/demoContent.ts`, `docs/fixtures/demo-docs/bodies.json`, `tests/editor/demo-bodies.spec.ts`
**Design constraints:** SPEC 6.7 ("turned into bodies by `tools/gen-demo.mjs` (which also assigns block ids)"), rule 20 and the digest's "Large literals". `tools/gen-demo.mjs` parses each file with `markdown-it` and `markdown-it-footnote` and emits the document under schema version 1: title, headings, paragraphs, lists (nested), tables with a header row, footnote references and the footnotes container, `\pagebreak` as `pageBreak`, bold, italic and links. Block ids are deterministic (derived from the document key and the block's index, matching `^[a-z0-9]{8,32}$`), so a second run changes nothing. Each document is emitted into `sp/data/demoContent.ts` as an array of ASCII strings, one per top-level block (each a JSON object, non-ASCII characters as `\uXXXX`), so the loader can build any version's body by joining the first N blocks inside the envelope without interpreting them and without storing a body twice. Threads are emitted with their anchors resolved against the generated blocks (block id, start, end, quote), except the two the plan declares as not matching and detached. If the digest says a module of this size is not affordable, emit one module per document (`sp/data/demoContent/<key>.ts`, imported by `demoContent.ts`) and record the compiler-memory number either way.
**Acceptance tests:** `tests/editor/demo-bodies.spec.ts` (the generator also writes the same bodies and threads to the committed `docs/fixtures/demo-docs/bodies.json`, which the test reads and loads into the harness): "every demo body loads under the schema without loss", "every block id is unique and matches the anchor pattern", "every thread declared exact resolves as exact", "the generated module is ASCII". Also `node tools/gen-demo.mjs && git diff --exit-code sp/data/ docs/fixtures/demo-docs/` after the commit.
**Out of scope:** Loading into the database (P8-11).
**Verification:** `kukulu_verify`; `npm run test:editor`; `node tools/compiler-mem.mjs`.
**Depends on:** P8-08, P8-09, P8-01

### P8-11: Demo loader: folders, documents, access

**Goal:** Extend "Load demo data" to create the demo folders and documents with their bodies and access.
**Files touched:** `sp/data/demo.ts`, `sp/app/admin/page.tsx`
**Design constraints:** SPEC 6.7 "Loading" and "Demo documents"; rules 3, 4, 7, 9, 10, 15. `demo.load` keeps its contract (needs `org.manage`; idempotent: a second run adds nothing and changes nothing; every member, folder and document it creates is `isDemo`; it never touches a non-demo row) and now also creates, each only when absent (folders matched by name and parent among demo folders, documents by title among demo documents): the four folders owned by Maya Lindqvist; the ten documents with their owners, folders, general access, the page setup defaults and the plan's header text; each body (the joined blocks inside the envelope, chunked with `splitBody`, `rev` and word count set); the named grants and the folder grant of the fixture; the home account's `editor` grant on the plan and nothing else for the home account; Holiday shipping cutoffs in the trash; the two recovery documents owned by the deactivated Luis Ferreira. Times are offsets from `nowMs` taken from the fixture, so "today" and "yesterday" stay true whenever it is loaded. The work is done in bounded steps so that a run cut short by the platform can be finished by running it again; `demo.status` reports `not loaded`, `partly loaded` or `loaded`, and the admin page shows it.
**Acceptance tests:** No unit tests (platform-only code). Checked live by the seed in P9-05 (two runs, identical counts) and the smoke check.
**Out of scope:** Threads, versions, notifications (P8-12).
**Verification:** `kukulu_verify`.
**Depends on:** P8-10, P1-14, P5-03

### P8-12: Demo loader: threads, versions, stars and notifications

**Goal:** Finish the demo data with comments, version history and the small marks.
**Files touched:** `sp/data/demo.ts`
**Design constraints:** SPEC 6.7 "Demo documents"; rules 3, 4, 7, 10. Created only when absent, as part of the same idempotent `demo.load`: every thread of the fixture with its comments and authors (the plan ends with four open, one of them detached and one with a quote that no longer matches, and eleven resolved, with `resolvedBy` and `resolvedAt`); the plan's versions as `snapshots` rows with their own chunks built from the leading blocks each declares (kinds auto, named "Sent to leadership" and "First full draft", pre_restore, import "Imported from plan-v3.docx"), the plan's `rev` set to 42; `opens` rows so each demo member's `/home/` shows the documents the mock shows for Maya; three unread notifications for Maya. Nothing is written for the home account beyond the grant of P8-11.
**Acceptance tests:** No unit tests (platform-only code). Checked live by P9-05 and the persona walk.
**Out of scope:** Changing demo data once loaded.
**Verification:** `kukulu_verify`.
**Depends on:** P8-11, P6-07

### P8-13: Demo plan page-count test

**Goal:** Pin the operating plan to nine pages with its headings on the pages the mock's outline shows.
**Files touched:** `tests/editor/demo-plan.spec.ts`, `docs/fixtures/demo-docs/q1-2027-operating-plan.md`, `docs/fixtures/demo-docs/bodies.json`, `sp/data/demoContent.ts`
**Design constraints:** SPEC 6.7 ("is nine pages") and 6.8 (the smoke check requires the editor to report 9). Load the generated plan body on the harness with the default page setup and assert the page count and the outline's page numbers from `docs/mock/Editor.dc.html`: "1. Where we are" 1, "Peak season results" 1, "2. Priorities for the quarter" 1, "Checkout reliability" 2, "Supplier onboarding" 2, "3. Budget" 2, "Owners" 2, "4. Risks" 4, "5. Calendar" 6, "Appendix: October changes" 7. If the count or a heading is off, adjust the Markdown source (length of the later sections, or a `\pagebreak`), regenerate with `node tools/gen-demo.mjs`, and repeat; never change the pagination rules to fit the fixture.
**Acceptance tests:** `tests/editor/demo-plan.spec.ts`: "the operating plan is nine pages", "its headings fall on the pages the mock's outline shows", "page 1 carries footnote 1 at its foot", "page 2 carries the header and page 1 does not".
**Out of scope:** The other demo documents' page counts.
**Verification:** `kukulu_verify`; `npm run test:editor`.
**Depends on:** P8-10

### P8-14: Tune lock.heartbeatMs and lock.ttlMs

**Goal:** Measure the editing lock's two timings and keep or change them with a reason.
**Files touched:** `sp/lib/config.ts`, `docs/tuning.md`, `tests/editor/lock-budget.spec.ts`
**Design constraints:** SPEC 5 marks `lock.heartbeatMs` (30000) and `lock.ttlMs` (120000) as assumptions; rule 9; the tuning protocol in CLAUDE.md. Measure on the harness with the clock advanced: calls per minute from one open editor that is idle, and from one typing continuously (heartbeats plus saves), against `config.rate.write` and `config.rate.save`; how long a document stays locked after a tab is killed without `pagehide` (the ttl) and how many missed heartbeats that tolerates; how long after the holder leaves a waiting reader becomes editable. Before, measured, after and why go in `docs/tuning.md`, the commit message and the progress log. Change a value only if a measurement shows a problem (a rate limit reached, or fewer than two missed heartbeats tolerated).
**Acceptance tests:** `tests/editor/lock-budget.spec.ts`: "an idle editor stays under the write rate limit", "a typing editor stays under the save rate limit", "the lock survives two missed heartbeats" (all limits read from `config`).
**Out of scope:** Other tunables.
**Verification:** `kukulu_verify`; `npm run test:editor`.
**Depends on:** P3-25

### P8-15: Tune snapshot.minIntervalMs and snapshot.keepAuto

**Goal:** Measure what the snapshot schedule costs and keeps, and settle its two values.
**Files touched:** `sp/lib/config.ts`, `docs/tuning.md`, `tests/lib/versions.test.ts`
**Design constraints:** SPEC 5 marks `snapshot.minIntervalMs` (600000) and `snapshot.keepAuto` (200) as assumptions; rule 9; the tuning protocol. Measure with the pure functions, driving `snapshotReason` and `pruneAuto` through simulated editing: automatic snapshots per eight-hour day for one author saving at the fastest rate; the same with two authors alternating hourly; the number of working days of history `keepAuto` holds; and the stored bytes at `keepAuto` for bodies of 50 KB, 500 KB and `config.body.maxBytes`. Record before, measured, after and why in `docs/tuning.md`, the commit message and the progress log. Change a value only with a stated reason (for example, storage at the body cap that the platform's limits from S2 cannot hold).
**Acceptance tests:** `tests/lib/versions.test.ts` adds: "a day of one author's saves yields one snapshot per interval", "alternating authors add one snapshot per change of author", "pruning after a simulated month leaves exactly keepAuto automatic snapshots" (values read from `config`).
**Out of scope:** Other tunables.
**Verification:** `kukulu_verify`.
**Depends on:** P3-09

### P8-16: Tune limits.commentMax and limits.quoteMax

**Goal:** Measure the two comment limits against the interface and keep or change them.
**Files touched:** `sp/lib/config.ts`, `docs/tuning.md`, `tests/editor/comment-limits.spec.ts`
**Design constraints:** SPEC 5 marks `limits.commentMax` (4000) and `limits.quoteMax` (500) as assumptions; rule 9; the tuning protocol. Measure on the harness: the height of a card holding a comment of `commentMax` characters at 252 px wide and whether the selected card stays usable (it must scroll inside itself past a stated height); the size of a thread list payload with `limits.openThreadsMax` threads of maximum length against the transport limit recorded in the digest; the share of the fixture documents' paragraphs longer than `quoteMax` (how often a selection is cut). Record before, measured, after and why in `docs/tuning.md`, the commit message and the progress log; with this task `docs/tuning.md` covers every assumption of SPEC 5 except the film's, each with the value kept and why.
**Acceptance tests:** `tests/editor/comment-limits.spec.ts`: "a comment at the maximum length is accepted and one character more is refused", "a card with a maximum-length comment scrolls inside itself", "a quote longer than the maximum is cut to it".
**Out of scope:** The film's settings.
**Verification:** `kukulu_verify`; `npm run test:editor`.
**Depends on:** P6-19

### P8-17: Repository README

**Goal:** Write the repository's `README.md`.
**Files touched:** `README.md`
**Design constraints:** SPEC 8 Phase 8: what it is, how to deploy it into a Space, how it was built. Sections: what Nebula Docs is and is not (the goals and non-goals of SPEC 2 in a paragraph each; claims limited to what this build does); requirements; deploying into a Space (link a private Space, set `CRON_KEY` as a secret variable yourself, `npm ci`, `npm run build:client`, `npm run check`, `npm run space:publish`, first-run setup, "Load demo data"); development (the commands, the harness, `npm run test:editor`); architecture in one diagram-free page (the module map and the request flow of SPEC 4); how it was built (from `docs/SPEC.md` by an unattended Kūkulu flight; point to `docs/spikes/README.md`, `docs/tuning.md`, `docs/manual-checks.md`); the dependency license policy of rule 24; the spike tables the operator may drop. No secret, no token, no Space address (the Space is private), no emoji.
**Acceptance tests:** None (a document).
**Out of scope:** A license file (the operator's decision); marketing copy.
**Verification:** `kukulu_verify`.
**Depends on:** none

### P8-18: Phase 8 walk

**Goal:** Write the live walk for accessibility, the narrow layout and the error pages.
**Files touched:** `tools/walks/phase8.mjs`
**Design constraints:** SPEC 6.8 "Live walk" and its sandbox; SPEC 8 Phase 8. Steps: on every route of SPEC 6.3 that takes no id, and on a sandbox document's editor, setup, share and history pages, run axe (`@axe-core/playwright`) and require no serious or critical violation; reach "New document" from `/home/` with the keyboard only (skip link, rail), type a line, and open the "Keyboard shortcuts" dialog with the keyboard; at a 390 px wide viewport open `/home/` and the sandbox document, see the reading line and no toolbar, and confirm the pages kept their size; request an unknown path and an unknown document id and see the 404 page with one `h1`; check the empty-state sentences on `/starred/` and an empty sandbox subfolder. The walk does not press "Load demo data" (P9-05 seeds).
**Acceptance tests:** None offline. Acceptance: `node --check tools/walks/phase8.mjs` and the walk passing live in P8-19.
**Out of scope:** Publishing.
**Verification:** `kukulu_verify`.
**Depends on:** P8-07, P8-06, P8-05

### P8-19: Phase 8 publish and live walk

**Goal:** Publish Phase 8 and walk it.
**Files touched:** `docs/publish-log.md`
**Design constraints:** SPEC 6.8; the publish, session and live walk protocols, message `"P8-19"`, at most 3 publishes. Run the walks `phase1` to `phase8`. `node tools/compiler-mem.mjs` must be at or under 3300 MB with the demo content module in place.
**Acceptance tests:** The eight walks pass live, or the task ends with one of the protocol's recorded outcomes.
**Out of scope:** The forbidden `sf` commands listed in the publish protocol; seeding.
**Verification:** `kukulu_verify`; `npm run space:status`.
**Depends on:** P8-18

### P8-20: Phase 8 end: push and manual check

**Goal:** Push the branch and list what a human must check.
**Files touched:** `docs/manual-checks.md`
**Design constraints:** SPEC 8 Phase 8 and the phase end protocol. Append "Phase 8": every route with the keyboard only; every route at 390 px wide; a screen reader reads the editor's regions by name; `docs/tuning.md` has a kept value and a reason for every assumption. Each `NOT VERIFIED (human)`.
**Acceptance tests:** None.
**Out of scope:** Doing the check.
**Verification:** `kukulu_verify`; `git push` succeeds; the log line `Manual check: NOT VERIFIED (human)` is written.
**Depends on:** none

## Phase 9 — The live Space

### P9-01: Seed tool

**Goal:** Write the tool that completes first-run setup and loads the demo data on the live Space.
**Files touched:** `tools/seed.mjs`, `package.json`
**Design constraints:** SPEC 6.8 "Seeding" and 6.7 "Loading"; the session and secrets protocols. With the session (`.flight/state.json`): call `completeSetup` from `tools/lib/setup.mjs` (it does nothing when an organization exists and saves the two stills when it does not); open `/admin/`; press "Load demo data" until the status reads "loaded", at most 5 presses; read the counts (people, documents) and press once more, requiring identical counts (idempotence); find the ids of "Q1 2027 operating plan" and Maya's "Warehouse lease renewal letter" (through "View as" Maya Lindqvist, then return to the home account) and write them with the counts to `.flight/seed.json` (git-ignored) for the smoke check and the capture. One line of output per step; exit 4 when there is no session, non-zero on any failure. Add the script `"space:seed": "node tools/seed.mjs"`. The tool never approves Wren Tolliver and never touches the recovery documents.
**Acceptance tests:** None offline. Acceptance: `node --check tools/seed.mjs`; run live by P9-05.
**Out of scope:** Running it (P9-05).
**Verification:** `kukulu_verify`.
**Depends on:** P1-16

### P9-02: Smoke check tool

**Goal:** Write `npm run space:smoke`.
**Files touched:** `tools/smoke.mjs`, `package.json`
**Design constraints:** SPEC 6.8 "Smoke check", exactly: with the session, every path in SPEC 6.3 that takes no id (`/`, `/home/`, `/shared/`, `/starred/`, `/trash/`, `/notifications/`, `/admin/`; `/setup/` and `/join/` are expected to answer as the routing table says for an active member, and `/d/new/` is skipped because it creates a document), plus `/d/<plan id>/`, `/d/<plan id>/setup/`, `/d/<plan id>/share/` and `/d/<plan id>/history/`, returns 200 with exactly one `h1`, and the editor reports its page count as 9 (`data-page-count` on `#nebula-root`); `/admin/` as Dev Okafor, and Maya's private "Warehouse lease renewal letter" as Tomas Varga, return the 404 page (through "View as"; always return to the home account, also on failure). The plan id and the letter id come from `.flight/seed.json`. One line per path; non-zero on the first failure; exit 4 without a session. The home account is an editor on the plan, so `/d/<plan id>/share/` is expected to be the 404 page for it: check the share page as Maya through "View as" and say so in the output. Add the script `"space:smoke": "node tools/smoke.mjs"`.
**Acceptance tests:** None offline. Acceptance: `node --check tools/smoke.mjs`; run live by P9-06.
**Out of scope:** Running it.
**Verification:** `kukulu_verify`.
**Depends on:** P9-01

### P9-03: Persona walk tool

**Goal:** Write the walk that compares what each persona can do on the plan with the capability table.
**Files touched:** `tools/walks/personas.mjs`
**Design constraints:** SPEC 6.8 "Persona walk" and the capability table in `docs/TDD.md` section 8. Through "View as", for Maya Lindqvist (owner), Ines Halloran (editor), Dev Okafor (commenter), Renee Marsh (commenter through the folder), Priya Raman (guest, viewer by name) and Tomas Varga (viewer through the company-wide level), record: which of the SPEC 6.3 paths answer 200 or 404 (`/home/`, `/shared/`, `/admin/`, the plan's editor, setup, share and history pages), and which controls exist on the plan (the formatting toolbar, Comment, a reply box, Resolve on another person's thread, History, Share, Page setup fields enabled, Download Word file, Print, Take over, Move to trash on the library row). The expected table is written in the tool as data, one row per persona, derived from the capability table and SPEC 6.7. The walk only observes: it never edits, shares, restores or comments on a demo document, and it returns to the home account after each persona. It writes `docs/persona-walk.md` (persona by capability, expected and observed, contradictions listed first) and exits non-zero when any contradiction exists.
**Acceptance tests:** None offline. Acceptance: `node --check tools/walks/personas.mjs`; run live by P9-07.
**Out of scope:** Fixing what it finds (P9-07).
**Verification:** `kukulu_verify`.
**Depends on:** P9-01

### P9-04: Publish the finished build

**Goal:** Publish the complete application and run every phase walk against it.
**Files touched:** `docs/publish-log.md`
**Design constraints:** SPEC 6.8 and 8 Phase 9; the publish, session and live walk protocols, message `"P9-04"`, at most 3 publishes. Run the walks `phase1` to `phase8` in order. Without a session: publish, confirm with `npm run space:status`, record `Session: UNAVAILABLE (human)`, and finish this task as done.
**Acceptance tests:** The publish is live and the eight walks pass, or the task ends with one of the protocol's recorded outcomes.
**Out of scope:** The forbidden `sf` commands listed in the publish protocol; seeding.
**Verification:** `kukulu_verify`; `npm run space:status`.
**Depends on:** none

### P9-05: Seed the live Space

**Goal:** Leave the linked Space holding the demo organization.
**Files touched:** `docs/publish-log.md`
**Design constraints:** SPEC 6.8 "Seeding" and 8 Phase 9; the session protocol. Run `npm run space:seed`. Record in the publish log and the progress log: whether setup was completed now or earlier, the number of presses until "loaded", the counts before and after the extra press (they must be equal), and the plan's page count read from the editor. A defect found here (a loader step that never completes, unequal counts) is fixed and re-published with `npm run space:publish -- --message "P9-05"`, at most 3 publishes, following the publish protocol. Without a session: record `Session: UNAVAILABLE (human)` and `Seed: NOT DONE (human)` and finish as done; SPEC says the phase then finishes without seeding.
**Acceptance tests:** `npm run space:seed` exits 0 with equal counts, or the recorded outcome above.
**Out of scope:** Editing demo data by hand.
**Verification:** `kukulu_verify`; `npm run space:seed`.
**Depends on:** P9-01, P9-04

### P9-06: Smoke check the live Space

**Goal:** Run the smoke check and fix what it finds.
**Files touched:** `docs/publish-log.md`
**Design constraints:** SPEC 6.8 "Smoke check". Run `npm run space:smoke`. Every failing line is a defect: fix it in the code it belongs to (list those files under Interpretation), re-publish with the message `"P9-06"` inside the 3-publish budget, and run the smoke check again. Record the final output's line count and result in the publish log. Without a session or without a seeded Space: record `Smoke: NOT RUN (human)` and finish as done.
**Acceptance tests:** `npm run space:smoke` exits 0, or the recorded outcome above. Still failing after the budget: `Smoke: FAILED <paths>` and the task blocks.
**Out of scope:** Loosening the check.
**Verification:** `kukulu_verify`; `npm run space:smoke`.
**Depends on:** P9-02, P9-05

### P9-07: Persona walk and fixes

**Goal:** Run the persona walk and remove every contradiction with the capability table.
**Files touched:** `docs/persona-walk.md`, `docs/publish-log.md`
**Design constraints:** SPEC 6.8 "Persona walk": any contradiction is a defect fixed in Phase 9 and re-published. Run `node tools/walk.mjs personas`. For each contradiction decide which side is wrong by the capability table (the table is the truth); fix the policy, the data function, the page or the client control (the server must refuse regardless of what the client hides), with a test in `tests/lib/policy.test.ts` when the rule was wrong; re-publish with the message `"P9-07"` inside the 3-publish budget and walk again until `docs/persona-walk.md` lists none. Without a session or a seeded Space: record `Persona walk: NOT RUN (human)` and finish as done.
**Acceptance tests:** The persona walk exits 0 with no contradiction, or the recorded outcome above. Still contradicted after the budget: `Persona walk: FAILED <cells>` and the task blocks.
**Out of scope:** Changing the expected table to match the application.
**Verification:** `kukulu_verify`; `node tools/walk.mjs personas`.
**Depends on:** P9-03, P9-05

### P9-08: Run the daily cron once

**Goal:** Prove the cron route works on the live Space, without exposing its secret.
**Files touched:** `tools/cron-once.mjs`, `docs/publish-log.md`
**Design constraints:** SPEC 6.8 "Cron" and rule 26; the secrets protocol. Read `node tools/sf.mjs crons run --help` for the syntax. `tools/cron-once.mjs` loads `CRON_KEY` from `.flight/env` into memory, runs the daily cron once through `node tools/sf.mjs crons run` with the bearer header passed as a spawn argument (never through a shell string, never echoed), and prints only the status code; it also requests the route once with no header and expects 404. The secret is never typed into a command, printed, logged or written to a file. Record the two statuses (204 expected, then 404) in the publish log. If `.flight/env` has no `CRON_KEY`, record `Cron: NOT RUN (human)` and finish as done; never run `sf env set`.
**Acceptance tests:** `node tools/cron-once.mjs` prints 204 and 404, or the recorded outcome above.
**Out of scope:** Scheduling the cron; changing a Space variable.
**Verification:** `kukulu_verify`; the constraints `no-platform-tokens` and `no-forbidden-space-commands` pass.
**Depends on:** P9-04

### P9-09: Phase 9 end: push and manual check

**Goal:** Push the branch and list what a human must check on the live Space.
**Files touched:** `docs/manual-checks.md`
**Design constraints:** SPEC 8 Phase 9 and the phase end protocol. Append "Phase 9": open the Space and see Tidewater Supply Co. with its ten documents; open the plan and count nine pages; view as each persona once; drop the spike tables listed in `docs/spikes/README.md`; decide whether to open the Space (it stays private for the whole flight). Each `NOT VERIFIED (human)`.
**Acceptance tests:** None.
**Out of scope:** `sf access`, `sf share`, opening the Space.
**Verification:** `kukulu_verify`; `git push` succeeds; the log line `Manual check: NOT VERIFIED (human)` is written.
**Depends on:** none

## Phase 10 — The walkthrough film

### P10-01: Read the HyperFrames references; storylines and film spec

**Goal:** Read the authorities on HyperFrames in full and write the film's storylines and its own specification.
**Files touched:** `video/STORYLINES.md`, `video/SPEC.md`
**Design constraints:** SPEC 6.9 "Read first", "Owner decisions" and "Storyline"; the film protocol in CLAUDE.md. Read in full: `~/.claude/skills/hyperframes/SKILL.md` and its `references/` files `types/explainer.md`, `story.md`, `spec.md`, `motion.md`, `film.md`, `format.md`, `sound.md`, `look.md`, `review.md`; `~/.claude/skills/hyperframes-cli/SKILL.md`; `~/.claude/skills/hyperframes-registry/SKILL.md`; `~/.claude/skills/media-use/SKILL.md` with `references/audio.md` and `references/mixing.md`; and `docs/platform/sextant-video/` if it exists. Where they say to show options, wait for approval, open a preview, sign in, or send feedback or telemetry: do not; the operator is absent and has picked the storyline. `video/STORYLINES.md` holds the three storylines `story.md` asks for, the first being "One plan, from a blank page to print" and marked as picked. `video/SPEC.md` follows `spec.md` and restates, for the later tasks that will not reread SPEC 6.9: the viewer and the three things they should know at the end; the ten chapters with their target times and what is on screen (the table of SPEC 6.9); the owner decisions (ElevenLabs voice only; 1920 x 1080 at 60 frames per second; six to eight minutes; real captures, never redrawn; claims limited to what this build does, no customer, price or date; rendered media not committed); the look, motion and sound rules; and which local tools exist (`npx hyperframes --version`, `ffmpeg`, `ffprobe`), by presence only.
**Acceptance tests:** None (documents). Acceptance: both files exist; `video/STORYLINES.md` marks exactly one storyline as picked.
**Out of scope:** `hyperframes preview`, `publish`, `cloud`, `feedback`, `auth login`, `open`; any composition.
**Verification:** `kukulu_verify`.
**Depends on:** none

### P10-02: Scaffold video/: init, fonts, config, lint and scripts

**Goal:** Create the film project and the checks every later film task runs.
**Files touched:** `video/`, `package.json`, `package-lock.json`
**Design constraints:** SPEC 6.9 "Structure" and "Look", 5 (the `video/film.config.json` table), 7 (the `video:*` commands) and rules 25, 26, 27. Run `npx hyperframes init` for `video/` (HyperFrames 0.10.x). `video/index.html` holds only scene hosts and audio. Any third-party runtime file the scaffold brings goes under `video/vendor/` (the determinism constraint skips that directory and `video/tools/`). Fonts: Geist and Source Serif 4 as files under `video/assets/fonts/`, copied from the installed font packages. `video/film.config.json` holds exactly the keys and defaults of SPEC 5: `voice.id` `Xb7hH8MSUJpSbSDYk0k2`, `voice.model` `eleven_multilingual_v2`, `voice.outputFormat` `mp3_44100_128`, `narration.maxScriptChars` 7500, `narration.maxSpendChars` 24000, `length.minSeconds` 360, `length.maxSeconds` 480, `fps` 60, `capture.viewport` 1600 x 1000 at device scale factor 2, `loudness.targetLufs` -16, `loudness.toleranceLu` 1, `motion.maxFreezeSeconds` 2.5; no tool writes these numbers anywhere else, and no task changes `voice.id`. `video/tools/lint.mjs` checks what exists so far and grows with later tasks: nothing under `video/` outside `video/tools/` and `video/vendor/` uses `Date`, `Math.random`, `fetch(`, `setTimeout`, `setInterval` or `repeat: -1`; every tween states its ease; no tween on position or scale is shorter than 0.3 seconds; nothing imports from `sp/`, `client/` or `tests/` except `sp/lib/config.ts`. Scripts: `"video:check"` (the lint, then the HyperFrames CLI's own lint as its skill describes), `"video:render"` (`node video/tools/render.mjs`, a stub until P10-25) and `"video:verify"` (`node video/tools/verify.mjs`, a stub until P10-25). From this task `docs/kukulu.json` runs `npm run video:check` for `video/`.
**Acceptance tests:** None (scaffold). Acceptance: `npm run video:check` exits 0; `git check-ignore video/out video/assets/narration video/assets/captures` lists all three.
**Out of scope:** Scenes, script, capture, narration; `hyperframes preview`, `publish`, `cloud`, `feedback`, `auth login`, `open`.
**Verification:** `kukulu_verify`.
**Depends on:** P10-01

### P10-03: The script

**Goal:** Write the whole narration script as the single source for words and timing.
**Files touched:** `video/script.json`, `video/tools/lint.mjs`
**Design constraints:** SPEC 6.9 "Script", the chapter table and "Owner decisions". `video/script.json` is an ordered list of scenes, each with `id`, `chapter` (1 to 10), `text` (shown in captions), `say` (only when a respelling is needed: "Kūkulu" is said "koo-KOO-loo", ".docx" is said "dot doc x") and `shots` (the ids of the shots it covers, defined in P10-05; drawn chapters 1, 9 and 10 name none or reuse chapter 2's). A scene is one or two sentences, about 19 spoken words, and names things in the order the picture shows them. Plain words, second person, present tense; no superlatives, no "revolutionary", no rhetorical questions after chapter 1. The whole script is at most `narration.maxScriptChars` characters and, at a normal speaking rate, lands between `length.minSeconds` and `length.maxSeconds`. Claims are limited to what this build does: it does not say "replaces Word" without qualification, mentions tracked changes only to say they are not here, and names no customer, price or date. Chapter 9 says how it is built: one Space (sign-in, a database, a daily job), every table denying direct access, conversion in the browser, built from a written specification by an unattended Kūkulu flight, with any count left as a `{fact:...}` token that P10-04 fills. Extend `video/tools/lint.mjs` to check the schema, the character budget (read from `film.config.json`), the banned words, the word count per scene (12 to 30) and that every chapter 1 to 10 has at least one scene.
**Acceptance tests:** None (prose and data). Acceptance: `npm run video:check` exits 0 with the script checks active.
**Out of scope:** Synthesizing speech; choosing another voice.
**Verification:** `kukulu_verify`.
**Depends on:** P10-02

### P10-04: Facts and build tools

**Goal:** Read the film's facts from the repository, and write scene timings from narration durations.
**Files touched:** `video/tools/facts.mjs`, `video/tools/build.mjs`, `video/facts.json`, `package.json`
**Design constraints:** SPEC 6.9 chapter 9 ("any count shown is read from `docs/PROGRESS.md`, the test run and `.kukulu/state.json` at build time by `video/tools/facts.mjs`, never typed") and "Structure" ("`video/tools/build.mjs` writes each scene's `data-start` and `data-duration` from the narration durations. Copy on screen comes from `script.json` and the captures, never retyped"). `facts.mjs` writes `video/facts.json`: tasks done and total from `docs/PROGRESS.md`, the number of passing tests from a fresh `npm test -- --run` and `npm run test:editor` (their reporters' totals), review rounds from `.kukulu/state.json`, and the count of tables in `sp/schema.ts`; a fact it cannot read is omitted and the scene that names it must fall back to wording without a number (lint enforces that no number in chapter 9's on-screen copy is typed). `build.mjs` reads `script.json` and `video/assets/narration/<scene id>.json` (duration and word timings; absent until P10-08, in which case it estimates from the word count and marks the build as provisional), fills the `{fact:...}` tokens, and writes each scene host's `data-start` and `data-duration` in `video/index.html` plus a generated `video/timeline.json` the compositions read. Both are tools (clock and network rules of rule 27 do not bind `video/tools/`), but `build.mjs` output is deterministic for the same inputs. Add the script `"video:build": "node video/tools/facts.mjs && node video/tools/build.mjs"`.
**Acceptance tests:** None (tools). Acceptance: `npm run video:build && npm run video:check` exits 0; running the build twice leaves `git status` unchanged.
**Out of scope:** Narration and capture.
**Verification:** `kukulu_verify`.
**Depends on:** P10-03

### P10-05: Shot list and capture tool

**Goal:** List every shot and write the tool that captures them from the live Space.
**Files touched:** `video/shots.json`, `video/tools/capture.mjs`, `video/tools/lint.mjs`, `package.json`
**Design constraints:** SPEC 6.9 "Capture", the chapter table and "Motion" (no captured image is shown larger than its own pixels: where the camera goes closer, capture that element separately at device scale factor 3); the session and secrets protocols; this plan's decision on pacing (one still per typed word and one per non-typing action in chapter 2). `video/shots.json` lists every shot in story order: `id`, the persona (through "View as", or the home account), the path, the steps to reach the state, named targets as selectors, and whether the shot writes. `capture.mjs`: Playwright, headless Chromium, `.flight/state.json`, the viewport of `capture.viewport`; each shot saves `video/assets/captures/<shot>.png` and `<shot>.json` (page size and the bounding box of every named target). Chapter 2's typing is a run of stills in a document inside a folder named "Film" that the capture creates as Maya. Chapter 5's grant to Aiko Tanabe, chapter 6's comment and reply, and chapter 8's approval of Wren Tolliver and one ownership transfer are real writes made by the capture, which is why it runs once, in story order, on a freshly seeded Space; `--resume` continues from the first missing shot without repeating a write. The PDF page of chapter 7 is produced with `page.pdf` and rasterized to PNG at the capture scale. Chapter 10 reuses chapter 2's document. `--static` takes the same shots from the local harness loaded with the fixtures, writes the same files and sets `"source": "harness"` in `video/assets/captures/manifest.json`. The tool also writes the tracked `video/capture.lock.json` (shot ids, pixel sizes, SHA-256, source). It always returns to the home account. Extend the lint: every shot named in `script.json` exists in `shots.json`. Add the script `"video:capture": "node video/tools/capture.mjs"`.
**Acceptance tests:** None offline. Acceptance: `node --check video/tools/capture.mjs`; `npm run video:check` exits 0.
**Out of scope:** Running the capture (P10-06); redrawing any screen.
**Verification:** `kukulu_verify`.
**Depends on:** P10-03

### P10-06: Capture

**Goal:** Capture every shot, once, in story order.
**Files touched:** `video/capture.lock.json`
**Design constraints:** SPEC 6.9 "Capture" and its fallback; the session protocol. First check that the live Space is freshly seeded: `.flight/seed.json` exists and `npm run space:smoke` passes. If so, run `npm run video:capture` (a 30-minute step: start it in the background and poll its output, never as one long foreground call); on an interruption continue with `--resume`. The fallback is taken only when `tools/session.mjs` exits 4 twice or Phase 9 did not leave a seeded live Space: run `npm run video:capture -- --static`; the film then carries the caption "Screens from a local build" on its first interface scene (P10-12 reads the manifest's `source`). Read ten captures spread over the chapters as images and confirm each shows the state its shot names; a wrong shot is fixed in `shots.json` or the tool and retaken only if it wrote nothing (a shot that wrote is never repeated on the live Space). Commit `video/capture.lock.json`; the images stay ignored. Record the source (live or harness) and the shot count in the progress log.
**Acceptance tests:** Every shot of `video/shots.json` has its `.png` and `.json` under `video/assets/captures/`, and `video/capture.lock.json` lists them all.
**Out of scope:** Editing or retouching a capture; redrawing a screen.
**Verification:** `kukulu_verify`.
**Depends on:** P10-05

### P10-07: Narration tool

**Goal:** Write the tool that turns the script into speech with word timings, within a spend limit.
**Files touched:** `video/tools/narrate.mjs`, `video/narration.lock.json`, `package.json`
**Design constraints:** SPEC 6.9 "Narration" and "Owner decisions"; rule 26 and the secrets protocol. For each scene, `POST https://api.elevenlabs.io/v1/text-to-speech/{voice.id}/with-timestamps` with `model_id` from `voice.model`, the output format, fixed `voice_settings`, and the neighbors' text as `previous_text` and `next_text`; the text sent is `say` when present, else `text`. Write `video/assets/narration/<scene id>.mp3` and `<scene id>.json` (duration and word timings). Cache by the SHA-256 of the sent text and the voice settings in the tracked `video/narration.lock.json`, so an unchanged scene is never synthesized twice. Add every request's character count to `.flight/narration-ledger.json` and refuse, before sending, a request that would pass `narration.maxSpendChars`. The key is read from `process.env.ELEVENLABS_API_KEY` and never printed, logged or written; errors print the status only. `--dry-run` lists what would be sent and the spend it would add. No other voice, no other engine. Add the script `"video:narrate": "node video/tools/narrate.mjs"`.
**Acceptance tests:** None offline. Acceptance: `node --check video/tools/narrate.mjs`; `npm run video:narrate -- --dry-run` lists every scene and a total under the limit; the constraint `no-elevenlabs-key` passes.
**Out of scope:** Running it (P10-08).
**Verification:** `kukulu_verify`.
**Depends on:** P10-03

### P10-08: Narrate

**Goal:** Synthesize the narration for every scene.
**Files touched:** `video/narration.lock.json`, `video/script.json`, `video/index.html`, `video/timeline.json`
**Design constraints:** SPEC 6.9 "Narration" and "Owner decisions": if ElevenLabs cannot be reached, the key is absent, or `narration.maxSpendChars` is spent, this task blocks (`Narration: BLOCKED <reason>`); the film is never rendered with another voice or with silence. Run `npm run video:narrate`. Then `npm run video:build` and read the total: it must fall between `length.minSeconds` and `length.maxSeconds`. If it does not, edit `script.json` (only the scenes that need it, so the cache keeps the rest), narrate again and rebuild, watching the ledger. Listen-free checks: every scene has a duration and word timings covering every word; no scene is shorter than 2 seconds. Record in the progress log the total duration and the characters spent so far.
**Acceptance tests:** Every scene of `script.json` has its `.mp3` and `.json`; the built total is within the configured length.
**Out of scope:** Another voice or engine; changing `voice.id`.
**Verification:** `kukulu_verify`.
**Depends on:** P10-07, P10-04

### P10-09: Shared pieces: the paper motif and the frame

**Goal:** Build the sheet-of-paper motif that carries every chapter change, and the frame captures are shown in.
**Files touched:** `video/compositions/shared/paper.html`, `video/compositions/shared/frame.html`, `video/lib/look.css`, `video/lib/paper.js`, `video/tools/lint.mjs`
**Design constraints:** SPEC 6.9 "Look" and "Motion"; rule 27; `video/SPEC.md`. Look: chrome white, desk `#EEF0F2`, ink `#16181D`, accent `#3D4EE8`, comment highlight `#FFE58A`; Geist for text and Source Serif 4 for display from `video/assets/fonts/`. The motif is the sheet of paper: a page turns, a page slides onto the desk; it is the only transition between chapters. The frame holds a capture at no more than its own pixels, on the desk color, with the page edge and shadow of the product. Every tween states its ease; no tween on position or scale is shorter than 0.3 seconds; nothing bounces or overshoots by more than 2 percent; no `repeat: -1`. Extend the lint to fail on an overshooting ease (back, elastic, bounce) and on an unnamed ease.
**Acceptance tests:** None (visual). Acceptance: `npm run video:check` exits 0; `npx hyperframes snapshot` of a test host showing a page turn and a framed capture, read as images, shows both mounted correctly.
**Out of scope:** Chapters; `hyperframes preview`.
**Verification:** `kukulu_verify`.
**Depends on:** P10-02

### P10-10: Shared pieces: camera, pointer, caret, highlight and labels

**Goal:** Build the pieces that make a still capture move and point.
**Files touched:** `video/compositions/shared/camera.html`, `video/compositions/shared/pointer.html`, `video/lib/camera.js`, `video/lib/pointer.js`, `video/lib/highlight.js`, `video/lib/caret.js`, `video/tools/lint.mjs`
**Design constraints:** SPEC 6.9 "Motion", which the reviewer checks. Camera: every captured screen is under a slow move, and the camera travels to what the narrator names using the measured boxes of the shot's `.json`; a change of state on the same page is a transition between two stills aligned on the page frame with the changed region revealed, never a hard cut; the camera never shows a capture larger than its own pixels (it switches to the separately captured close shot). Pointer: drawn, moves on curved paths, arrives before the change it causes. Caret: drawn, typing appears at the cadence of the captured stills. Highlight: a 2 px accent outline around the measured box with everything else dimmed to no less than 55 percent. Labels appear when the narrator names them, timed from the word timings in `video/timeline.json`. The picture is never unchanged for longer than `motion.maxFreezeSeconds` (read from `film.config.json`). All timing derives from the timeline, never from a clock or a timer (rule 27). Extend the lint: a scene that shows a capture must attach a camera move.
**Acceptance tests:** None (visual). Acceptance: `npm run video:check` exits 0; snapshots of a test host with a camera move, a pointer path, a typing run and a highlight, read as images, show each correctly.
**Out of scope:** Chapters.
**Verification:** `kukulu_verify`.
**Depends on:** P10-09

### P10-11: Chapter 1: cold open

**Goal:** Build the scenes of chapter 1.
**Files touched:** `video/compositions/ch01/`, `video/index.html`
**Design constraints:** SPEC 6.9 chapter table, row 1 (about 0:00 to 0:25): drawn in the film's own vector style, a blank sheet of paper settles onto a desk and the question "What do you need from a word processor?" resolves into the product name "Nebula Docs"; no interface yet. One sub-composition per scene under `video/compositions/ch01/`; `video/index.html` gains only the scene hosts. Copy on screen comes from `script.json`, never retyped. Timing comes from `video/timeline.json` (the word timings). The motion rules of P10-09 and P10-10 bind. After building, `npx hyperframes snapshot` at the midpoint of each scene, read each image, and fix any mount defect.
**Acceptance tests:** None (visual). Acceptance: `npm run video:check` exits 0; a snapshot per scene, read, shows the scene mounted with its text.
**Out of scope:** Any captured screen.
**Verification:** `kukulu_verify`.
**Depends on:** P10-08, P10-09

### P10-12: Chapter 2: the page

**Goal:** Build the scenes of chapter 2.
**Files touched:** `video/compositions/ch02/`, `video/index.html`
**Design constraints:** SPEC 6.9 chapter table, row 2 (about 0:25 to 1:20): a new document as Maya; the page, the ruler, the margins; she types a title, a heading and a paragraph; styles from the menu; a list; a table; zoom to two pages and back, and no line moves. Live captures only, each under a camera move, typing shown with the drawn caret at the cadence of the stills (one per word, one per action), the pointer arriving before each change. If `video/assets/captures/manifest.json` has `"source": "harness"`, the first interface scene carries the caption "Screens from a local build". One sub-composition per scene; copy from `script.json`; timing from `video/timeline.json`. Snapshot each scene's midpoint, read it, fix mount defects.
**Acceptance tests:** None (visual). Acceptance: `npm run video:check` exits 0; a snapshot per scene, read, shows a real capture with its overlay.
**Out of scope:** Redrawing the interface.
**Verification:** `kukulu_verify`.
**Depends on:** P10-08, P10-10, P10-06

### P10-13: Chapter 3: a real document

**Goal:** Build the scenes of chapter 3.
**Files touched:** `video/compositions/ch03/`, `video/index.html`
**Design constraints:** SPEC 6.9 chapter table, row 3 (about 1:20 to 2:05): the nine-page plan; the outline with page numbers, a jump to page 4, a footnote at the foot of its page, the running header and page numbers, the word count, find and replace. Live captures under camera moves that travel to each named thing by its measured box; highlights as the 2 px outline with the rest dimmed no lower than 55 percent; labels timed from the word timings. One sub-composition per scene; copy from `script.json`. Snapshot each scene's midpoint, read it, fix mount defects.
**Acceptance tests:** None (visual). Acceptance: `npm run video:check` exits 0; a snapshot per scene, read, shows the named element highlighted.
**Out of scope:** Redrawing the interface.
**Verification:** `kukulu_verify`.
**Depends on:** P10-08, P10-10, P10-06

### P10-14: Chapter 4: it keeps your work

**Goal:** Build the scenes of chapter 4.
**Files touched:** `video/compositions/ch04/`, `video/index.html`
**Design constraints:** SPEC 6.9 chapter table, row 4 (about 2:05 to 2:50): "Saved · version N" ticking over; the editing line; the recovered-draft notice on Home; version history, "Sent to leadership", a restore that first saves the current text. State changes on the same page are transitions between two aligned stills with the changed region revealed, never a hard cut. One sub-composition per scene; copy from `script.json`; timing from the timeline. Snapshot each scene's midpoint, read it, fix mount defects.
**Acceptance tests:** None (visual). Acceptance: `npm run video:check` exits 0; a snapshot per scene, read, shows the intended state.
**Out of scope:** Redrawing the interface.
**Verification:** `kukulu_verify`.
**Depends on:** P10-08, P10-10, P10-06

### P10-15: Chapter 5: share with the people you choose

**Goal:** Build the scenes of chapter 5.
**Files touched:** `video/compositions/ch05/`, `video/index.html`
**Design constraints:** SPEC 6.9 chapter table, row 5 (about 2:50 to 3:40): the share page; everyone at the company can view; Aiko added as "Can comment"; Priya, a guest, sees only this one document; Renee's access comes from the folder. The pointer shows each action and arrives before the change. One sub-composition per scene; copy from `script.json`; timing from the timeline. Snapshot each scene's midpoint, read it, fix mount defects.
**Acceptance tests:** None (visual). Acceptance: `npm run video:check` exits 0; a snapshot per scene, read, shows the intended state.
**Out of scope:** Redrawing the interface.
**Verification:** `kukulu_verify`.
**Depends on:** P10-08, P10-10, P10-06

### P10-16: Chapter 6: review

**Goal:** Build the scenes of chapter 6.
**Files touched:** `video/compositions/ch06/`, `video/index.html`
**Design constraints:** SPEC 6.9 chapter table, row 6 (about 3:40 to 4:55): as Dev, select a phrase and comment; as Maya, the card beside the text, a reply, she rewrites the sentence and the highlight follows; a comment whose words changed stays attached to its paragraph; resolve; the notification list. The change of persona is shown by the "Viewing as" bar in the captures, and the narration names who is acting. One sub-composition per scene; copy from `script.json`; timing from the timeline. Snapshot each scene's midpoint, read it, fix mount defects.
**Acceptance tests:** None (visual). Acceptance: `npm run video:check` exits 0; a snapshot per scene, read, shows the intended state.
**Out of scope:** Redrawing the interface.
**Verification:** `kukulu_verify`.
**Depends on:** P10-08, P10-10, P10-06

### P10-17: Chapter 7: Word in, paper out

**Goal:** Build the scenes of chapter 7.
**Files touched:** `video/compositions/ch07/`, `video/index.html`
**Design constraints:** SPEC 6.9 chapter table, row 7 (about 4:55 to 5:55): import a `.docx` and its headings, table and footnotes arrive intact; page setup, change a margin and the pages repaginate; print, the PDF page beside the editor page, line for line; download a Word file. The PDF page is the rasterized capture of P10-05, shown beside the editor capture at the same scale with matching lines aligned. One sub-composition per scene; copy from `script.json`; timing from the timeline. Snapshot each scene's midpoint, read it, fix mount defects.
**Acceptance tests:** None (visual). Acceptance: `npm run video:check` exits 0; a snapshot of the side-by-side scene, read, shows the two pages aligned.
**Out of scope:** Redrawing the interface or the PDF.
**Verification:** `kukulu_verify`.
**Depends on:** P10-08, P10-10, P10-06

### P10-18: Chapter 8: who runs it

**Goal:** Build the scenes of chapter 8.
**Files touched:** `video/compositions/ch08/`, `video/index.html`
**Design constraints:** SPEC 6.9 chapter table, row 8 (about 5:55 to 6:30): Admin, as the home account; people and roles, a pending guest approved, a departed member's document transferred without anyone reading it, the audit note. The narration and labels make the point that admins see titles and owners, never the text. One sub-composition per scene; copy from `script.json`; timing from the timeline. Snapshot each scene's midpoint, read it, fix mount defects.
**Acceptance tests:** None (visual). Acceptance: `npm run video:check` exits 0; a snapshot per scene, read, shows the intended state.
**Out of scope:** Redrawing the interface.
**Verification:** `kukulu_verify`.
**Depends on:** P10-08, P10-10, P10-06

### P10-19: Chapter 9: how it is built

**Goal:** Build the scenes of chapter 9.
**Files touched:** `video/compositions/ch09/`, `video/index.html`
**Design constraints:** SPEC 6.9 chapter table, row 9 (about 6:30 to 7:10) and "Look" (chapter 9 is on `#16181D`): a dark, drawn chapter. One Space: sign-in, a database, a daily job, nothing else. Every table denies direct access; one door to the data, drawn as a diagram that grows from SPEC 4 (pages, actions and routes call one data layer, which asks policy and then the database). Conversion happens in the browser. Built from a written specification by an unattended Kūkulu flight; any count shown is read from `video/facts.json` through the timeline, never typed, and a missing fact means the scene shows the wording without a number. The paper motif carries the change into and out of the dark chapter. One sub-composition per scene; copy from `script.json`. Snapshot each scene's midpoint, read it, fix mount defects.
**Acceptance tests:** None (visual). Acceptance: `npm run video:check` exits 0 (its rule that chapter 9 types no number is active); a snapshot per scene, read, shows the diagram mounted.
**Out of scope:** Any claim the build does not support.
**Verification:** `kukulu_verify`.
**Depends on:** P10-08, P10-09, P10-04

### P10-20: Chapter 10: close

**Goal:** Build the scenes of chapter 10.
**Files touched:** `video/compositions/ch10/`, `video/index.html`
**Design constraints:** SPEC 6.9 chapter table, row 10 (about 7:10 to 7:35): back to the page, the plan's last line being typed (reusing chapter 2's captured document and typing stills); one line, "your documents, in a place you own", as `script.json` words it; the name; no address, since the Space is private. One sub-composition per scene; copy from `script.json`; timing from the timeline. Snapshot each scene's midpoint, read it, fix mount defects.
**Acceptance tests:** None (visual). Acceptance: `npm run video:check` exits 0; a snapshot of the last scene, read, shows the product name and no address.
**Out of scope:** A Space address, a price, a date, a customer.
**Verification:** `kukulu_verify`.
**Depends on:** P10-08, P10-10, P10-06

### P10-21: Sound and the mix

**Goal:** Add the bed and interface sounds under the narration and produce a mix at the target loudness.
**Files touched:** `video/tools/mix.mjs`, `video/sound.json`, `video/index.html`, `video/tools/lint.mjs`
**Design constraints:** SPEC 6.9 "Sound"; `media-use` with `references/audio.md` and `references/mixing.md`. Narration is the clock. Run `npx hyperframes auth status`: when signed in, take one calm instrumental bed from the catalog through `media-use`, ducked under the voice as `mixing.md` describes; when not, use no music (never sign in). Add quiet interface sounds from the bundled set on the pointer's actions and soft key sounds under typing, placed from `video/timeline.json` and listed in `video/sound.json`. `video/tools/mix.mjs` measures the final mix: integrated loudness at `loudness.targetLufs` within `loudness.toleranceLu` and true peak at or below -1 dBTP, adjusting the master gain until both hold, and prints the two measurements. Downloaded audio stays out of git (under an ignored directory beside the narration); `video/sound.json` records what was used and whether a bed is present.
**Acceptance tests:** None offline. Acceptance: `node video/tools/mix.mjs --measure` reports loudness within tolerance and a true peak at or below -1 dBTP; `npm run video:check` exits 0.
**Out of scope:** A second voice; `hyperframes auth login`.
**Verification:** `kukulu_verify`.
**Depends on:** P10-20

### P10-22: Captions

**Goal:** Write the caption file from the word timings.
**Files touched:** `video/tools/captions.mjs`, `package.json`
**Design constraints:** SPEC 6.9 "Captions" and 2 (non-goal for the film: burned-in captions). `video/tools/captions.mjs` writes `video/out/nebula-docs-walkthrough.vtt` from the scenes' `text` (never `say`) and the word timings: cues of at most two lines and about 42 characters a line, breaking at sentence and clause ends, never overlapping, each inside its scene's time. The final file carries it as a soft subtitle track (P10-25 muxes it); nothing is burned into the picture. Add the script `"video:captions": "node video/tools/captions.mjs"`.
**Acceptance tests:** None offline. Acceptance: `npm run video:captions` writes a file that starts with `WEBVTT`, whose cues are in order and non-overlapping, and whose text equals the script's `text` joined.
**Out of scope:** Burned-in captions; translations.
**Verification:** `kukulu_verify`.
**Depends on:** P10-08

### P10-23: Film README

**Goal:** Write `video/README.md`.
**Files touched:** `video/README.md`
**Design constraints:** SPEC 6.9 "Delivery" and SPEC 8 Phase 10 (the README comes before the review and the render, so that nothing under `video/` changes after the render). What the film is and who it is for; the files (`script.json`, `shots.json`, `film.config.json`, `compositions/`, `tools/`); how to rebuild it step by step (`video:build`, `video:capture`, `video:narrate`, `video:captions`, `video:check`, `video:render`, `video:verify`), what each needs (a session, a freshly seeded Space, `ELEVENLABS_API_KEY`, HyperFrames 0.10.x, ffmpeg) and what is not committed (`video/out/`, `video/assets/narration/`, `video/assets/captures/`); the owner decisions that must not be changed; that the capture writes to the Space and runs once. No key, no Space address.
**Acceptance tests:** None (a document).
**Out of scope:** Results of the render (they go in the progress log, P10-27).
**Verification:** `kukulu_verify`.
**Depends on:** P10-02

### P10-24: Review before render

**Goal:** Look at every scene as a still before spending hours on a render.
**Files touched:** `video/REVIEW.md`, `video/compositions/`, `video/index.html`
**Design constraints:** SPEC 6.9 "Review before render" and `references/review.md`. After `npm run video:build` and `npm run video:check` pass: `npx hyperframes snapshot` at the midpoint of every scene and at every chapter change; read every image; write `video/REVIEW.md` as `review.md` describes (per scene: what is on screen, whether the capture is real and no larger than its pixels, whether the named thing is highlighted, text overflow, mount defects, and the motion rules that can be judged from stills). A scene with a mount defect is fixed before rendering, and its snapshot retaken. Also confirm from the timeline that no scene holds one unchanged picture longer than `motion.maxFreezeSeconds` and that within a chapter there is no hard cut.
**Acceptance tests:** None (review). Acceptance: `video/REVIEW.md` has an entry for every scene of `script.json`, none marked as a mount defect.
**Out of scope:** `hyperframes preview`; rendering.
**Verification:** `kukulu_verify`.
**Depends on:** P10-21, P10-22, P10-11, P10-12, P10-13, P10-14, P10-15, P10-16, P10-17, P10-18, P10-19

### P10-25: Render and verify

**Goal:** Render the film and prove the file meets its specification.
**Files touched:** `video/tools/render.mjs`, `video/tools/verify.mjs`
**Design constraints:** SPEC 6.9 "Render and verify" and 7. `video/tools/render.mjs` (`npm run video:render`): builds, renders with the HyperFrames CLI at 1920 x 1080 and the configured `fps`, mixes the audio (P10-21), writes the captions (P10-22) and muxes them as a soft subtitle track, into `video/out/nebula-docs-walkthrough.mp4`. `video/tools/verify.mjs` (`npm run video:verify`) exits non-zero unless: the file exists; its duration is between `length.minSeconds` and `length.maxSeconds`; it is 1920 x 1080 at 60 frames per second with an audio stream and a subtitle stream; integrated loudness is within tolerance; no stretch longer than `motion.maxFreezeSeconds` is frozen (frame differencing at 5 frames per second); and the narration spend in `.flight/narration-ledger.json` is within `narration.maxSpendChars`. Every threshold is read from `video/film.config.json`. The render takes hours: it runs only through `kukulu_verify`, where `docs/kukulu.json` gives `npm run video:render` and `npm run video:verify` a `timeoutMs` of 14400000 from this task; never start it as a foreground shell call. If verification fails, fix the cause (a frozen stretch, a length outside the range) in the scenes and run `kukulu_verify` again; each run renders again.
**Acceptance tests:** `npm run video:verify` exits 0 (through `kukulu_verify`).
**Out of scope:** Committing the rendered file; another aspect ratio.
**Verification:** `kukulu_verify` (runs `video:check`, `video:render`, `video:verify`).
**Depends on:** P10-24

### P10-26: Record narration spend against the budget

**Goal:** Close the film's one tunable: what the narration cost against `narration.maxSpendChars`.
**Files touched:** `docs/tuning.md`
**Design constraints:** SPEC 5 marks `narration.maxSpendChars` (24000) as an assumption that includes retakes; the tuning protocol in CLAUDE.md. Before: the budget and the script's length in characters. Measured: the total in `.flight/narration-ledger.json` and the number of retakes. After: the value is kept (the operator owns it; this task changes nothing under `video/`, which would trigger another render). Append the row to `docs/tuning.md` with a one-line recommendation for the next film, and note that `voice.id` and the implementer routing are operator settings no task tuned.
**Acceptance tests:** None (a record).
**Out of scope:** Editing `video/film.config.json`.
**Verification:** `kukulu_verify`. Record before, measured and after in the commit message and the progress log.
**Depends on:** P10-08

### P10-27: Delivery and Phase 10 end

**Goal:** Record what was made, upload it privately, push the branch and hand over the one check only a person can do.
**Files touched:** `docs/manual-checks.md`
**Design constraints:** SPEC 6.9 "Delivery" and the phase end protocol. Record in the progress log: the file's path (`video/out/nebula-docs-walkthrough.mp4`), duration, size, capture source (live or harness), characters of narration spent, and `Manual check: NOT VERIFIED (human)`: watch it. Then upload the file as a private Storage object with `node tools/sf.mjs storage put <file> --content-type video/mp4 --json` (never `--public`) and record the object id, or `Upload: NOT DONE (human)` when it cannot be done; never share it. Append "Phase 10" to `docs/manual-checks.md`: watch the film end to end; check the claims against what the build does; listen to the narration and the mix; decide whether to drop the spike tables and open the Space. If the film was not rendered (narration blocked or the render failed), say so plainly here instead. Touch nothing under `video/`.
**Acceptance tests:** None.
**Out of scope:** `--public`; `sf share`; committing media.
**Verification:** `kukulu_verify`; `git push` succeeds; the log line `Manual check: NOT VERIFIED (human)` is written.
**Depends on:** none

## Spec issues

- SPEC 5 says the starter commit, `docs/platform/` and the linked Space are provisioned before the flight, and SPEC 7 says the four commands pass in the starter. At plan time the repository holds only `docs/` and `.kukulu/`. Resolution: P0-01 checks and halts with the list of what is missing; the operator lands the starter on `main` and resumes.
- SPEC 6.1 gives `pageOf(breaks, blockId, line)`, but a block that no break names cannot be placed from those three arguments. Resolution: a fourth parameter `order` (block ids in document order), P4-02.
- SPEC 8 Phase 3 and the mock call for font and size controls, while SPEC 6.4 lists the marks exhaustively with no font or size. Resolution: document-level attributes `bodyFont` and `bodySizePt`, with a plan-added key `fonts.sizesPt`, P3-22.
- SPEC 6.8's smoke check expects `/d/<plan id>/share/` to return 200 with the session, but SPEC 6.7 gives the home account only `editor` on the plan and SPEC 6.3 gives the share page to the owner. Resolution: the smoke check opens the share page as Maya through "View as", P9-02.
- Rule 9 forbids a tunable's number outside `sp/lib/config.ts`, while SPEC 4 lets `sp/schema.ts` import `spacepress` only and SPEC 5 requires `.max(191)`. Resolution: the schema writes 191 literally, and the constraints do not treat it as a violation.
- Rule 9 also covers `tests/`, while SPEC 6.1 states `pageBox` results "at 96". Resolution: tests read `config.page.dpi` and assert the stated pixel results.
- Rule 19 allows no absolute URL in `client/`, but inline SVG built with DOM calls (rule 11) needs the SVG namespace string. Resolution: the constraint allows `www.w3.org` namespace identifiers and nothing else.
- Rule 7's list of literals includes `"none"`, which is also a `footerKind`. Resolution: footer kinds are checked through a list or lookup under `sp/`; the constraint for rule 7 is scoped to `sp/`, and the client's side of rule 7 is checked by reading.
- SPEC 6.2 says each sharing function writes an audit row and a notification, but SPEC 6.6 defines no notification kind for removing a grant or changing general access, and a folder grant has no document for the notification to open. Resolution: `shareSet` notifies (`shared`, with a plan-added `notifications.folderId` for folders), `transferOwnership` notifies (`ownership`), the other two write the audit row only.
- SPEC 6.2 lists the functions that take no actor; the landing page also needs to know whether an organization exists before anyone is a member. Resolution: `org.find()` takes no actor, P1-05.
- The mock shows things SPEC does not provide for: "2 reading" in the title bar, a "Trade, 6 x 9 in" paper, "0 failed" saves, and deleting a named version. Resolution: none is built; saves and conflicts are counted from audit rows.
- `History.dc.html` shows a word count per version and SPEC 6.6 requires one notification row per `dedupeKey`; neither has a column in the data model. Resolution: plan-added columns `snapshots.wordCount` and `notifications.dedupeKey`.
- SPEC 6.7 speaks of "the three threads of the mock" while `Main.dc.html` and `Editor.dc.html` count four open threads on the plan. Resolution: four open (the three cards of the mock plus one detached) and eleven resolved.
- SPEC 6.9 "Delivery" has the last task write `video/README.md`; SPEC 8 Phase 10 puts the README before the review and the render. Resolution: SPEC 8's order, so that the last task changes nothing under `video/`.
- SPEC 7 makes `npm run video:render` an `extraVerify` command for `video/`. Any review fix that touches `video/` after P10-25 therefore renders again, for up to four hours. No resolution is proposed; the operator should know the cost.
- SPEC 9 item 5 asks whether Firefox prints the three pages; headless Firefox cannot write a PDF. Resolution: recorded as not measurable, and the SPEC 6.5 notice is taken as the fallback.
- SPEC 7 adds `npm run build:client` in Phase 3, but the Phase 2 title filter is browser code and Phase 2 publishes. Resolution: the script exists from P0-03 and gains its production settings in P3-01.
- SPEC does not say what display name the flight's own account takes at first-run setup. Resolution: the name Spacefast prefills, or "Home Account" when it is empty.

## Review fixes (round 1)

### R1-01: Rule 7: the named-editor test moves into policy.ts, and the constraint catches a laundered role literal

**Goal:** Stop sp/data/threads.ts deciding who counts as an editor by comparing ranks against a role literal held in a typed constant, and make policy-literals-in-policy catch that shape.
**Files touched:** sp/lib/policy.ts, sp/data/threads.ts, tests/lib/policy.test.ts, docs/kukulu.json
**Design constraints:** SPEC rule 7 (comparisons against role literals only in sp/lib/policy.ts), rule 13 (each new export of sp/lib/policy.ts is called in tests/lib/policy.test.ts), rule 16 (plain if statements, no &&, || or ?: on a return in policy.ts). Add a helper to sp/lib/policy.ts, for example `grantCanEdit(role: GrantRole): boolean`, true only for an editor grant. In sp/data/threads.ts namedEditors, replace `const editor: GrantRole = "editor"; const rank = roleRank(editor); if (roleRank(g.role) >= rank)` with that helper, for both the document grants and the folder grants. In docs/kukulu.json, extend `policy-literals-in-policy` (or add a sibling constraint with the same paths and exclude) with an alternative matching a const declaration typed as GrantRole, Access, OrgRole, MemberStatus or DocRole and initialized with one of the rule 7 literals. Add the diff's own line `  const editor: GrantRole = "editor";` to shouldMatch, and `let access: Access = "none";` and `const GRANT_ROLES: GrantRole[] = ["viewer", "commenter", "editor"];` to shouldNotMatch (a let default and a literal list are allowed).
**Acceptance tests:** tests/lib/policy.test.ts: "grantCanEdit is true only for an editor grant" (editor true; commenter and viewer false). The extended constraint's own fixture self-test in kukulu_verify (shouldMatch `  const editor: GrantRole = "editor";`) would have caught the original line.
**Out of scope:** Changing which notifications are sent or to whom; other uses of roleRank; literal lists used for input validation.
**Verification:** kukulu_verify (constraints with fixtures green, vitest green, compiler-mem for sp/).
**Depends on:** none

### R1-02: Layering: server fragments import sp/lib only, and the layering constraints point at sp/components/

**Goal:** Move every action binding out of sp/components/ into the pages under sp/app/, and retarget the three layering constraints that still name sp/ui/, so the fragment boundary of SPEC 4 is checked again.
**Files touched:** docs/kukulu.json, sp/components/listView.tsx, sp/components/homeView.tsx, sp/components/folderView.tsx, sp/components/docRow.tsx, sp/components/demoSection.tsx, sp/components/peopleTable.tsx, sp/components/counts.tsx, sp/components/accessTable.tsx, sp/components/versionList.tsx, sp/components/docTable.tsx, sp/app/home/page.tsx, sp/app/home/page/[n]/page.tsx, sp/app/folder/[id]/page.tsx, sp/app/shared/page.tsx, sp/app/starred/page.tsx, sp/app/trash/page.tsx, sp/app/admin/page.tsx, sp/app/admin/people/page/[n]/page.tsx, sp/app/d/[id]/share/page.tsx, sp/app/d/[id]/history/page.tsx, sp/app/d/[id]/history/[rev]/page.tsx
**Design constraints:** SPEC 4 module table and PLAN P1-10: the server-rendered fragments (now under sp/components/ because of F1003) import sp/lib/ only. Use the pattern sp/app/layout.tsx already uses for ActingBar: the page imports the action and passes the bound <form action={...}> down as children or as a render function prop (for per-row forms such as docRow's rename, move, star and trash). Markup, classes, copy, one h1 per page and trailing-slash links stay exactly as they are; rules 5, 7, 10 and 11 still hold. In docs/kukulu.json: set `ui-imports-core-only` paths to ["sp/components/"] and add `import { createFolder } from "../actions/folders";` to its shouldMatch; add `components` to the forbidden directory alternatives of `data-layer-imports` and `actions-never-import-app`, each with a shouldMatch fixture such as `import { DocRow } from "../components/docRow";`. If the SpacePress compiler refuses a render function prop, record the sf check error and block the task rather than keeping the import.
**Acceptance tests:** The retargeted `ui-imports-core-only` constraint, whose shouldMatch fixture `import { createFolder } from "../actions/folders";` is the diff's own line: run against the current tree it reports the nine sp/components/ files, so it would have caught the finding. After the change it reports no hits. `npm run check` stays green.
**Out of scope:** Visual or copy changes; moving files between directories; editing actions or data functions; publishing (R1-06 publishes).
**Verification:** kukulu_verify with the changed files (constraints, sf check, compiler-mem).
**Depends on:** none

### R1-03: Paging tests: continuation header room, widows on later splits, exact-fit remainder

**Goal:** Add table-driven cases to tests/client/paging.test.ts that kill the three surviving mutants of client/lib/paging.ts.
**Files touched:** tests/client/paging.test.ts
**Design constraints:** SPEC 6.1 paginate rules: a table repeats its headerRows after a break (their height counts on the new page); a text block leaves at least 2 lines on each side of every split; blocks taller than a page split at the page height. Test the mechanic with hand-computed breaks, not by re-deriving the algorithm. No tunable's number in the test (rule 9): heights are the test's own small numbers.
**Acceptance tests:** tests/client/paging.test.ts, new cases: (1) "after a split table, the repeated header takes room from the next block on the continuation page": a table that splits once and then a paragraph whose break position differs by the header height; kills `used = headerHeight` -> `used = 0` (paging.ts:180). (2) "a paragraph spanning three pages leaves at least two lines on the last page": the second split must respect widow control; kills `const kept = Math.min(fit, n - from - MIN_LINES)` -> `const kept = fit` (paging.ts:147). (3) "a remainder that exactly fills a page is not split again": after one split, the remaining lines sum to exactly textHeightPx; kills `rest.height <= textHeightPx` -> `<` (paging.ts:141).
**Out of scope:** Changing client/lib/paging.ts, unless a new case shows a real defect (then fix it in this task and say so).
**Verification:** kukulu_verify; each of the three mutants above, applied by hand to a scratch copy or through the reviewer, fails at least one new case.
**Depends on:** none

### R1-04: Links test: control characters are refused

**Goal:** Cover safeHref's rejection of characters below 0x20, which no test exercises today.
**Files touched:** tests/client/links.test.ts
**Design constraints:** SPEC 6.4 "Links": only http:, https: and mailto: are accepted; anything else is dropped. The control-character guard keeps a URL with an embedded newline or tab from passing.
**Acceptance tests:** tests/client/links.test.ts: "a href with a control character is dropped": safeHref("https://exa\nmple.com/"), safeHref("https://example.com/\u0000x") and safeHref("mailto:a\tb@example.com") are null. Kills the deletion of `if (c.charCodeAt(0) < 0x20) return null;` (client/lib/links.ts:11).
**Out of scope:** Changing client/lib/links.ts.
**Verification:** kukulu_verify.
**Depends on:** none

### R1-05: Print: one paper-sized block per computed page, as SPEC 6.5 says

**Goal:** Replace the print layout's continuous flow (gaps removed, Chromium cutting at the page height) with one paper-sized block per computed page with break-after: page, so the browser never fragments a table and the printed pages match the editor's.
**Files touched:** client/platform/print.ts, client/ui/print.css, tests/editor/print.spec.ts
**Design constraints:** SPEC 6.5 "Print" and the digest's "Print recipe" (spike 5), verbatim: @page { size: <paper> <orientation>; margin: 0 }; each computed page becomes a block of exactly the paper size from pageBox (box-sizing: border-box, overflow: hidden, break-after: page), the last block break-after: auto; desk, ruler, comments, highlights and chrome hidden; the browser never paginates on its own. Build the print-only layout in enterPrintLayout: for page k (from the editor's page count), a block of pageBox height that shows the k-th page window of the laid-out sheet (for example a clone or a clipped, translated view of the sheet with the gaps accounted for), header, footer, page number and footnotes included as drawn. Restore everything on afterprint as today. Rules 11 (DOM calls only, no HTML strings), 21 (nothing added to the document), 22 (sizes only from pageBox and config, never from the window). The editor's own DOM and pagination stay untouched for the screen.
**Acceptance tests:** tests/editor/print.spec.ts: "each computed page prints as its own paper-sized block with break-after: page" (in the print layout, the number of page blocks equals data-page-count, each has the pageBox height, and all but the last have break-after: page); "a table crossing two page breaks prints no extra page" (load the tables fidelity fixture, produce page.pdf({ preferCSSPageSize: true }) through the print layout, and require the PDF page count to equal the editor's). The second test fails on the current layout: the PDF gains a page holding only the repeated header row.
**Out of scope:** Writing tests/editor/fidelity.spec.ts (P4-18 does that); changing paginate; Firefox behavior beyond the existing notice.
**Verification:** kukulu_verify with client/ files (runs npm run test:editor).
**Depends on:** none

### R1-06: Republish and smoke-check after the round-1 fixes

**Goal:** Leave the linked Space running the fixed build, still seeded and smoke-checked (SPEC 6.8).
**Files touched:** docs/publish-log.md, docs/PROGRESS.md
**Design constraints:** CLAUDE.md "Publish" and "Session" protocols and SPEC 6.8: npm run build:client, npm run check, npm run space:publish -- --message "R1-06", npm run space:status until live; at most 3 publishes. Never sf publish with --team, --slug, --name or --access; never sf access, share, env set, delete, login or open. Walks stay inside the Flight sandbox and return to the home account. Do not re-seed (the Space is seeded). No schema change.
**Acceptance tests:** npm run space:smoke 15/15; node tools/walk.mjs phase1, phase2, phase4, phase5 and phase6 green (the pages R1-02 touched, and print, which R1-05 changed); node tools/walk.mjs personas shows no contradictions.
**Out of scope:** Code changes beyond what a failed walk needs inside the 3-publish budget; the film.
**Verification:** kukulu_verify; the publish line in docs/publish-log.md and the walk and smoke results in the progress log.
**Depends on:** R1-01, R1-02, R1-05

## Review fixes (round 2)

### R2-01: Delivery: record the rendered film, upload it privately, and correct the Phase 10 manual checks

**Goal:** Redo P10-27's delivery against the film that now exists, so the progress log and docs/manual-checks.md say what was made and the file is uploaded as a private Storage object (SPEC 6.9 "Delivery").
**Files touched:** docs/manual-checks.md, docs/PROGRESS.md
**Design constraints:** SPEC 6.9 "Delivery" and PLAN P10-27, and the secrets and publish protocols in CLAUDE.md. First run `npm run video:verify` (it only reads the existing file) and `ls -l video/out/nebula-docs-walkthrough.mp4`, and read `video/assets/captures/manifest.json` (source) and the total in `.flight/narration-ledger.json` (presence and total only). Then record in the progress log under this task: the path `video/out/nebula-docs-walkthrough.mp4`, its duration (416.73 s at the last verify), its size in bytes or MB, capture source `live` (52 shots), the narration characters spent (5406 of 24000 at the last verify), and `Manual check: NOT VERIFIED (human)`: watch it. Next upload the file as a private Storage object with `node tools/sf.mjs storage put video/out/nebula-docs-walkthrough.mp4 --content-type video/mp4 --json`. Never use `--public`, never `sf share` or `sf access`. Record the object id. Write `Upload: NOT DONE (human) <one-line reason>` only if the command fails or the host refuses it, and do not work around a refusal. In docs/manual-checks.md, replace the "## Phase 10" section's "The film was not rendered" text and its operator steps for capture and narration. Say instead that the film was rendered from a live capture and verified, and that the operator's commit 63a1594 retook the draft shots (the doubled heading) and re-narrated c9-facts. Keep these items, each marked NOT VERIFIED (human): watch and listen end to end; check the claims against the build; check that the c9-facts voice says the counts the screen shows; decide whether to drop the spike tables and whether to open the Space. Note that video/REVIEW.md still lists the P0 and P1 items that 63a1594 fixed.
**Acceptance tests:** No code changes. The acceptance check would have caught the finding: `grep -c "The film was not rendered" docs/manual-checks.md` prints 0. The new progress-log entry names the mp4 path, a duration between 360 and 480 s, a size, `live`, the narration spend, and either a Storage object id or `Upload: NOT DONE (human)` with a reason. `npm run video:verify` exits 0 before the record is written.
**Out of scope:** Anything under video/: no edit to video/REVIEW.md, scripts, compositions or config, because any change there re-runs the four-hour render. Also out: re-rendering; re-narrating; re-capturing; publishing the app; `--public`, `sf share`, `sf access`; committing media.
**Verification:** kukulu_verify with no files (constraints, typecheck, lint, vitest, sf check); `git push` succeeds.
**Depends on:** none
