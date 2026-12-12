# Nebula Docs — Specification

Version: 0.1 Status: draft

The Kūkulu planner reads this file in full and derives the build plan from it. `docs/TDD.md` explains the design; `docs/mock/` holds the screens and tokens; `docs/platform/` holds what earlier flights learned about Spacefast. Where any of them disagrees with this file, this file wins. Deliberate differences from the TDD are listed in the appendix. Numbers marked `⚠️ ASSUMPTION` are guesses with a config key.

## 1. Overview

Nebula Docs is a word processor that runs as one SpacePress app on one Spacefast Space, where the Space is the organization. A member signs in with Spacefast, keeps documents in a library, and writes in a paged editor: fixed-size pages on screen with real margins, headers, footers and page numbers, so that what is on screen is what prints. Documents are shared with named people at a role; signed-in reviewers leave comments anchored to text; Word files come in and go out; the PDF comes from the browser's print dialog over the editor's own pages.

Done means all of the following:

- The six screens in `docs/mock/` work against real data on the Space this checkout is linked to, with every permission enforced on the server and every rule in section 6.1 covered by unit tests.
- The editor passes the page-fidelity test in section 6.5 on the fixture documents.
- The flight itself publishes the build to the linked Space, seeds the demo organization, and smoke-checks it.
- A narrated product walkthrough of the live app, six to eight minutes long, exists at `video/out/nebula-docs-walkthrough.mp4`.

## 2. Goals and non-goals

- Goal: sign-in with Spacefast, first-run setup, open joining (a signed-in visitor confirms a display name and is an active member at once; no join code, no approval), deactivation.
- Goal: a library with nested folders, recent, shared with me, starred, and trash with restore; a title filter.
- Goal: a paged rich-text editor: paragraph styles (Title, Heading 1 to 4, Body, Quote, Code), bold, italic, underline, strikethrough, subscript, superscript, links, bulleted, numbered and check lists with nesting, tables, images, footnotes, hard page breaks, alignment, horizontal rules, undo and redo.
- Goal: pages as the editing surface: paper size and orientation, four margins, a running header and footer with page numbers, a first-page rule, a ruler, zoom (percent, fit width, two pages) that never reflows text.
- Goal: outline with page numbers, word and page count, find and replace.
- Goal: autosave with optimistic concurrency, an advisory editing lock, and a local draft buffer that survives a closed tab.
- Goal: version history: automatic snapshots, named versions, read-only preview, restore, make a copy.
- Goal: sharing: owner, editor, commenter and viewer per document; grants on folders inherited by their documents; an organization-wide access level that never applies to guests; ownership transfer.
- Goal: threaded comments anchored to text by signed-in people, with reply, edit, delete, resolve and reopen, and anchors that follow edits.
- Goal: `.docx` import and export in the browser; print and PDF from the editor's own pages.
- Goal: in-app notifications; an admin page with people, policy, counts and document recovery; an audit log.
- Goal: "Load demo data" and "View as" for demo personas (section 6.7).
- Goal: the flight publishes to the linked Space at the end of every phase and leaves it seeded and smoke-checked (section 6.8).
- Goal: a narrated walkthrough built with HyperFrames and voiced by ElevenLabs, recorded from the live Space (section 6.9).
- Non-goal: tracked changes or suggested edits.
- Non-goal: live co-editing. One person edits a document at a time; comments are concurrent.
- Non-goal: anonymous or link-based access. Every reader and commenter is an approved, signed-in member or guest.
- Non-goal: email, Slack, or any outbound integration; a public HTTP API; webhooks.
- Non-goal: full-text search. The filter matches titles in the browser.
- Non-goal: Markdown import and export, EPUB, typesetting templates, LaTeX math. They are designed for (TDD section 1) and not built in this flight.
- Non-goal: free-form page layout, columns, section-specific headers, text boxes, drawings, equations, mail merge, macros, a citation manager, spell-check beyond the browser's own.
- Non-goal: editing on a phone. Below 900 px the app reads and comments; pages pan and zoom.
- Non-goal: more than one organization per Space; billing; SSO configuration.
- Non-goal: any Tiptap paid package (`@tiptap-pro/*`), any hosted editor service, any CDN.
- Non-goal for the film: a presenter or avatar, generated imagery, a second voice, burned-in captions, any aspect ratio other than 16:9, committing rendered media.

## 3. Engineering principles

Each rule is checkable with a grep or a test. "Under `sp/`" excludes `sp/_generated/` and `sp/dist/`. Rules 1 to 16 are Sextant's, unchanged in intent.

1. **Pure core.** `sp/lib/` is a flat directory. Every import specifier in it starts with `./`.
2. **No clock or randomness in the core.** In `sp/lib/` and `client/lib/`: no `Date`, no `Math.random`, no `performance.now`. Time arrives as `nowMs: number`.
3. **One clock.** Under `sp/`, the identifier `Date` appears only in `sp/platform/clock.ts`. Under `client/`, only in `client/platform/clock.ts`.
4. **One door to the database.** Under `sp/`, `db.system` and `.system.` appear only in files under `sp/data/`.
5. **One door to identity.** Under `sp/`, `.user` and a destructured `user` appear only in `sp/platform/actor.ts`.
6. **Deny-all tables.** In `sp/schema.ts`, every `table(` call's options are exactly `{ access: DENY }`. The count of `table(` equals the count of `{ access: DENY }`.
7. **Policy in one place.** Comparisons against role, status and access literals (`"admin"`, `"member"`, `"guest"`, `"pending"`, `"active"`, `"deactivated"`, `"owner"`, `"editor"`, `"commenter"`, `"viewer"`, `"none"`) appear only in `sp/lib/policy.ts`. Everything else calls `can(...)` or a helper exported from that file. The client never decides access; it receives the actor's capabilities for the open document as booleans.
8. **Public surface is two files.** The string `"anyone"` appears under `sp/` only in `sp/app/page.tsx` and under `sp/app/api/cron/`.
9. **Tunables are config.** Every value in section 5 is read from `config` in `sp/lib/config.ts`. No tunable's number is written anywhere else under `sp/`, `client/` or `tests/`.
10. **Compiler-safe server code.** Under `sp/`: no `Promise.all` family; no async callback passed to `map`, `forEach`, `filter` or `reduce`; no spread call arguments; no untyped empty array literal. The hosted build is the judge.
11. **Text stays text.** Nothing under `sp/` or `client/` uses `dangerouslySetInnerHTML`, `innerHTML`, `outerHTML`, `insertAdjacentHTML` or `document.write`. Client UI is built with `createElement` and `textContent`. Imported HTML reaches the document only through the editor's schema parser.
12. **Mutations are throttled.** Every `mutation(` call has its options on the same line, and that line contains `rateLimit: config.rate.`.
13. **Every core function is tested.** Each `sp/lib/<name>.ts` and `client/lib/<name>.ts` that exports a function has a test file of the same name under `tests/lib/` or `tests/client/`, and every exported function is called in it. A test must fail if the function's rule is removed.
14. **Deterministic order.** Any list the core returns has a stated total order. No function in `sp/lib/` iterates `Object.keys` of a caller-supplied object.
15. **Audit trail.** Every exported function in `sp/data/` whose name starts with `admin`, `manage`, `share` or `transfer` writes one `audit` row in the same call.
16. **Compiler memory.** `node tools/compiler-mem.mjs` reports 3300 MB or less before every commit that changes server code. `can` is one function of plain `if` statements; it never returns an `&&`, `||` or `?:` that mixes a user-function call with a property read (see `docs/platform/sextant-digest.md`, "Compiler memory budget").
17. **The client is fenced.** All browser code lives under `client/`. Nothing under `sp/` imports from `client/` except the generated bundle's mount point named by spike S1. `client/` imports from `sp/` only `sp/lib/types.ts`, `sp/lib/config.ts` and `sp/lib/pagesetup.ts`.
18. **Browser storage in one file.** `indexedDB` appears only in `client/platform/draftBuffer.ts`. `localStorage`, `sessionStorage` and `document.cookie` appear nowhere.
19. **Same origin only.** No absolute `http://` or `https://` URL appears in `client/` or `sp/app/` outside comments, the sign-in path, and link validation. Fonts, the converter binary and every script ship as files of the Space.
20. **Stored bodies are ASCII.** The client serializes the document with every non-ASCII character written as a `\uXXXX` escape. The server rejects a body containing a character above 0x7E. Length therefore means bytes on every runtime.
21. **Pagination adds nothing to the document.** The schema has no page node. `pageBreak` (a hard break the author inserts) is the only pagination-related node. Page gaps, margins, headers, footers and page numbers are decorations.
22. **Zoom is a transform.** Under `client/`, the CSS property `zoom` is never set, and no page, margin or font size is computed from the window size. Page geometry comes only from `pageBox(...)`.
23. **No paid editor code.** The string `@tiptap-pro` appears nowhere in the repository.
24. **Compatible licenses.** `node tools/licenses.mjs` exits 0: every production dependency's license is one of MIT, ISC, BSD-2-Clause, BSD-3-Clause, Apache-2.0, MPL-2.0, OFL-1.1 (fonts), GPL-2.0-or-later, GPL-3.0-or-later.
25. **The video is outside the app.** Nothing under `sp/`, `client/` or `tests/` imports from `video/`. Nothing under `video/` imports from them except `sp/lib/config.ts` and files under `docs/fixtures/`.
26. **No secrets in the repository.** Nothing under `.flight/` is tracked. Tools read `process.env.ELEVENLABS_API_KEY` and `process.env.CRON_KEY` and never print, log or write them. Violation patterns in tracked files: `(sfa|sfm)_[A-Za-z0-9]{16,}` and `xi-api-key["']?\s*[:=]\s*["'][A-Za-z0-9_]{16,}`.
27. **The film is deterministic.** Under `video/` excluding `video/tools/`: no `Date`, no `Math.random`, no `fetch(`, no `setTimeout`, no `setInterval`, no `repeat: -1`.
28. **Commits carry no attribution trailers.** No commit message contains `Co-authored-by`, `Generated with`, or a session link.

Rules that need a file to exist become checkable at the task that creates it; say so with `from` in `docs/kukulu.json`.

## 4. Architecture

| Directory | Responsibility | May import |
|---|---|---|
| `sp/lib/` | Types, config, and every server rule: policy, folders, versions, locks, chunks, validation, page setup, trash, notifications, library ordering, errors | `./` only |
| `sp/platform/` | `clock.ts`, `actor.ts` | `sp/lib/`, `sp/data/accounts.ts`, `spacepress*` |
| `sp/schema.ts` | All tables | `spacepress` |
| `sp/data/` | Repository functions, one file per aggregate: `org`, `accounts`, `members`, `folders`, `documents`, `bodies`, `snapshots`, `grants`, `threads`, `images`, `stars`, `notifications`, `audit`, `demo` | `sp/lib/`, `sp/schema.ts`, `spacepress*` |
| `sp/actions/` | `mutation()` and `query()` exports, one file per aggregate, and `guard.ts` | `sp/lib/`, `sp/platform/`, `sp/data/`, `spacepress*` |
| `sp/app/` | Pages, `layout.tsx`, `app.css`, the cron route, the image route, and any JSON routes spike S1 calls for | all of the above, `sp/ui/` |
| `sp/ui/` | Server-rendered TSX fragments: rail, top bar, document row, role text, notice | `sp/lib/` |
| `client/lib/` | Pure browser-side rules: anchors, paging arithmetic, word count, ASCII serialization, outline, find | `./` only, plus the three `sp/lib/` files of rule 17 |
| `client/platform/` | `clock.ts`, `draftBuffer.ts`, `server.ts` (the only file that talks to the server), `print.ts` | `client/lib/` |
| `client/editor/` | The document schema, Tiptap extensions, block ids, the pagination plugin, comment decorations | `client/lib/`, `client/platform/`, `@tiptap/*`, `prosemirror-*` |
| `client/ui/` | Toolbar, ruler, outline, comments margin, status bar, page setup panel, dialogs, built with DOM calls | `client/lib/`, `client/editor/`, `client/platform/` |
| `client/convert/` | The converter worker and its wrapper | `client/lib/` |
| `client/main.ts` | Mounts the editor on the element the page renders | all of `client/` |
| `tests/lib/`, `tests/client/` | Vitest | `sp/lib/`, `client/lib/` |
| `tests/editor/` | Playwright tests against the local harness | the built bundle |
| `tools/` | Publish, session, walks, smoke, seed, compiler memory, client build, harness, licenses, fixtures | Node, Playwright, esbuild |
| `video/` | The film | `sp/lib/config.ts`, `docs/fixtures/` |

**The client is one framework-free bundle.** `tools/build-client.mjs` bundles `client/main.ts` with esbuild into `nebula-editor.js` and `nebula-editor.css`, plus the worker and its binary as separate files. It uses `@tiptap/core` directly, with no React. How the bundle is served and how it reaches the server are decided by spike S1 (section 9); nothing else in `client/` depends on that decision, because only `client/platform/server.ts` talks to the server.

**The harness.** `tools/harness/` serves the same bundle on a static page with an in-memory implementation of `client/platform/server.ts`. Editor work is developed and tested there with no publish.

Boundaries the reviewer enforces: `sp/lib/` never imports upward; `sp/data/` never imports `sp/actions/`, `sp/app/` or `sp/platform/` (except `actor.ts` importing `accounts`); `sp/actions/` never imports `sp/app/`; `client/lib/` imports nothing with side effects.

Request flow, server: page or action or route, then `requireActor(ctx)`, then one `sp/data/` function, which calls `can(...)` before touching `db.system` and returns plain objects. No member id, role or capability is ever accepted from the browser.

Parallel streams after Phase 1: `core` (`sp/lib/`, `tests/lib/`), `data` (`sp/data/`), `pages` (`sp/app/`, `sp/ui/`, `sp/actions/`), `client` (`client/`, `tests/client/`, `tests/editor/`). Shared wiring that stays serial: `sp/schema.ts`, `sp/lib/types.ts`, `sp/lib/config.ts`, `sp/app/layout.tsx`, `client/platform/server.ts`, `client/editor/schema.ts`, `package.json`, `spacefast.config.ts`. Phases 9 and 10 are serial. Every task that publishes is serial.

## 5. Data and configuration

Tables and columns are listed in `docs/TDD.md` section 8 ("Data model") and are normative, with these changes:

- A new table `accounts`: `userId` (unique), `memberId`, `actingAsMemberId?`. `members.userId` is dropped. A demo member has no account.
- `members`, `folders` and `documents` each gain `isDemo` (boolean, default false).
- `documents` gains `headerText`, `footerKind` (select: `number_center`, `x_of_y_right`, `none`) and `firstPageDifferent` (boolean) in place of the `pageSetup` JSON's header and footer fields; `pageSetup` keeps paper, orientation and margins as separate typed columns: `paper` (select: `letter`, `a4`), `orientation` (select: `portrait`, `landscape`), `marginTopMil`, `marginBottomMil`, `marginLeftMil`, `marginRightMil` (thousandths of an inch).
- `bodyChunks.body` holds at most `body.chunkChars` ASCII characters.
- If spike S3 chooses rows for images, a table `imageChunks`: `imageId`, `seq`, `body` (base64 text).

Conventions: times are epoch seconds in integer columns ending `At`; text in a unique key has `.max(191)` or less; schema changes after the first publish are additive only.

Config keys in `sp/lib/config.ts`:

| Key | Default | Note |
|---|---|---|
| `body.maxBytes` | 2000000 | ⚠️ ASSUMPTION, tuned after S2 |
| `body.chunkChars` | 48000 | under a 64 KB text column |
| `body.schemaVersion` | 1 | |
| `save.idleMs`, `save.minIntervalMs` | 2000, 5000 | at most 12 saves a minute |
| `save.retryMs` | 2000, 5000, 15000 | then the "Not saved" banner |
| `lock.heartbeatMs`, `lock.ttlMs` | 30000, 120000 | ⚠️ ASSUMPTION |
| `snapshot.minIntervalMs`, `snapshot.keepAuto` | 600000, 200 | ⚠️ ASSUMPTION |
| `trash.keepDays` | 30 | |
| `image.maxBytes`, `image.types` | 5000000 (1000000 if rows), `image/png`, `image/jpeg`, `image/webp`, `image/gif` | ⚠️ ASSUMPTION, tuned after S3 |
| `limits.titleMax` | 191 | documents, folders |
| `limits.commentMax`, `limits.quoteMax` | 4000, 500 | ⚠️ ASSUMPTION |
| `limits.headerMax` | 120 | |
| `limits.openThreadsMax` | 200 | per document; a warning, never a block |
| `limits.pageSize` | 50 | lists of documents, notifications, people, versions |
| `folder.maxDepth` | 8 | |
| `page.dpi` | 96 | CSS pixels per inch |
| `page.marginMinMil`, `page.textMinMil` | 250, 2000 | smallest margin; smallest text width and height |
| `page.gapPx` | 16 | between pages on the desk |
| `paging.debounceMs`, `paging.budgetMs` | 60, 150 | ⚠️ ASSUMPTION. Repaginate after a keystroke within the budget on a 50-page document |
| `zoom.steps` | 50, 75, 90, 100, 125, 150, 200 | plus fit width and two pages |
| `fonts.document` | `Source Serif 4`, `Geist`, `Geist Mono` | the only document fonts in this version |
| `rate.write`, `rate.save` | `"30/min"`, `"30/min"` | every mutation uses one of the two |
| `notify.email.enabled` | `false` | no email path is built |

Organization defaults (stored on `org`): `defaultGeneralAccess` `none`.

Document defaults: Letter, portrait, 1000 mil margins, no header text, footer `number_center`, `firstPageDifferent` true, body font Source Serif 4 at 11 pt on a 1.5 line.

Space variables: `CRON_KEY` (secret), and `CRON_SECRET` if the operator has added one for scheduled runs.

Provisioned by the operator before the flight. Tasks rely on these and never create, replace or print them:

| Thing | Where | Note |
|---|---|---|
| Starter commit | repository root | `package.json` with the commands of section 7, `tsconfig.json`, ESLint config, `spacefast.config.ts`, `spacepress.config.ts`, and from Sextant unchanged: `tools/sf.mjs`, `tools/session.mjs`, `tools/compiler-mem.mjs`, `tools/lib/browser.mjs`, `tools/walk.mjs` |
| Platform notes | `docs/platform/sextant-digest.md`, `docs/platform/sextant-compiler-memory.md` | copies of Sextant's `docs/spikes/README.md` and `compiler-memory.md`. Authoritative on platform mechanics until this flight's own digest replaces a point |
| Marginalia's notes, if any | `docs/platform/marginalia-*.md` | whatever that flight recorded about client code on Spacefast. S1 reads them first |
| Linked Space | `.spacefast/space.json` (git-ignored) | a new private Space on the operator's own team, never used for another app. A task that finds it missing halts the run with `kukulu_run_halt` |
| `CRON_KEY` | Space variable (secret), and the same value in `.flight/env` | set by the operator; tasks never run `sf env set` |
| Signed-in browser session | `npm run space:session` writes `.flight/state.json` | the operator's own account, the only identity the flight has |
| `ELEVENLABS_API_KEY` | environment | enough characters left for `narration.maxSpendChars` |
| HyperFrames | `npx hyperframes` 0.10.x with its render browser | as for Sextant |
| Playwright | dev dependency, Chromium cached | used by the harness tests, the walks, and the capture |
| Sextant's film tools, optional | `docs/platform/sextant-video/` | a copy of that repository's `video/tools/` and `video/lib/`, as a starting point for Phase 10 |

Film settings live in `video/film.config.json`:

| Key | Default | Note |
|---|---|---|
| `voice.id` | `Xb7hH8MSUJpSbSDYk0k2` | ElevenLabs "Alice", as in Sextant's film. ⚠️ ASSUMPTION: the operator changes it here before the flight if another voice is wanted; tasks never substitute one |
| `voice.model`, `voice.outputFormat` | `eleven_multilingual_v2`, `mp3_44100_128` | |
| `narration.maxScriptChars` | 7500 | whole script |
| `narration.maxSpendChars` | 24000 | ⚠️ ASSUMPTION. Retakes included; tracked in `.flight/narration-ledger.json` |
| `length.minSeconds`, `length.maxSeconds` | 360, 480 | six to eight minutes |
| `fps` | 60 | |
| `capture.viewport` | 1600 x 1000 at device scale factor 2 | |
| `loudness.targetLufs`, `loudness.toleranceLu` | -16, 1 | |
| `motion.maxFreezeSeconds` | 2.5 | |

## 6. Interfaces

### 6.1 Core, exact contracts

**`sp/lib/types.ts`**
- `OrgRole = "admin" | "member" | "guest"`; `MemberStatus = "pending" | "active" | "deactivated"`; `DocRole = "owner" | "editor" | "commenter" | "viewer"`; `GrantRole = "viewer" | "commenter" | "editor"`; `Access = "none" | "viewer" | "commenter" | "editor"`.
- `Actor = { memberId: number; orgRole: OrgRole; status: MemberStatus }`.
- `DocFacts = { ownerId: number; generalAccess: Access; docGrant: GrantRole | null; folderGrants: GrantRole[]; trashed: boolean }`. `folderGrants` are the actor's own grants on the document's ancestor folders, nearest first.
- `Caps = { read: boolean; edit: boolean; comment: boolean; history: boolean; share: boolean; exportDoc: boolean; trash: boolean; breakLock: boolean }`, the booleans sent to the client.

**`sp/lib/policy.ts`**
- `effectiveRole(actor: Actor, facts: DocFacts): DocRole | null`. Null unless the actor is `active`. `owner` when `actor.memberId === facts.ownerId`. Otherwise the highest of `docGrant`, every entry of `folderGrants`, and `generalAccess`, where `generalAccess` counts only for `orgRole` `member` or `admin` and never for `guest`. Rank: viewer, commenter, editor, owner.
- `can(actor: Actor, action: Action, subject: Subject): boolean`. The capability table in `docs/TDD.md` section 8 ("Authorization") is the truth table; implement it row for row and test every cell for every organization role.
- `Action` values: `org.manage`, `member.read_list`, `doc.create`, `doc.read`, `doc.edit`, `doc.comment`, `thread.resolve`, `comment.edit_own`, `comment.delete_any`, `doc.history`, `doc.restore_version`, `doc.share`, `doc.export`, `doc.trash`, `doc.restore_trash`, `doc.delete`, `doc.transfer`, `doc.list_meta`, `lock.break`, `folder.create`, `folder.manage`, `folder.share`, `folder.read`, `image.read`, `demo.act_as`.
- Extra rules not in the table: a trashed document allows only `doc.restore_trash`, `doc.delete`, `doc.transfer` and `doc.list_meta`. `doc.create` and `folder.create` are allowed to active members and admins, never to guests. `thread.resolve` is allowed to owner and editor, and to the thread's author when they can `doc.comment`. `lock.break` is allowed to the owner. `folder.read` is allowed to the folder's owner and to anyone holding a grant on it or on an ancestor. `folder.share` and `folder.manage` are the folder owner's. `doc.restore_trash` is allowed to the owner and to an organization admin. `doc.list_meta` and `doc.transfer` are allowed to an organization admin without any role on the document. `demo.act_as` is allowed to an organization admin when the target member is a demo member.
- `capsFor(actor, facts): Caps`.

**`sp/lib/folders.ts`**
- `ancestors(folders: { id: number; parentId: number | null }[], id: number): number[]`. Nearest first; stops at a missing parent.
- `wouldCreateLoop(folders, childId, parentId): boolean`; `depthOf(folders, id): number` (a root folder is 1).
- `validateMove(folders, childId, parentId | null, maxDepth): string[]`. Codes: `loop`, `too_deep`, `missing_parent`.

**`sp/lib/versions.ts`**
- `snapshotReason(nowMs, lastSnapshotAt, lastEditedBy, savingMemberId, minIntervalMs): "none" | "interval" | "author_change"`. `author_change` when the saver differs from `lastEditedBy` and a previous editor exists; else `interval` when `nowMs - lastSnapshotAt * 1000 >= minIntervalMs`; else `none`.
- `pruneAuto(snaps: { id: number; kind: string; createdAt: number }[], keep: number): number[]`. Ids of `auto` snapshots beyond the newest `keep`, oldest first. Never returns another kind.

**`sp/lib/locks.ts`**
- `lockState(nowMs, lockMemberId: number | null, lockAt: number, actorId: number, ttlMs): "free" | "mine" | "held" | "expired"`.
- `mayAcquire(state, canBreak: boolean): boolean`. True for `free`, `mine` and `expired`; true for `held` only when `canBreak`.

**`sp/lib/chunks.ts`**
- `splitBody(body: string, chunkChars: number): string[]`. Consecutive slices; the last may be shorter; an empty body gives one empty chunk.
- `joinBody(chunks: { seq: number; body: string }[]): string`. Sorted by `seq`; throws `Invalid` on a gap.

**`sp/lib/validate.ts`**, each returning `string[]` of error codes, empty meaning valid; text is trimmed before length checks.
- `validateBody(body: string, maxBytes, schemaVersion)`. Codes: `too_large`, `not_ascii`, `bad_envelope`. The envelope check is textual: the body starts with `{"schemaVersion":<n>,"type":"doc",` and ends with `}`. The server never interprets node content.
- `validateTitle`, `validateFolderName`, `validateDisplayName`, `validateComment`, `validateHeaderText`.
- `validateAnchor(a: { blockId: string; start: number; end: number; quote: string }, quoteMax)`. Codes: `bad_block`, `bad_range`, `quote_too_long`. `blockId` matches `^[a-z0-9]{8,32}$`.
- `validateRev(baseRev: number)`.

**`sp/lib/pagesetup.ts`**
- `PageSetup = { paper: "letter" | "a4"; orientation: "portrait" | "landscape"; marginTopMil: number; marginBottomMil: number; marginLeftMil: number; marginRightMil: number }`.
- `pageBox(setup, dpi): { widthPx: number; heightPx: number; top: number; right: number; bottom: number; left: number; textWidthPx: number; textHeightPx: number }`. Letter is 8500 by 11000 mil, A4 is 8268 by 11693 mil; pixels are `Math.round(mil * dpi / 1000)`. Letter portrait at 96 is 816 by 1056 with 96 px margins and a 624 by 864 text box.
- `validatePageSetup(setup, marginMinMil, textMinMil): string[]`. Codes: `margin_too_small`, `text_too_narrow`, `text_too_short`.

**`sp/lib/trash.ts`**: `purgeDue(nowMs, trashedAt, keepDays): boolean`; `daysLeft(nowMs, trashedAt, keepDays): number`.

**`sp/lib/notify.ts`**: `dedupeKey(kind, documentId, threadId, actorId): string`; `recipients(kind, facts): number[]` in ascending member id, never including the actor.

**`sp/lib/library.ts`**: `orderDocs(rows, by: "edited" | "title")`. `edited`: `updatedAt` descending then id descending. `title`: lower-cased title compared with `<`, then id.

**`sp/lib/errors.ts`**: `Forbidden`, `NotFound`, `Invalid`, `Conflict`, as in Sextant.

**`client/lib/anchors.ts`**
- `resolveAnchor(anchor, block: { id: string; text: string } | null): { state: "exact" | "moved" | "block" | "detached"; start: number; end: number }`. `detached` when `block` is null. `exact` when `block.text.slice(start, end) === quote`. Else `moved` with the offsets of the first occurrence of `quote` in `block.text`. Else `block` with offsets 0 and 0.
- `refreshAnchors(threads, blocks): { threadId: number; start: number; end: number }[]`. Only threads whose state is `moved`, in ascending thread id.

**`client/lib/paging.ts`**
- `Measured = { blockId: string; kind: "text" | "table" | "image" | "break"; lineHeights: number[]; keepWithNext: boolean; rowHeights: number[]; headerRows: number }`.
- `paginate(blocks: Measured[], textHeightPx: number, footnoteHeights: Record<string, number>): PageBreak[]`, `PageBreak = { beforeBlockId: string; beforeLine: number; beforeRow: number }`. Rules: a `break` block starts a new page. A text block may split between lines, leaving at least 2 lines on each side (widow and orphan control); if it cannot, it moves whole. A heading (`keepWithNext`) never ends a page. A table splits only between rows and repeats its `headerRows` rows after the break. An image never splits. A footnote's height is reserved at the foot of the page that holds its reference; if the reference line and the footnote cannot share the page, the line moves to the next page. Blocks taller than a page are split at the page height.
- `pageOf(breaks, blockId, line): number`.

**`client/lib/words.ts`**: `countWords(text: string): number` (runs of non-whitespace).

**`client/lib/ascii.ts`**: `toAsciiJson(value: unknown): string` (JSON with every character above 0x7E written as `\uXXXX`, surrogate pairs as two escapes); `fromAsciiJson(text: string): unknown`.

**`client/lib/outline.ts`**: `buildOutline(headings: { blockId: string; level: number; text: string; page: number }[])`, returning rows in document order with an indent of `level - minLevel`.

**`client/lib/find.ts`**: `findAll(blocks: { id: string; text: string }[], needle: string, matchCase: boolean): { blockId: string; start: number; end: number }[]` in document order, non-overlapping.

### 6.2 Data layer (`sp/data/`)

Every function takes `actor: Actor` first (except `accounts.findByUserId`, `members.createJoined`, `org.setup`, and the cron-only `maintenance.tick`), takes `nowMs: number` last when time is needed, throws `Forbidden` when `can(...)` is false and `NotFound` when the subject does not exist or is not readable, and returns plain objects. A reader without access gets `NotFound`, never `Forbidden`, on every read.

- **Loading facts.** `documents.factsFor(actor, id)` reads the document row, the actor's grant on it, and the actor's grants on its ancestor folders (via `ancestors`), and returns `DocFacts`. Every document function calls it once and passes the result to `can`.
- **Saving.** `bodies.save(actor, id, body, baseRev, wordCount, anchors, nowMs): { rev: number }`. In order: `can(doc.edit)`; `validateBody`; `lockState` must be `mine` (a save without the lock is `Conflict` with code `no_lock`); `baseRev === documents.rev` or `Conflict` with code `stale`, carrying the head `rev` and the last editor's display name; write the chunks under a new `bodyKey`; if `snapshotReason` is not `none`, insert a snapshot row pointing at the old `bodyKey`, else delete the old chunks; update the `documents` row last (`bodyKey`, `rev + 1`, `sizeBytes`, `wordCount`, `lastEditedBy`, `updatedAt`, `lastSnapshotAt` when a snapshot was taken, `lockAt`); apply `anchors` (refreshed offsets) to the named threads of this document only.
- **Locks.** `documents.acquireLock`, `heartbeat`, `releaseLock`, `breakLock`. Acquiring never blocks reading.
- **Reading.** `bodies.readHead(actor, id): { body, rev, caps, setup, lock: { state, holderName }, threads }`; `snapshots.read(actor, id, rev)`.
- **History.** `snapshots.list`, `name`, `restore` (takes a `pre_restore` snapshot of the head first, then writes the snapshot's body as a new `rev`), `copyToNew`.
- **Sharing.** `grants.shareSet(actor, targetKind, targetId, memberId, role)`, `shareRemove`, `shareGeneralAccess`, `transferOwnership`. The target member must be `active`. Each writes an audit row and a notification.
- **Threads.** `threads.create(actor, documentId, anchor, body, nowMs)`, `reply`, `editComment` (author only), `deleteComment` (author, or owner), `resolve`, `reopen`, `list`. Creating a thread never changes `documents.rev`. A deleted comment keeps its row with `deletedAt` set and renders as "Comment deleted"; a thread whose only comment is deleted is removed.
- **Library.** `documents.create`, `rename`, `move`, `trash`, `restoreFromTrash`, `deleteForever`, `star`, `unstar`; `documents.listHome`, `listFolder`, `listShared` (readable documents the actor does not own), `listStarred`, `listTrash` (own only); `folders.create`, `rename`, `move`, `trash`.
- **Images.** `images.put(actor, documentId, mime, bytes)`, `images.get(actor, imageId)`; access follows the document (`doc.edit` to put, `doc.read` to get).
- **Admin.** `adminApprove(actor, memberId, orgRole)`, `adminSetRole`, `adminDeactivate`, `adminReactivate`, `adminSetDefaultAccess`, `adminListDocuments` (titles, owners, sizes, trash state; never a body), `adminCounts`. An organization always keeps at least one active admin.
- **Maintenance.** `maintenance.tick(nowMs)`: purge trash past `trash.keepDays`, prune automatic snapshots with `pruneAuto`, clear locks past `lock.ttlMs`. Every one of these states is also treated correctly on read if the tick never runs.

### 6.3 Routes

Pages cannot read a query string, and links always carry the trailing slash (`docs/platform/sextant-digest.md`).

| Path | Access | Purpose |
|---|---|---|
| `/` | anyone | signed out: landing (title bar, an introduction set as a page, a screenshot) with "Sign in with Spacefast" linking to `/__spacefast/sign-in?return=/`. Signed in without a member: `/setup/` when no `org` row exists, else `/join/`. Pending: waiting page. Active: redirect to `/home/` |
| `/setup/`, `/join/` | authenticated | first run (organization name and display name); joining (display name only, active at once) |
| `/home/`, `/home/page/[n]/` | active | recently opened thumbnails, then all readable documents the actor owns or has opened |
| `/folder/[id]/` | `folder.read` | subfolders and documents |
| `/shared/`, `/starred/`, `/trash/` | active | filtered lists |
| `/d/new/` | `doc.create` | creates an untitled document in no folder and redirects to it; `/d/new/[folderId]/` creates it in a folder |
| `/d/[id]/` | `doc.read` | the editor; read-only when the actor cannot edit or another person holds the lock |
| `/d/[id]/setup/` | `doc.read` | the editor with the page setup and export panel open |
| `/d/[id]/share/` | `doc.share` | grants, access level, ownership |
| `/d/[id]/history/`, `/d/[id]/history/[rev]/` | `doc.history` | version list; read-only preview with Restore, Make a copy, Name |
| `/notifications/`, `/notifications/[id]/` | active | list; opening one marks it read and redirects to its document |
| `/admin/`, `/admin/people/page/[n]/` | `org.manage` | counts, people, organization settings, document recovery, demo data |
| `/api/img/[id]/` | `image.read` | image bytes |
| `/api/cron/daily/scheduled` | anyone | `GET`; 404 unless the bearer header equals `CRON_KEY` or `CRON_SECRET`; runs `maintenance.tick`; responds 204 |
| JSON routes under `/api/doc/` | per action | only if spike S1 selects them |

Unknown ids and forbidden reads both render the 404 page. The route the mock calls `/d/[id]/print/` is `/d/[id]/setup/`.

### 6.4 The editor

- **Schema** (`client/editor/schema.ts`, `schemaVersion` 1). Nodes: `doc`, `title`, `heading` (levels 1 to 4), `paragraph`, `blockquote`, `codeBlock`, `bulletList`, `orderedList`, `taskList`, `listItem`, `taskItem`, `table`, `tableRow`, `tableHeader`, `tableCell`, `image` (`imageId`, `alt`, `widthPx`), `footnoteRef` (inline, `noteId`), `footnotes` and `footnote` (one container at the end of the document), `horizontalRule`, `pageBreak`, `hardBreak`, `text`. Marks: `bold`, `italic`, `underline`, `strike`, `subscript`, `superscript`, `code`, `link` (`href`). Block attributes: `id` on every block node, `align` (`left`, `center`, `right`, `justify`) on text blocks. There is no raw HTML node and no page node.
- **Block ids.** A plugin gives every block node an id matching `validateAnchor`'s pattern, unique in the document, stable across edits, and regenerated for the second half of a split and for pasted or duplicated blocks. Ids come from a counter seeded by the client clock in `client/platform/`, never from `Math.random` in `client/lib/`.
- **Links** accept only `http:`, `https:` and `mailto:`; anything else is dropped on input and on import.
- **Input rules.** Markdown-style autoformat for headings, lists, quote, code, bold and italic is on.
- **Saving.** After `save.idleMs` of quiet and never more often than `save.minIntervalMs`, the client sends `toAsciiJson(doc)`, `baseRev`, the word count, and `refreshAnchors(...)`. The save state in the title bar reads exactly one of: "Saved · version N", "Saving", "Not saved". On `stale`, the editor goes read-only and shows "A newer version was saved by <name>" with Reload and Save as a copy. On `no_lock`, it re-acquires once and retries. After the three retries of `save.retryMs` it shows a persistent "Not saved" notice with Download a copy (the document as an `.html` file built in the browser).
- **Draft buffer.** Every change writes the unsaved body to IndexedDB keyed by document id with its `baseRev`. A successful save clears it. Opening a document with a buffered draft newer than the head offers "Restore unsaved text" or "Discard". `/home/` shows the notice in `Main.dc.html` when any draft exists.
- **Lock.** Opening a document the actor can edit acquires the lock, sends a heartbeat every `lock.heartbeatMs`, and releases it on close. While another person holds it the editor is read-only with "<name> is editing. You can read and comment." and, for the owner, Take over.
- **Capabilities.** The page passes `Caps` to the client. The client hides what the actor cannot do; the server refuses it regardless.

### 6.5 Pages, zoom and print

- **Geometry.** `pageBox(setup, page.dpi)` is the only source of page and margin sizes. Pages are stacked on the desk with `page.gapPx` between them. The ruler shows inches (or centimeters for A4) with the margins shaded.
- **Fonts.** The three families in `fonts.document` ship as font files of the Space (from `@fontsource` packages or the `geist` package, all under the SIL Open Font License) with `@font-face` and `font-display: block`, and the editor does not paint a page before `document.fonts.ready`. No document text falls back to a system font.
- **Pagination.** The plugin measures line boxes with `Range.getClientRects`, calls `paginate`, and draws page gaps, the header, the footer and page numbers as decorations. It runs after `paging.debounceMs` and repaginates from the first changed block onward. The engine underneath is chosen by spike S8; `paginate` and its tests are ours in every outcome.
- **Header and footer.** `headerText` in the top margin, left; the footer per `footerKind`; both omitted on page 1 when `firstPageDifferent` is true, except that the page number still prints on page 1.
- **Zoom.** A CSS `transform: scale(...)` on the page stack with the scroll area sized to match. Fit width and two pages compute a scale; nothing else changes. Line breaks and page breaks are identical at every zoom.
- **Page setup panel.** `Print.dc.html`. Changing a field repaginates the open document immediately and saves the setup through its own mutation (`doc.edit`). The dashed margin guides appear only while the panel is open and never print.
- **Print.** `client/platform/print.ts` adds print CSS: `@page { size: <paper> <orientation>; margin: 0 }`, each computed page becomes a block with `break-after: page`, the desk, ruler, comments, highlights and chrome are hidden, and then it calls `window.print()`. The browser never paginates on its own.
- **Page-fidelity test** (`tests/editor/fidelity.spec.ts`, run by `npm run test:editor`). For each of the fixture documents in `docs/fixtures/fidelity/` (a 50-page plain document; one with tables crossing pages; one with footnotes on several pages; one with images near page ends; A4 with 750 mil margins): load it in the harness, read the editor's page count and the first and last eight words of every page, produce a PDF with Chromium's `page.pdf({ preferCSSPageSize: true })`, extract its text per page, and require the same page count and the same first and last eight words on every page. Then repeat at zoom 50 and 200 and require identical editor results.
- **Browsers.** Chromium is the reference for print. If spike S5 finds Firefox diverges, the print action in Firefox shows "For exact pages, print from a Chromium-based browser" and proceeds.

### 6.6 Comments, conversion, copy

- **Comments.** Selecting text with `caps.comment` shows Comment. A thread stores the anchor of section 6.1. On open and after every repagination the client runs `resolveAnchor` for each open thread and draws: `exact` and `moved` as a highlight on the range; `block` as a tint on the whole block, with the line "Attached to the paragraph. The quoted words changed after this comment." in the card; `detached` in the list reached from "N detached", with the original quote. Cards sit in the desk margin at the vertical position of their anchor, 252 px wide, never overlapping (a later card is pushed down); only the selected thread shows replies in full and the reply box. Resolved threads are hidden until "N resolved" is chosen. Below 1180 px of desk width the margin collapses to a count that opens the list as a panel.
- **Notifications.** Kinds and recipients: `shared` to the grantee; `comment` to the owner and editors with a named grant; `reply` to earlier participants of the thread; `resolved` to the thread's author; `ownership` to the new owner. One row per recipient per `dedupeKey`.
- **Import.** "Import .docx" on `/home/` and in a folder. The worker runs pandoc on the file to HTML, the editor's parser turns that into a document under the schema, images are uploaded through `images.put`, and the result is saved as a new document titled from the file name with a snapshot of kind `import`. A file pandoc cannot read shows "This file could not be read as a Word document." and creates nothing.
- **Export.** "Download Word file" builds HTML from the document, runs pandoc to `.docx` with `client/convert/reference.docx` for styles (page size and margins from the page setup), and downloads it. Comments are left out. Nothing is sent to the server during a conversion.
- **Converter loading.** The worker and binary are fetched on first use only, with a progress line "Preparing the converter (one time)".
- **Copy and visual language.** Follow `docs/mock/` and the tokens in `docs/mock/README.md`. `Main`, `Editor` and `Print` are the reference for look; `Share`, `History` and `Admin` are the reference for content only and are built with the reference look: Share and History use the document shell (the 48 px title bar with the breadcrumb and a "Back to document" link, a centered column up to 760 px, no cards with rounded gray grounds), Admin uses the library shell (the 208 px rail). Access is written exactly "Owner", "Can edit", "Can comment", "Can view". Role and status are never shown by color alone. No emoji anywhere in interface text. American English. The product name is "Nebula Docs". Controls are 28 px high in toolbars and 30 px in forms and panels; every control has an accessible name; the editor is fully usable from the keyboard, with the shortcuts listed in a "Keyboard shortcuts" dialog.

### 6.7 Demo data and "View as"

As in Sextant: the flight has one signed-in account, and "View as" lets that account show every role.

- `accounts.actingAsMemberId` and `members.isDemo`. `sp/platform/actor.ts` exports `homeActor(ctx)`, `requireActor(ctx)` and `optionalActor(ctx)`; when `actingAsMemberId` names a demo member and `can(home, "demo.act_as", target)` is true, the latter two return the demo member. `members.startActingAs` and `stopActingAs` write audit rows as the home member.
- While acting, a bar at the top of every page reads "Viewing as <display name> (demo)" with "Return to your account". Everything done is recorded as the demo member.
- `/admin/` lists the demo members with a "View as" button each, once demo data is loaded.
- **The demo organization** is Tidewater Supply Co., written by a Phase 1 task into `docs/fixtures/demo-org.json` from this table and from the people and documents shown in `docs/mock/`:

| Person | Organization role | Part in the story |
|---|---|---|
| Maya Lindqvist | admin | author and owner of the plan |
| Ines Halloran | member | editor on the plan |
| Dev Okafor | member | commenter on the plan |
| Renee Marsh | member | commenter through the folder "Planning / 2027" |
| Tomas Varga | member | owns other documents; reads the plan only through the company-wide level |
| Aiko Tanabe | member | the same, until the film adds her to the plan as a commenter |
| Priya Raman | guest | viewer on the plan, by name |
| Wren Tolliver | guest, pending | waiting for approval |
| Luis Ferreira | member, deactivated | owns two documents that need recovery |

- **Demo documents.** `docs/fixtures/demo-docs/*.md`, one Markdown source per document, turned into bodies by `tools/gen-demo.mjs` (which also assigns block ids). The seven documents of `Main.dc.html` exist with the folders, owners, access and comment counts shown there, plus the two documents of `Admin.dc.html`'s recovery list and one document in the trash. "Q1 2027 operating plan" has the company-wide access level `viewer` and is nine pages: its first two pages carry the text of `Editor.dc.html` exactly, with the bracketed placeholders replaced by plausible fictional figures, and the rest continues the outline shown in the mock (4. Risks, 5. Calendar, Appendix: October changes). It has the three threads of the mock (one exact with a reply, one whose quote no longer matches, one detached), eleven resolved threads, and the versions of `History.dc.html` including "Sent to leadership" and "First full draft". Everything in the fixtures is fictional; no real company, product or person is named.
- **Loading.** "Load demo data" is idempotent: a second run adds nothing and changes nothing. It marks every member, folder and document it creates `isDemo`. The home account is given `editor` on the plan and nothing else.
- A demo member can never be attached to a real account, and "View as" never changes `accounts.memberId`.

### 6.8 Publishing and the live Space

The checkout is linked to a private Space before the flight starts (section 5). Tasks publish with `npm run space:publish -- --message "<task id>"` and with nothing else: never `sf publish` with `--team`, `--slug`, `--name` or `--access`, never `sf access`, `sf share`, `sf env set`, `sf delete`, `sf login` or `sf open`.

- **A publish task** runs `npm run build:client`, `npm run check`, then publishes, then confirms the new version is live with `npm run space:status`. On a failed hosted build it reads `node tools/sf.mjs versions logs <version>`, fixes, and tries again, at most 3 publishes in the task. Still failing: `Publish: FAILED <last error>` and the task blocks.
- **No task outside Phase 9 depends on a publish task**, except the spikes and the Phase 0 gate. Phase 10 depends only on the tasks section 6.9 names.
- **Schema changes are additive only**, from the first publish: new tables, or new columns that are `.optional()` or have a default. A published table or column is never removed or renamed, spike tables included. Spike tables are named `spike<n>...`, stay in `sp/schema.ts` deny-all and unused, and are listed in the final summary for the operator to drop.
- **Session.** `npm run space:session` before any browser use. On exit 4 retry once, then record `Session: UNAVAILABLE (human)`, take the task's fallback, and do not block. No task opens a sign-in page.
- **Live walk.** From Phase 1, every publish task runs its phase's walk (`node tools/walk.mjs <name>`) with a headless browser and the session; a failed walk is fixed and re-published inside the 3-publish budget, and what still fails blocks the task as `Live walk: FAILED <steps>`. Sandbox, binding before Phase 10: walks create and edit documents only inside a folder named "Flight sandbox" owned by the home account, write comments only there, never edit, share, restore or comment on a demo document, never approve Wren Tolliver, never transfer or restore the recovery-list documents, and always return to the home account.
- **Seeding** (`tools/seed.mjs`, Phase 9): with the session, complete `/setup/` when no organization exists (saving stills of the page before and after to `video/assets/captures/`, since it can be seen only once), then run "Load demo data".
- **Smoke check** (`npm run space:smoke`, Phase 9): with the session, every path in section 6.3 that takes no id, plus `/d/<plan id>/`, `/d/<plan id>/setup/`, `/d/<plan id>/share/` and `/d/<plan id>/history/`, returns 200 with exactly one `h1`, and the editor reports its page count as 9; `/admin/` as Dev Okafor, and Maya's private "Warehouse lease renewal letter" as Tomas Varga, return the 404 page. One line per path; non-zero on the first failure.
- **Persona walk** (Phase 9): through "View as", for Maya, Ines, Dev, Renee, Priya and Tomas, record which paths and which controls on the plan are available, and compare with the capability table. Any contradiction is a defect fixed in Phase 9 and re-published.
- **Cron.** After the phase that adds it, one task runs it once through `node tools/sf.mjs crons run` with the bearer header and records the status; the secret is never typed into a command or a log.

### 6.9 The walkthrough film

A narrated product walkthrough of the live application, made in `video/` with HyperFrames. It is a demonstration and a pitch at once. The viewer writes in Word or Google Docs today and should finish knowing three things: this is a real paged word processor in a browser; review happens with signed-in people at roles the owner chooses; and the whole product, documents included, lives in a Space its owner controls.

**Read first.** Before the first Phase 10 task, read in full, as the authority on HyperFrames: `~/.claude/skills/hyperframes/SKILL.md` and its `references/` files `types/explainer.md`, `story.md`, `spec.md`, `motion.md`, `film.md`, `format.md`, `sound.md`, `look.md`, `review.md`; `~/.claude/skills/hyperframes-cli/SKILL.md`; `~/.claude/skills/hyperframes-registry/SKILL.md`; `~/.claude/skills/media-use/SKILL.md` with `references/audio.md` and `references/mixing.md`. Where they say to show options, wait for approval, open a preview, sign in, or send feedback or telemetry: do not; the operator is absent and has picked the storyline. Never run `hyperframes preview`, `publish`, `cloud`, `feedback`, `auth login` or `open`. Also read `video/` in the Sextant repository's history if the operator has placed a copy under `docs/platform/sextant-video/`; its tools are a starting point.

**Owner decisions.** Not the implementer's to change:

- Narration is the ElevenLabs voice in `voice.id`, from `ELEVENLABS_API_KEY`, through the `with-timestamps` endpoint. No other voice or engine. If ElevenLabs cannot be reached or `narration.maxSpendChars` is spent, the narration task blocks; the film is never rendered with another voice or with silence.
- 1920 x 1080, 60 frames per second, six to eight minutes.
- The screens are real captures of the live Space, never redrawn, with the one fallback under "Capture".
- Claims are limited to what this build does. The film does not say "replaces Word" without the qualifiers the narration table carries, does not mention tracked changes except to say they are not here, and names no customer, price or date.
- Rendered media is not committed. `video/out/`, `video/assets/narration/` and `video/assets/captures/` are git-ignored.

**Storyline: one plan, from a blank page to print.** Maya Lindqvist writes the quarter's operating plan, shares it for review, takes comments from Dev, and prints exactly what she sees. Write the three storylines `story.md` asks for into `video/STORYLINES.md`, this one first and marked as picked, and build this one.

| # | Chapter | About | On screen (live captures unless stated) |
|---|---|---|---|
| 1 | Cold open | 0:00 to 0:25 | Drawn in the film's own vector style: a blank sheet of paper settles onto a desk and the question "What do you need from a word processor?" resolves into the product name. No interface yet |
| 2 | The page | 0:25 to 1:20 | A new document as Maya: the page, the ruler, the margins. She types a title, a heading and a paragraph; styles from the menu; a list; a table. Zoom to two pages and back: no line moves |
| 3 | A real document | 1:20 to 2:05 | The nine-page plan: the outline with page numbers, a jump to page 4, a footnote at the foot of its page, the running header and page numbers, the word count, find and replace |
| 4 | It keeps your work | 2:05 to 2:50 | "Saved · version N" ticking over; the editing line; the recovered-draft notice on Home; version history, "Sent to leadership", a restore that first saves the current text |
| 5 | Share with the people you choose | 2:50 to 3:40 | The share page: everyone at the company can view; Aiko added as "Can comment"; Priya, a guest, sees only this one document; Renee's access comes from the folder |
| 6 | Review | 3:40 to 4:55 | As Dev: select a phrase, comment. As Maya: the card beside the text, a reply, she rewrites the sentence and the highlight follows; a comment whose words changed stays attached to its paragraph; resolve; the notification list |
| 7 | Word in, paper out | 4:55 to 5:55 | Import a `.docx` and its headings, table and footnotes arrive intact. Page setup: change a margin and the pages repaginate. Print: the PDF page beside the editor page, line for line. Download a Word file |
| 8 | Who runs it | 5:55 to 6:30 | Admin, as the home account: people and roles, a pending guest approved, a departed member's document transferred without anyone reading it, the audit note |
| 9 | How it is built | 6:30 to 7:10 | Dark chapter. One Space: sign-in, a database, a daily job, nothing else. Every table denies direct access; one door to the data, drawn as a diagram that grows from section 4. Conversion happens in the browser. Built from a written specification by an unattended Kūkulu flight; any count shown is read from `docs/PROGRESS.md`, the test run and `.kukulu/state.json` at build time by `video/tools/facts.mjs`, never typed |
| 10 | Close | 7:10 to 7:35 | Back to the page, the plan's last line being typed. One line: your documents, in a place you own. The name. No address, since the Space is private |

Times are targets; narration decides the real ones. Chapters 2 to 8 are the body and each must be recognizably the live application.

**Script.** `video/script.json` is the single source for words and timing: an ordered list of scenes, each with `id`, `chapter`, `text` (shown in captions), `say` (sent to the voice when a respelling is needed: "Kūkulu" is said "koo-KOO-loo", ".docx" is said "dot doc x"), and the shots it covers. A scene is one or two sentences, about 19 spoken words, and names things in the order the picture shows them. The whole script is at most `narration.maxScriptChars`. Plain words, second person, present tense; no superlatives, no "revolutionary", no rhetorical questions after chapter 1.

**Narration** (`video/tools/narrate.mjs`). For each scene, `POST https://api.elevenlabs.io/v1/text-to-speech/{voice.id}/with-timestamps` with `model_id`, fixed `voice_settings`, and the neighbors' text as `previous_text` and `next_text`. Write `assets/narration/<scene id>.mp3` and `<scene id>.json` (duration and word timings). Cache by the SHA-256 of `say` and the voice settings in `video/narration.lock.json`, so an unchanged scene is never synthesized twice. Add every request's character count to `.flight/narration-ledger.json` and refuse a request that would pass `narration.maxSpendChars`.

**Capture** (`video/tools/capture.mjs`). Playwright, headless Chromium, `.flight/state.json`, `capture.viewport`. `video/shots.json` lists every shot: the persona (through "View as"), the path, the steps to reach the state, and named targets as selectors. Each shot saves `assets/captures/<shot>.png` and `<shot>.json` with the page size and the bounding box of every named target. Typing in chapter 2 is captured as a run of stills after each word or action, in a document inside a folder named "Film" that the capture creates as Maya. Chapter 5's grant to Aiko, chapter 6's comment and reply, and chapter 8's approval and transfer are real writes made by the capture; the capture is therefore run once, in story order, on a freshly seeded Space, and `capture.mjs --resume` continues from the first missing shot without repeating a write. The PDF page in chapter 7 is produced with `page.pdf` and rasterized to PNG at the capture scale. Chapter 10 reuses chapter 2's document.
Fallback, only when `tools/session.mjs` exits 4 twice or Phase 9 did not leave a seeded live Space: `capture.mjs --static` takes the same shots from the local harness loaded with the fixtures, writes the same files, and sets `"source": "harness"` in `assets/captures/manifest.json`. The film then carries the caption "Screens from a local build" on its first interface scene.

**Look.** From `docs/mock/README.md`: chrome white, desk `#EEF0F2`, ink `#16181D`, accent `#3D4EE8`, comment highlight `#FFE58A`; Geist for text and Source Serif 4 for display, both as font files under `video/assets/fonts/`. Chapters 1, 9 and 10 are drawn; the motif is the sheet of paper, which carries every chapter change (a page turns, a page slides onto the desk). Chapter 9 is on `#16181D`.

**Motion.** The reviewer checks these.

- Captured screens are never static: each is under a slow camera move, and the camera travels to what the narrator names using the measured boxes. A change of state on the same page is a transition between two stills aligned on the page frame with the changed region revealed, never a hard cut.
- Within a chapter there are no hard cuts; between chapters the paper motif carries the change.
- Every tween states its ease. No tween on position or scale is shorter than 0.3 seconds. Nothing bounces or overshoots by more than 2 percent.
- A drawn pointer shows where a person acts, moves on curved paths, and arrives before the change it causes. Typing appears with a drawn caret at the cadence of the captured stills.
- Highlights are a 2 px accent outline drawn around the measured box with everything else dimmed to no less than 55 percent. Labels appear when the narrator names them, timed from the word timings.
- No captured image is shown larger than its own pixels; where the camera goes closer, capture that element separately at device scale factor 3.
- The picture is never unchanged for longer than `motion.maxFreezeSeconds`.

**Sound.** Narration is the clock. Run `npx hyperframes auth status`; when signed in, take one calm instrumental bed from the catalog through `media-use`, ducked under the voice per `mixing.md`; when not, use no music. Add quiet interface sounds from the bundled set on the pointer's actions and soft key sounds under typing. The final mix measures `loudness.targetLufs` within `loudness.toleranceLu`, true peak at or below -1 dBTP.

**Structure.** `video/index.html` holds only scene hosts and audio; one sub-composition per scene under `video/compositions/`. `video/tools/build.mjs` writes each scene's `data-start` and `data-duration` from the narration durations. Copy on screen comes from `script.json` and the captures, never retyped.

**Captions.** `video/tools/captions.mjs` writes `video/out/nebula-docs-walkthrough.vtt` from the word timings, and the final file carries it as a soft subtitle track.

**Review before render.** After `npm run video:check` passes: `npx hyperframes snapshot` at the midpoint of every scene and at every chapter change, read every image, and write `video/REVIEW.md` as `review.md` describes. A scene with a mount defect is fixed before rendering.

**Render and verify.** `npm run video:render` writes `video/out/nebula-docs-walkthrough.mp4`. It runs through `kukulu_verify` with its own `timeoutMs`, never as a foreground shell call. `npm run video:verify` exits non-zero unless: the file exists; its duration is between `length.minSeconds` and `length.maxSeconds`; it is 1920 x 1080 at 60 frames per second with an audio stream and a subtitle stream; integrated loudness is within tolerance; no stretch longer than `motion.maxFreezeSeconds` is frozen (frame differencing at 5 frames per second); and the narration spend is within budget.

**Delivery.** The last task writes `video/README.md` and records in the log the file's path, duration, size, capture source, characters of narration spent, and `Manual check: NOT VERIFIED (human)`: watch it. It then uploads the file as a private Storage object (`node tools/sf.mjs storage put ... --content-type video/mp4 --json`, never `--public`) and records the object id, or `Upload: NOT DONE (human)`.

## 7. Commands

- typecheck: `npm run typecheck`
- lint: `npm run lint` (covers `sp/lib`, `client`, `tests`)
- test: `npm test -- --run`
- platform check: `npm run check`
- single test file: `npx vitest run {filter}`

All four pass in the starter commit. `npm run check` runs `sf check`, which compiles the schema, actions and pages offline and exits 2 on failure. It compiles only modules reachable from a page, layout, action or route.

Added by the task named, and active from it:

- `npm run build:client` (first task of Phase 3; a stub that writes an empty bundle exists from the S1 spike): esbuild, production mode, no source maps in the published files.
- `npm run test:editor` (first task of Phase 3): builds the client, serves `tools/harness/`, runs `tests/editor/*.spec.ts` with Playwright. An `extraVerify` command for the path prefix `client/`.
- `node tools/compiler-mem.mjs`: an `extraVerify` command for the path prefix `sp/`, from Phase 1.
- `node tools/licenses.mjs`: an `extraVerify` command for `package.json`, from Phase 3.
- publish, status, logs: `npm run space:publish -- --message "<task id>"`, `npm run space:status`, `npm run space:logs` (exist in the starter).
- `npm run space:smoke` (Phase 9).
- any other Spacefast command: `node tools/sf.mjs <arguments>`. `sf dev` may be used where it helps.
- `npm run video:check`, and `npm run video:render` then `npm run video:verify` with `timeoutMs` 14400000, as `extraVerify` commands for `video/` from the tasks that add them.

Routing, for `docs/kukulu.json`: `"roles": { "implementer": { "model": "claude-opus-5-5" } }`. ⚠️ ASSUMPTION: copied from Sextant's flight; the operator changes it before the flight if another casting is wanted.

## 8. Phases

Each phase from 1 to 8 ends with two tasks: one that publishes and walks (section 6.8) and one that pushes the branch and writes the manual check into the log. No task depends on a manual check. Manual checks that need a second real account are done by a person later; the implementer does what one account and "View as" allow and records the rest as not verified.

**Phase 0: foundations, spikes, and the gate.** `sp/lib/config.ts`, `sp/lib/types.ts`, `sp/lib/errors.ts`, `sp/platform/clock.ts`, the `client/` skeleton with `tools/build-client.mjs`, and `tools/harness/`. Run the eight spikes of section 9 as bounded tasks; each writes `docs/spikes/<n>-<slug>.md` (Question, What was tried, Result, Decision, Fallback taken). Then one task writes `docs/spikes/README.md`, the digest every later task reads, stating for each point whether it confirms, extends or replaces `docs/platform/sextant-digest.md`. **Gate:** if S1 ends with no way for browser code to save to the server, or S2 finds that a 2 MB body cannot be stored and read back by any of its fallbacks, the gate task halts the run with `kukulu_run_halt` and a one-paragraph reason. Manual check: read the digest.

**Phase 1: identity, organization, shell.** `sp/schema.ts` with every table. `actor.ts` with accounts and "View as". `policy.ts` and `validate.ts` with tests for every cell of the capability table. Data and actions for org, accounts, members, audit. Pages `/`, `/setup/`, `/join/`, `/admin/` (people, join code, default access; counts and recovery arrive later). The library shell and document shell per the mock. `docs/fixtures/demo-org.json`. `tools/session.mjs` reports member status and "View as". Manual check: sign in as the first admin; a second account joins, is approved as a guest, and sees an empty library.

**Phase 2: library.** `folders.ts`, `library.ts`, `trash.ts`. Folders, documents (create with an empty body, rename, move, star, trash, restore, delete forever), every list route, the title filter, paging. Thumbnails on `/home/` are a placeholder sheet with the title until Phase 4. Manual check: `/home/` matches `Main.dc.html` in structure; a document moved into a folder nine levels deep is refused.

**Phase 3: editor and saving.** The schema; the editor with every node and mark of section 6.4; the toolbar, style, font and size controls; block ids; `ascii.ts`, `words.ts`, `outline.ts`, `find.ts`; `chunks.ts`, `locks.ts`, `versions.ts`; `bodies.save` and `readHead`; locking; the draft buffer; the conflict and failure flows; the outline rail, status bar, find and replace; images (per S3). In this phase the editor is a single continuous sheet at the page width with the page's side margins; pages arrive in Phase 4. Harness tests for every formatting command, block-id stability across split, join, copy and paste, the save state machine, a forced `stale`, and draft recovery. Manual check: type 3,000 words with a table, an image and two footnotes, reload, and nothing is lost; open the same document as a second editor through "View as" and see the read-only line.

**Phase 4: pages.** `pagesetup.ts`, `paging.ts` with table-driven tests for every rule of `paginate`. The pagination plugin on the engine S8 chose; page decorations, header, footer, page numbers; the ruler; zoom; the page setup panel and its mutation; print; fonts per section 6.5; the fidelity fixtures and `tests/editor/fidelity.spec.ts`; real thumbnails on `/home/` (the first page rendered small from the stored body by the client). The Phase 4 publish task also measures repagination time on the 50-page fixture and records it. Manual check: the editor matches `Editor.dc.html`; change the left margin to 1.5 in and watch the page count change; print to PDF and compare three pages by eye.

**Phase 5: history.** Snapshots on save, pruning, `/d/[id]/history/` and the preview, name, restore, make a copy. Manual check: restore an earlier version and find a "Before restore" version above it.

**Phase 6: sharing, comments, notifications.** Grants on documents and folders, the access level, ownership transfer, `/d/[id]/share/`, `/shared/`. `anchors.ts`; threads end to end; the comments margin, the three anchor states, resolve and reopen, detached and resolved lists. `notify.ts`, the notification list, the rail count. The daily cron route and `maintenance.tick`. Admin counts and document recovery. Manual check: as Dev (through "View as" on a sandbox copy), comment on a phrase; as the owner, rewrite around it and see the highlight follow, then delete the paragraph and find the thread under "detached"; a guest never sees a document shared with everyone.

**Phase 7: import and export.** The converter worker (per S4), `.docx` import and export, the reference document, the round-trip fixtures in `docs/fixtures/docx/` (headings and nested lists; tables with merged cells; footnotes; images; a 30-page report) and `tests/editor/roundtrip.spec.ts`, which imports each, exports it, imports the export, and requires the same block kinds in the same order with the same text. Manual check: import a real Word file and export it; open the export in LibreOffice.

**Phase 8: hardening.** Accessibility (names, focus order, contrast as in the mock), empty states for every list, the 404 and error pages, the layout below 900 px (read and comment only), the "Keyboard shortcuts" dialog, tuning tasks for every `⚠️ ASSUMPTION` (the value kept and why, in `docs/tuning.md`). `README.md` for the repository: what it is, how to deploy it into a Space, how it was built. Manual check: every route with the keyboard only, and at 390 px wide.

**Phase 9: the live Space.** Serial. Publish the finished build; seed; smoke; the persona walk; run the cron once. Without a session: publish, record `Session: UNAVAILABLE (human)`, and finish the phase without seeding.

**Phase 10: the walkthrough film.** Serial, in this order: read the HyperFrames references and write `video/STORYLINES.md` and `video/SPEC.md`; scaffold `video/` with `npx hyperframes init`, fonts, `film.config.json`, `tools/lint.mjs` and the `video:*` scripts; write `script.json` in full; `tools/facts.mjs` and `tools/build.mjs`; `shots.json` and `tools/capture.mjs`, then capture; `tools/narrate.mjs`, then narrate; the paper motif, frame, pointer, caret and highlight as shared pieces; one task per chapter that builds its scenes against the real captures and word timings and snapshots them; sound and the mix; captions; `video/README.md`; review before render; render and verify; delivery.

## 9. Open questions

Spikes (Phase 0, one task each, at most 3 publishes and about 90 minutes). Throwaway pages live under `sp/app/spike/` and are removed before the task's last publish; spike tables stay (section 6.8).

1. **Browser code and the server.** Read `docs/platform/marginalia-*.md` first. Find how the `nebula-editor.js` bundle is served and how it calls the server, trying in this order and stopping at the first that works end to end with a 500 KB string and a signed-in session: (a) a SpacePress client component that imports the bundle and calls a `mutation` and a `query` through the platform's own client API; (b) the bundle as a static file of the Space, loaded by a `<script src>` the page renders, calling the platform's actions endpoint with `fetch` using whatever token a bound form carries; (c) the same static file calling JSON routes (`GET` and `POST` handlers under `/api/doc/`) that the app defines, where every `POST` requires `content-type: application/json` and an `Origin` header equal to the Space's own origin, and `ctx.user` is present; (d) a hidden bound form posted into a hidden frame. Record the rate limit behavior of the chosen path. Fallback: none; see the gate.
2. **Large text.** The largest value an `f.text()` column stores and returns intact; the largest payload the chosen save path accepts; whether `.length` and `.slice` on the server count characters as the browser does for ASCII text (rule 20 makes this the only case that matters); whether several writes in one call are atomic. Fallbacks: chunking already covers the column; if the payload limit is below `body.maxBytes`, the client sends the body in parts to a `bodies.appendPart` call under a pending `bodyKey` and a final `commit` call performs the checks and the flip; if writes are not atomic, the flip-last order already leaves the old body intact.
3. **Image bytes.** Whether server code can write and read a private Storage object, and how bytes arrive from the browser. Fallback: base64 text in `imageChunks`, `image.maxBytes` 1000000.
4. **The converter.** `pandoc-wasm` (the official 3.9 binary) in a Web Worker served from the Space: size on the wire, time to first conversion, memory, and one `.docx` to HTML to `.docx` round trip. Fallback: `mammoth` for import and the `docx` package for export.
5. **Print.** With the print CSS of section 6.5 on a three-page test page: does Chromium print exactly three pages with nothing shifted, and does Firefox? Fallback: the Firefox notice of section 6.5.
6. **Compiler memory.** With `policy.ts` as specified and one stub data module per aggregate, what does `node tools/compiler-mem.mjs` report? Decision: the working shape of `can` and `factsFor` for every later task.
7. **Serving static files and fonts.** How a Space serves the bundle, the worker, the binary and font files next to a SpacePress app, their URLs, and their cache headers. Fallback: a route that returns each file's bytes.
8. **Paged editing.** On the harness, with the 50-page fixture: try `tiptap-pagination-plus` (Tiptap 3 tag) and `tiptap-community-pages` as the layer that draws page decorations and feeds measurements to our `paginate`; record for each whether a paragraph can split across pages, whether typing stays under `paging.budgetMs`, and whether the fidelity test's first three checks pass. Decision: one of them, or our own decoration plugin. Fallback: our own plugin that breaks only between blocks (a paragraph never splits), with the widow and orphan rule of `paginate` then unused.

Known from Sextant's flight, so no spike is needed (details in `docs/platform/sextant-digest.md`): `ctx.user` is `{ id, name, role } | null` in pages, layouts, actions and routes; pages receive `{ params, user, db }` and no query string; `redirect()` works from a page and fails inside a mutation; a cron path must be literal and the secret travels as a bearer header; `console.log` does not reach the runtime logs; `db.system` supports `list`, `get`, `count`, `create`, `update`, `delete`, `paginate` with equality, `in`, `gt`, `lt`, `ne`, `OR`, `NOT` and no `contains`, no `upsert`, no bulk writes; unique text needs `.max(191)`; `.optional()` reads back as `T | null`; `rateLimit` is a string such as `"30/min"`; `sp/lib/` may not use `localeCompare`, generic functions, `Object.keys` or `throw e`; `sf env set` once left a Space's runtime failed and is never run by a task.

Decisions for the planner to make and record:

9. Whether `/home/` lists every readable document or only those the actor owns or has opened. This spec says the latter, with everything else under `/shared/`.
10. Where the "opened" fact lives. This spec suggests a `stars`-like table `opens` (`memberId`, `documentId`, `openedAt`), added in Phase 2.
11. The keyboard shortcut map, following the conventions of Google Docs where one exists.
12. How the film's chapter 2 typing is paced from stills (one still per word is the suggestion).

Settled by the operator: the Space is private for the whole flight; opening it is the operator's action afterwards. Because the platform turns signed-out visitors away before the app runs, the landing page is built and checked by `npm run check` but cannot be seen live during the flight. The operator drops the spike tables after the flight.

## Appendix A: differences from the TDD

| Topic | TDD | This file |
|---|---|---|
| Where browser code lives | `sp/components/` | `client/`, one framework-free bundle; the mount point is decided by S1 |
| Body text | JSON, chunked at 48 KB | ASCII-escaped JSON, chunked at 48,000 characters |
| Identity tables | `members.userId` | `accounts` table, for "View as" and demo members |
| Page setup storage | one JSON column | typed columns |
| Spikes | S1 to S8 on a scratch Space | S1 to S8 on the linked Space; spike tables stay until the operator drops them; a new S7 for static files, and transactions folded into S2 |
| Print route | `/d/[id]/print/` | `/d/[id]/setup/` |
| Phases | 8 | 10, with pages as their own phase after the editor and the film last |

## Appendix B: inputs

- `docs/TDD.md`: design rationale, data model and capability table (both normative, as amended by section 5).
- `docs/mock/README.md`: the six screens, what each must show, and the tokens. `docs/mock/*.dc.html`: artboard sources; they need a canvas runtime, so read them for structure, copy and inline styles.
- `docs/platform/`: what Sextant's and Marginalia's flights recorded about Spacefast.
- `docs/fixtures/`: written by the flight (`demo-org.json`, `demo-docs/`, `fidelity/`, `docx/`).
- `tools/sf.mjs`, `tools/session.mjs`, `tools/compiler-mem.mjs`, `tools/lib/browser.mjs`, `tools/walk.mjs`: exist in the starter. Tasks extend `session.mjs` as Phase 1 says, add walks under `tools/walks/`, and otherwise leave them as they are.
