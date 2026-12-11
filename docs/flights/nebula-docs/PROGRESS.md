# Nebula Docs build progress

Branch: build/2026-12-10
Started: 2026-12-10T16:47:38.850Z

## Tasks

- [x] P0-01 Preflight: verify the operator's provisioning
- [x] P0-02 Core foundations: config, types, errors
- [x] P0-03 Clocks, client skeleton and the client build
- [x] P0-04 Editor harness skeleton
- [x] P0-05 Static rule tests
- [x] P0-06 Spike S1: browser code and the server
- [x] P0-07 Spike S2: large text
- [x] P0-08 Spike S3: image bytes
- [x] P0-09 Spike S7: static files and fonts
- [x] P0-10 Spike S4: the converter
- [x] P0-11 Spike S5: print
- [x] P0-12 Spike S6: compiler memory
- [x] P0-13 Spike S8: paged editing
- [x] P0-14 Spike digest
- [x] P0-15 Gate
- [x] P0-16 Tune body.maxBytes and image.maxBytes from S2 and S3
- [x] P0-17 Phase 0 end: push and manual check
- [x] P1-01 Schema: every table, deny-all
- [x] P1-02 Policy: effective role and helpers
- [x] P1-03 Policy: can and capsFor, the whole truth table
- [x] P1-04 Validation
- [x] P1-05 Data: audit and org
- [x] P1-06 Data: accounts and members
- [x] P1-07 Data: admin people functions and acting-as
- [x] P1-08 The identity door: actor.ts
- [x] P1-09 Actions: guard, org, members
- [x] P1-10 Layout, tokens and shared UI fragments
- [x] P1-11 Pages: landing, setup, join, waiting, empty home
- [x] P1-12 Admin page: people, join code, default access
- [x] P1-13 Demo organization fixture and generator
- [x] P1-14 Demo members, Load demo data and View as
- [x] P1-15 Session tool: member status and View as
- [x] P1-16 Phase 1 walk
- [x] P1-17 Phase 1 publish and live walk
- [x] P1-18 Phase 1 end: push and manual check
- [x] P2-01 Core: folders
- [x] P2-02 Core: library ordering and trash
- [x] P2-03 Data: folders
- [x] P2-04 Data: documents — facts, create, rename, move
- [x] P2-05 Data: trash, restore, delete forever, stars, opens
- [x] P2-06 Data: library lists
- [x] P2-07 Actions: folders and documents
- [x] P2-08 Pages: home with the document table
- [x] P2-09 Pages: folder, new document, document placeholder
- [x] P2-10 Pages: shared, starred, trash; rail folders and counts
- [x] P2-11 Client: title filter
- [x] P2-12 Phase 2 walk
- [x] P2-13 Phase 2 publish and live walk
- [x] P2-14 Phase 2 end: push and manual check
- [x] P3-01 Client toolchain: dependencies, production build, harness test runner, license check
- [x] P3-02 Core: page setup
- [x] P3-03 Shared types for the editor
- [x] P3-04 Server seam: client/platform/server.ts and the in-memory server
- [x] P3-05 Document schema: text blocks and marks
- [x] P3-06 Document schema: lists and tables
- [x] P3-07 Document schema: images and footnotes
- [x] P3-08 Core: chunks and locks {stream: server}
- [x] P3-09 Core: versions {stream: server}
- [x] P3-10 Data: reading the head {stream: server}
- [x] P3-11 Data: bodies.save {stream: server}
- [x] P3-12 Data: locks {stream: server}
- [x] P3-13 Data and route: images {stream: server}
- [x] P3-14 Editor endpoints on the S1 transport {stream: server}
- [x] P3-15 Page: /d/[id]/ with the mount element {stream: server}
- [x] P3-16 Client core: ascii and words {stream: client}
- [x] P3-17 Client core: outline and find {stream: client}
- [x] P3-18 Block ids {stream: client}
- [x] P3-19 Editor core: mount, input rules, history, the continuous sheet {stream: client}
- [x] P3-20 Toolbar: styles, marks, undo and redo {stream: client}
- [x] P3-21 Toolbar: links, alignment, lists, insert, tables {stream: client}
- [x] P3-22 Font and size controls {stream: client}
- [x] P3-23 Save state machine and the title bar {stream: client}
- [x] P3-24 Draft buffer {stream: client}
- [x] P3-25 Editing lock in the client {stream: client}
- [x] P3-26 Conflict and failure flows {stream: client}
- [x] P3-27 Outline rail and status bar {stream: client}
- [x] P3-28 Find and replace {stream: client}
- [x] P3-29 Images in the editor {stream: client}
- [x] P3-30 Wire the real transport into server.ts
- [x] P3-31 Phase 3 walk
- [x] P3-32 Phase 3 publish and live walk
- [x] P3-33 Phase 3 end: push and manual check
- [x] P4-01 Phase 4 wiring: dependencies and the setup seam
- [x] P4-02 Paging: types, hard breaks, whole blocks, pageOf
- [x] P4-03 Paging: splitting text with widow and orphan control
- [x] P4-04 Paging: tables, images and oversized blocks
- [x] P4-05 Paging: footnotes
- [x] P4-06 Document fonts
- [x] P4-07 Measuring blocks
- [x] P4-08 Pagination plugin: pages on the desk
- [x] P4-09 Header, footer and page numbers
- [x] P4-10 Footnotes at the page foot and repeated table headers
- [x] P4-11 Ruler
- [x] P4-12 Zoom
- [x] P4-13 Data, endpoint and route for page setup
- [x] P4-14 Page setup panel
- [x] P4-15 Print
- [x] P4-16 Page numbers in the outline and status bar
- [x] P4-17 Fidelity fixtures
- [x] P4-18 Page-fidelity test
- [x] P4-19 Thumbnails on home
- [x] P4-20 Tune paging.debounceMs and paging.budgetMs
- [x] P4-21 Phase 4 walk
- [x] P4-22 Phase 4 publish, live walk and repagination measurement
- [x] P4-23 Phase 4 end: push and manual check
- [x] P5-01 Phase 5 wiring: the snapshot seam
- [x] P5-02 Data: snapshot list, read and pruning on save
- [x] P5-03 Data: name, restore, copy to new
- [x] P5-04 History actions and endpoint
- [x] P5-05 Client: read-only preview mount
- [x] P5-06 Pages: version list and preview
- [x] P5-07 Phase 5 walk
- [x] P5-08 Phase 5 publish and live walk
- [x] P5-09 Phase 5 end: push and manual check
- [x] P6-01 Phase 6 wiring: the thread seam
- [x] P6-02 Core: notifications {stream: server}
- [x] P6-03 Data: notifications {stream: server}
- [x] P6-04 Data: grants and general access {stream: server}
- [x] P6-05 Data: ownership transfer and people with access {stream: server}
- [x] P6-06 Data: threads — create, reply, list {stream: server}
- [x] P6-07 Data: threads — edit, delete, resolve, reopen; anchors on save {stream: server}
- [x] P6-08 Maintenance tick and the cron route {stream: server}
- [x] P6-09 Data: admin counts and document lists {stream: server}
- [x] P6-10 Actions and endpoints: sharing, threads, notifications, recovery {stream: server}
- [x] P6-11 Pages: share, and folder sharing {stream: server}
- [x] P6-12 Pages: notifications and the rail count {stream: server}
- [x] P6-13 Admin page: counts and document recovery {stream: server}
- [x] P6-14 Client core: anchors {stream: client}
- [x] P6-15 Client core: card layout {stream: client}
- [x] P6-16 Comment highlights {stream: client}
- [x] P6-17 Starting a thread {stream: client}
- [x] P6-18 Comment cards in the margin {stream: client}
- [x] P6-19 Thread actions: reply, edit, delete, resolve, reopen {stream: client}
- [x] P6-20 Detached and resolved lists, and the narrow layout {stream: client}
- [x] P6-21 Refreshed anchors on save {stream: client}
- [x] P6-22 Wire the thread transport into server.ts
- [x] P6-23 Phase 6 walk
- [x] P6-24 Phase 6 publish and live walk
- [x] P6-25 Phase 6 end: push and manual check
- [x] P7-01 Phase 7 wiring: converter dependencies and the import seam
- [x] P7-02 Converter worker and lazy loading
- [x] P7-03 Document to HTML for export
- [x] P7-04 Reference document and Word export
- [x] P7-05 Data and endpoint: import a body
- [x] P7-06 Word import
- [x] P7-07 Import and export controls
- [x] P7-08 Round-trip fixtures
- [x] P7-09 Round-trip test
- [x] P7-10 Phase 7 walk
- [x] P7-11 Phase 7 publish and live walk
- [x] P7-12 Phase 7 end: push and manual check
- [x] P8-01 Phase 8 wiring: dependencies and the shortcut map
- [x] P8-02 Keyboard shortcuts and their dialog
- [x] P8-03 Accessibility: server pages
- [x] P8-04 Accessibility: editor
- [x] P8-05 Empty states
- [x] P8-06 Not-found and error pages
- [x] P8-07 Narrow layout: read and comment below 900 px
- [x] P8-08 Demo document source: the operating plan
- [x] P8-09 Demo document sources: the other nine
- [x] P8-10 Demo generator: Markdown to bodies
- [x] P8-11 Demo loader: folders, documents, access
- [x] P8-12 Demo loader: threads, versions, stars and notifications
- [x] P8-13 Demo plan page-count test
- [x] P8-14 Tune lock.heartbeatMs and lock.ttlMs
- [x] P8-15 Tune snapshot.minIntervalMs and snapshot.keepAuto
- [x] P8-16 Tune limits.commentMax and limits.quoteMax
- [x] P8-17 Repository README
- [x] P8-18 Phase 8 walk
- [x] P8-19 Phase 8 publish and live walk
- [x] P8-20 Phase 8 end: push and manual check
- [x] P9-01 Seed tool
- [x] P9-02 Smoke check tool
- [x] P9-03 Persona walk tool
- [x] P9-04 Publish the finished build
- [x] P9-05 Seed the live Space
- [x] P9-06 Smoke check the live Space
- [x] P9-07 Persona walk and fixes
- [x] P9-08 Run the daily cron once
- [x] P9-09 Phase 9 end: push and manual check
- [x] P10-01 Read the HyperFrames references; storylines and film spec
- [x] P10-02 Scaffold video/: init, fonts, config, lint and scripts
- [x] P10-03 The script
- [x] P10-04 Facts and build tools
- [x] P10-05 Shot list and capture tool
- [x] P10-06 Capture
- [x] P10-07 Narration tool
- [x] P10-08 Narrate
- [x] P10-09 Shared pieces: the paper motif and the frame
- [x] P10-10 Shared pieces: camera, pointer, caret, highlight and labels
- [x] P10-11 Chapter 1: cold open
- [x] P10-12 Chapter 2: the page
- [x] P10-13 Chapter 3: a real document
- [x] P10-14 Chapter 4: it keeps your work
- [x] P10-15 Chapter 5: share with the people you choose
- [x] P10-16 Chapter 6: review
- [x] P10-17 Chapter 7: Word in, paper out
- [x] P10-18 Chapter 8: who runs it
- [x] P10-19 Chapter 9: how it is built
- [x] P10-20 Chapter 10: close
- [x] P10-21 Sound and the mix
- [x] P10-22 Captions
- [x] P10-23 Film README
- [x] P10-24 Review before render
- [x] P10-25 Render and verify
- [x] P10-26 Record narration spend against the budget
- [x] P10-27 Delivery and Phase 10 end
- [x] R1-01 Rule 7: the named-editor test moves into policy.ts, and the constraint catches a laundered role literal
- [x] R1-02 Layering: server fragments import sp/lib only, and the layering constraints point at sp/components/
- [x] R1-03 Paging tests: continuation header room, widows on later splits, exact-fit remainder
- [x] R1-04 Links test: control characters are refused
- [x] R1-05 Print: one paper-sized block per computed page, as SPEC 6.5 says
- [x] R1-06 Republish and smoke-check after the round-1 fixes
- [x] R2-01 Delivery: record the rendered film, upload it privately, and correct the Phase 10 manual checks

## Log

(one entry per task, appended by implement)

### P0-01 — 7744bc5

All starter files, platform docs and .spacefast/space.json present. npm ci (lockfile already tracked). SPEC 7 commands green on untouched starter.
.gitignore already covered every listed line: unchanged.
CRON_KEY: ABSENT (human) (.flight/env missing).
Versions: node v24.11.1, npm 11.21.3, sf 0.15.1, Playwright 1.65.2, Chromium cached.
ELEVENLABS_API_KEY not set; hyperframes not installed; marginalia docs absent; sextant-video present.
Session: exit 0, signedIn true, Space returns 404 (nothing published).
Recorded in docs/flight-env.md.

### P0-02 — e800386

config.ts: every SPEC 5 key plus fonts.sizesPt, admin.countDays, orgDefaults.generalAccess, docDefaults (paper, orientation, marginMil, footerKind, firstPageDifferent, bodyFont, bodySizePt, lineHeight). Imports nothing; starter labels.product kept. Literal defaults typed `as const`.
types.ts: OrgRole, MemberStatus, DocRole, GrantRole, Access, Actor, DocFacts, Caps.
errors.ts: Forbidden/NotFound/Invalid/Conflict extend Error with readonly kind (class name) and code (digest recipe: forbidden, not_found, invalid_input; Conflict.code is the conflict code). new Invalid(codes, message?) copies codes; new Conflict(code, detail|null, message?). Also exports type ConflictDetail.
Tests: tests/lib/config.test.ts (4 named + product), tests/lib/errors.test.ts (3).

### P0-03 — 5b6c532

sp/platform/clock.ts exports nowMs() and nowSec(); client/platform/clock.ts exports nowMs().
client/main.ts exports mount(root) (sets data-nebula-ready="1"), mounts every [data-nebula-mount] on DOMContentLoaded (or immediately if already loaded).
tools/build-client.mjs: esbuild IIFE bundle to dist/client/nebula-editor.js + nebula-editor.css (empty file written if absent). Script build:client added.
No client/tsconfig.json: root tsconfig already covers client/ with DOM libs. esbuild already a devDependency; lockfile unchanged.

### P0-04 — 134c63e

tools/harness/index.html (#nebula-root data-nebula-mount="editor", loads harness.js and ../client/nebula-editor.css), harness.ts (imports mount from client/main.ts, sets window.nebulaHarness.mounted), serve.mjs (serves dist/ on 127.0.0.1, --port or ephemeral, prints URL, --check fetches /harness/index.html; exports startServer(port) -> {server,url}).
build-client.mjs builds dist/harness/harness.js and copies index.html.
Note: harness bundle includes client/main.ts, which also auto-mounts; mount must stay idempotent.

### P0-05 — 693dc18

tests/rules/rules.test.ts with the 6 named tests; each proven red against a scratch violation, then scratch removed.
Exported-function detection: `export (async) function f` and `export const f = (...) =>` / `function`. Test must contain `f(` (not preceded by a dot or identifier char).
Audit rule: body between `export ... admin*|manage*|share*|transfer*` and the next `export` must contain `audit.record(`.
Trailer rule: merge-base with main (then origin/main); flags Co-authored-by, "Generated with", claude.ai code/chat/share URLs. NOTE for every later commit: never write those strings in a commit message, even when describing them.
No vitest.config.ts: default include already covers tests/rules/. tests/rules is not in tsconfig include (lint covers it).

### P0-06 — 6b39a5d

Decision (b): bundle is a static file under public/, loaded with metadata.scripts [{src, strategy:"defer"}] and CSS with metadata.links [{rel:"stylesheet", href}]; it calls sp/actions query/mutation exports through the abilities endpoint /wp-json/wp-abilities/v1/abilities/nebula-docs/<kebab-name>/run (mutation: POST JSON {"input":{...}}; query: GET ?input[k]=v, values arrive as strings). X-WP-Nonce from a bound form's hidden _wpnonce. No sp/app/editor-mount.tsx, no /api/doc routes.
Errors: HttpError(409,"stale",msg) -> 409 {"code":"sp_stale",message,data:{status,title}} (sp_ prefix). Conflict detail does not survive.
Rate limit: 31st mutation call in a minute -> 429 HTML page, no Retry-After.
(a) refused by sf check: client/ outside sp/ (F1210); bundle copy under sp/ -> "document isn't defined". Components cannot render <script>.
JSON routes need X-WP-Nonce (401 without), then work; Origin == "https://"+host.
dist/ is gitignored so never published: bundle must be copied under public/ (S7).
Publishes: v1 (spike), v2 (cleanup, live). Table spike1Blobs kept. docs/publish-log.md started.
Session: available (operator user id 2).

### P0-07 — ae5d48f

Save protocol: single (one mutation carries the whole body). f.text() and the abilities save path carried 64 KB..16 MB ASCII intact (2 MB save ~1 s, read ~0.4 s); no limit reached. Server .length/.slice equal browser's for ASCII (runtime even counts UTF-16 units for non-ASCII).
Atomicity: a mutation's writes roll back on throw (2 writes + throw -> 0 rows). Flip-last kept anyway (SPEC 6.2).
Body still chunked at body.chunkChars per SPEC 5.
Platform lesson: table and action export names share one namespace (sf check F1221 "names two things").
Publishes v3 (spike) and v4 (cleanup, live). Tables spike2Texts, spike2Atomic kept.

### P0-08 — 3028f4e

Image recipe: storage. Server bucket API is read-only: get(id) (meta + signed url ~5 min), readText, readBase64. Browser uploads: POST /wp-json/spacepress/v1/files/<bucket>, FormData field "file", X-WP-Nonce -> 201 {data:{id,mime,size,ownerId,url,...}}; wrong type -> 422. Then a mutation attaches the file id (check ownerId == signed-in user id, mime, size, doc.edit). images.storageRef = bucket file id as text.
Routes cannot return raw bytes (string body is UTF-8 encoded; Response body must be string; atob unavailable). /api/img/[id]/ = GET route, check access, 302 to meta.url. GET routes need no nonce.
image.maxBytes stays 5000000.
Interpretation: files() needs a numeric maxBytes; sp/schema.ts now imports ./lib/config (constraint tunable-keys forbids the literal). CLAUDE.md says schema imports only spacepress: reviewer note.
Publishes v5, v6 (spike), v7 (cleanup, live). Kept: bucket spike3Images, table spike3Chunks.

### P0-09 — 9cba854

Static recipe: public/ is served from "/". tools/build-client.mjs now copies dist/client/* (no .map) to public/nebula/ (cleared first); URL prefix /nebula/. public/nebula/ added to .gitignore (sf publish still ships ignored files under public/ — observed).
Served: .js text/javascript, .woff2 font/woff2, 30 MB .bin whole (687 ms), all "private, no-store" + ETag; .wasm as application/octet-stream with max-age=31536000 -> use WebAssembly.instantiate(arrayBuffer), not instantiateStreaming. new Worker("/nebula/x.js") works; FontFace from same-origin woff2 loads.
No route fallback needed (routes cannot return binary anyway, S3).
Publishes v8 (probes), v9 (cleanup + real build, live).

### P0-10 — b094afb

Converter choice: pandoc. Install pandoc-wasm@1.1.0 (pandoc 3.10, GPL-2.0-or-later; dep @bjorn3/browser_wasi_shim ^0.4.2, "MIT OR Apache-2.0" -> licenses tool must accept SPDX OR).
Use createPandocInstance(bytes) from pandoc-wasm/src/core.js in a module worker; never src/index.browser.js (imports .wasm). convert(options{from,to,input-files,output-file}, stdin, files{name:Blob}) -> {stdout, files}.
pandoc.wasm 58.6 MB, served uncompressed (no content-encoding), max-age 1 year. Live: fetch 1.4 s, init 0.3 s, first conversion 2.3 s (1.4 s cached); each conversion ~0.2 s. Peak renderer ~390 MB.
Round trip kept h1, nested ul, table+th, footnote.
Publishes v10 (probe), v11 (cleanup, live). package.json/lockfile unchanged.

### P0-11 — 3b06ca2

Chromium printed exactly 3 pages for Letter (612x792pt) and A4 (595x842pt), each page's first/last words its own. Print recipe: @page { size: <paper> <orientation>; margin: 0 }, html/body margin 0, page blocks of exact paper size, border-box, overflow hidden, break-after: page, last block break-after: auto (else blank extra page).
Fidelity test: page.emulateMedia({media:"print"}); page.pdf({preferCSSPageSize:true, printBackground:true}); text per page via pdfjs-dist@6.5.438 (legacy/build/pdf.mjs, getTextContent items joined, whitespace collapsed). Add pdfjs-dist as devDependency in the fidelity task.
Firefox: not measurable here (headless Firefox has no page.pdf) -> fallback notice "For exact pages, print from a Chromium-based browser".
No publish; spike5 files and scratch deps removed.

### P0-12 — 8bbe9b8

compiler-mem (CLI 0.15.1): can + factsFor + 14 stub modules (42 can call sites) = 6 MB; with Sextant's expensive `return isAdmin(a) && s.x` = 7 MB; + 200 KB literal module = 9 MB; 2 MB literal = 30 MB. Hosted build accepted the 200 KB tree (v12, page rendered); v13 cleanup live.
Policy shape: verbatim can/effectiveRole/rank/roleOfRank/isAdmin/docSubject/capsFor skeleton in docs/spikes/6-compiler-memory.md (plain ifs, no &&/||/?: on return lines). Subject = PLAN flat record. factsFor in sp/data/documents.ts.
Large literals: affordable; demoContent.ts may hold bodies as plain string literals.
Note: tool verified to measure the one TypedPress wasm instance.

### P0-13 — 6e45eec

Pagination engine: own-line. Gap inside a paragraph: one Decoration.widget(0, side -1) holding per break a zero-width float spacer (float left, clear both, width 0, margin-top = used_k) then a full-width float breaker (clear both, height = textH - used_k + bottom margin + gap + top margin; holds footer, gap, next header). Lines overlapping the breaker are pushed below by the browser. A full-width float with margin-top pushes ALL text (margin box excludes lines) -> offset must be on the zero-width float.
Measure in raw layout: hide the widget with a class, Range.getClientRects per text node, merge per line.
Print: hide gaps so each page = paper height; @page margin 0; `* { orphans: 1; widows: 1 }` (Chromium print defaults 2 moved lone lines and broke fidelity).
Results: own-line 63/63 pages match PDF first/last 8 words; repaginate 6.2 ms median. pagination-plus 3.1.0 (MIT) fails fidelity, uses innerHTML, takes no external breaks. community-pages needs React: not tried.
Tiptap 3.35.2 MIT. package.json/lockfile unchanged.

### P0-14 — 89f8004

docs/spikes/README.md written: 8 spike sections (decision + confirms/extends/replaces vs Sextant), verbatim recipe sections (Transport recipe, Mount recipe, Session in tests, Save protocol, Atomicity, Image recipe, Static recipe, Converter choice, Print recipe, Policy shape, Large literals, Pagination engine), "Carried over from Sextant" (identity, pages, redirect, render writes, cron, schema builders, mutation options, forms, errors, clock, language subset, sf check scope, additive schema, emptying tables, film hosting), "Spike tables" (spike1Blobs, spike2Texts, spike2Atomic, spike3Chunks, bucket spike3Images).
Sextant's "Space refuses every schema" marked replaced (this Space accepted v1..v13).

### P0-15 — 5fdf8cc

Verdict: GO. Transport (b) static bundle + abilities endpoint with X-WP-Nonce; save protocol single.

### P0-16 — 8a20586

Measurement: body.maxBytes before 2000000 / measured >=16 MB intact (S2 single) / after 2000000. image.maxBytes before 5000000 / measured recipe storage (S3) / after 5000000.
Values unchanged; config.ts comments note the tuning; docs/tuning.md created (table key, before, measured, after, why).

### P0-17 — 53d3438

docs/manual-checks.md created with section "Phase 0" (read digest + gate; confirm spike tables incl. bucket spike3Images). Push: origin build/2026-12-10 at 53d3438.
Manual check: NOT VERIFIED (human)

### P1-01 — eebf72e

All tables in sp/schema.ts, deny-all: org, accounts (userId unique), members, folders, documents, bodyChunks (unique bodyKey+seq), snapshots (+wordCount), grants (unique triple), threads, comments, images, stars, opens, notifications (unique memberId+dedupeKey, +folderId), audit; plus private file bucket imageFiles (storage recipe; no imageChunks).
IMPORTANT: comments column is `removedAt` (not deletedAt): platform reserves deletedAt/deletedBy/deletedGroup/_live for softDelete (F3001).
Schema imports ./lib/config for defaults (docDefaults, orgDefaults.generalAccess, body.schemaVersion, image.maxBytes). New docs default rev 1, bodyKey "".
Optional columns read back as T|null. compiler-mem 8 MB.

### P1-02 — 125b540

sp/lib/policy.ts: roleRank(DocRole|Access) none0<viewer1<commenter2<editor3<owner4; isActive, isAdmin (orgRole only), isGuest (orgRole only), isPendingStatus, isDeactivatedStatus, isActiveAdmin(orgRole,status), grantsAccess, effectiveRole, roleLabel ("Owner","Can edit","Can comment","Can view"), accessLabel ("No access",...), orgRoleLabel, statusLabel.
Tests: tests/lib/policy.test.ts (18). compiler-mem 8 MB.

### P1-03 — 3dd8ee0

policy.ts: type Action (25), type Subject (flat), builders orgSubject(), docSubject(facts), authoredSubject(facts, authorId), folderSubject(ownerId, grants) (copies grants), demoSubject(isDemo); can(actor, action, subject) plain ifs; capsFor(actor, facts).
Order in can: inactive->false; org actions; folder actions (folderOwnerId/folderGrants); doc null->false; list_meta(admin), transfer/restore_trash (owner|admin), delete (owner); trashed->false; then role ranks.
Tests: 406 in tests/lib/policy.test.ts (375-cell table vs independent oracle). compiler-mem 8 MB (policy not yet reachable from a page).

### P1-04 — b49ad0c

sp/lib/validate.ts: validateBody (too_large, not_ascii, bad_envelope), validateTitle/FolderName/DisplayName/Comment (empty, too_long), validateJoinCode(code,min,max) (too_short, too_long), validateHeaderText (too_long), validateAnchor (bad_block, bad_range, quote_too_long), validateRev (bad_rev), validateFooterKind (bad_footer). type AnchorInput.
COMPILER LESSONS (sf check): string.charCodeAt is refused (F4001) -> compare charAt(i) > "~"; avoid RegExp in sp/lib (used char-set walk); object literals passed to typed params need explicit type annotations (`as const` ignored: literal fields widen to string).
Probed by compiling validate+policy from a temporary page (removed): ok, 8 MB.
Tests: 37.

### P1-05 — 0b9d3ba

sp/data/audit.ts: record(actorId, action, targetKind, targetId, detail, nowMs) -> id; listRecent(actor, page) (org.manage, createdAt desc, id desc, pageSize); countSince(actor, action, sinceSec). Import as `import * as audit from "./audit"` (namespace import compiles).
sp/data/org.ts: find() (no actor), setup(userId, orgName, displayName, joinCode, nowMs) -> {orgId, memberId} (Conflict already_set_up; Invalid codes prefixed org_/name_/code_), adminSetJoinCode, adminSetDefaultAccess (each audit.record).
COMPILER LESSON: values read from config (e.g. config.orgDefaults.generalAccess) are typed `string` by the server compiler even with annotations; writing them to a select column needs a typed lookup (asAccess loop over a typed array).
db.system.<t>.list orderBy with two keys works; count({}) works.

### P1-06 — aad472b

sp/data/accounts.ts: findByUserId(userId) -> null | {memberId, actingAsMemberId, home: MemberRow, acting: MemberRow|null}; type MemberRow {id, displayName, orgRole, status, isDemo}.
sp/data/members.ts: createPending(userId, displayName, joinCode, nowMs) -> {memberId} (Conflict already_joined/not_set_up; Invalid name_<code>, code_wrong; pending stored as guest; audit member.join); get(actor, id) -> Person (active actor); listPeople(actor, page) -> {people, total} (org.manage, all statuses, name lc then id, pageSize); listActive(actor) (member.read_list). Person has ownedDocs (non-trashed).
compiler-mem 9 MB.

### P1-07 — 9315e94

policy.ts: wouldLeaveNoAdmin(people, changedId, nextRole, nextStatus), type PersonState. 4 tests.
members.ts: adminApprove(actor, memberId, orgRole member|guest, nowMs) (pending only), adminSetRole, adminDeactivate, adminReactivate — each org.manage + audit.record; Invalid last_admin / not_pending / bad_role / already_deactivated / not_deactivated. startActingAs(home, targetMemberId, nowMs) (can demo.act_as demoSubject(target.isDemo); sets accounts.actingAsMemberId; audit member.act_as), stopActingAs(home, nowMs) (clears; audit member.act_as_stop; no-op if not acting). accounts.memberId never written.

### P1-08 — 504149c

sp/platform/actor.ts (all async): homeActor(ctx), optionalActor(ctx), requireActor(ctx) (Forbidden sign_in/inactive), visitor(ctx) -> {kind: anonymous|unjoined|waiting|off|ok, userId, name, actor, actingName}. Types HasUser {user:{id,name}|null}, Visitor, VisitorKind. Pass whole page props / ctx.
View as applies only if acting.isDemo and can(home, demo.act_as, demoSubject(true)). waiting/off return home actor.

### P1-09 — b7f37bb

sp/actions/guard.ts: toHttpError(e): never (Forbidden 403 forbidden, NotFound 404 not_found, Invalid 422 invalid_input with message = codes joined by ",", Conflict 409 code=e.code, message = JSON {text, headRev, editorName} when detail else text; else 500); idFrom(v) (Invalid bad_id), orgRoleFrom(s), accessFrom(s).
Pattern: mutation({access:"authenticated", rateLimit: config.rate.write}, async (ctx, input: {...}) => { try { ... } catch (e) { return toHttpError(e); } }).
org.ts: setupOrg{orgName,displayName,joinCode}, saveJoinCode{joinCode}, saveDefaultAccess{access}. members.ts: join{displayName,joinCode}, approveMember{memberId,orgRole}, setMemberRole{memberId,orgRole}, deactivateMember{memberId}, reactivateMember{memberId}, startViewAs{memberId}, stopViewAs (no input).
COMPILER: `throw e` refused even for HttpError; a mutation handler may take only ctx.

### P1-10 — b19a7f5

PLATFORM: JSX is refused in sp/ui/ (F1003). All server-rendered fragments live in sp/components/ (import sp/lib only). Every later task that names sp/ui/<x>.tsx must use sp/components/<x>.tsx.
JSX slot props must be typed JSX.Element (unknown refused).
sp/components: shell.tsx (LibraryShell{rail, title, actions?, children}, DocumentShell{bar: TopbarProps, children}, DocumentColumn), rail.tsx (Rail, Logo, RailProps; active keys home|shared|starred|trash|notifications|org|folder:<id>), topbar.tsx (Topbar: title h1, crumbs, docId, showHistory, showShare, backHref?, backLabel?, saveSlot?; #save-state span), notice.tsx (Notice{text, strong?, children}), roleText.tsx (RoleText, AccessText, OrgRoleText, StatusPill), actingBar.tsx (ActingBar{name, children=form}).
sp/data/shell.ts: railData(actor, nowMs) -> RailData {orgName, isAdmin, folders: RailFolder{id,name,depth}[], sharedCount, trashCount, unreadCount}.
layout.tsx: outer div has data-member-status (none|pending|active), data-acting-as, data-visitor, data-viewing-as; ActingBar with bound stopViewAs form "Return to your account".
app.css: tokens + classes (.button[.primary|.ghost|.danger], .library, .rail*, .topbar*, .document-column, .notice, .acting-bar, .pill, table.dense, .narrow/.landing/.not-found). not-found.tsx (h1 "Page not found", link /home/).

### P1-11 — 420cf15

Pages: / (anyone; visitor kind -> redirect /home/ | /setup/ | /join/, waiting page "Waiting for approval", off page "Account deactivated", landing with Sign in link), /setup/ (inputs #orgName #displayName #joinCode -> setupOrg; result -> "Nebula Docs is ready" + link /home/; notFound once org exists), /join/ (#joinCode #displayName -> join; result -> "Request sent"), /home/ (LibraryShell "Home", "No documents yet.").
Pattern: const state = useFormState(action); state.result / state.error.message (codes comma-joined -> sentences via local map).
redirect() inside page works at compile; app.css form.stack added. compiler-mem 10 MB.

### P1-12 — 48821eb

/admin/ and /admin/people/page/[n]/: data via sp/app/admin/load.ts adminData(ctx, page) -> AdminData|null (null -> notFound) and errorText(message); render sp/components/adminPage.tsx AdminPage{rail, people, meId, page, pages, joinCode, defaultAccess, peopleError, codeError, accessError, extra?: JSX.Element} which composes sp/components/peopleTable.tsx (PeopleTable rows tr[data-member-id], per-row forms: role select aria-label "Role for <name>" + Save; Approve with select aria-label "Approve <name> as" + button aria-label "Approve <name>"; Deactivate/Reactivate buttons aria-label "<Action> <name>") and OrgSettings (#joinCode -> saveJoinCode, #defaultAccess name=access -> saveDefaultAccess).
PLATFORM: page.tsx may export only default/metadata/access/etc (F3001) -> helpers in a sibling .ts; namespace-qualified types (ns.Type) unknown to compiler -> import types by name.
"extra" slot reserved for demo data / counts / recovery sections later.

### P1-13 — e5c5a34

docs/fixtures/demo-org.json: org (Tidewater Supply Co., join code tidewater-docs-2027-q1), people keys maya/ines/dev/renee/tomas/aiko/priya/wren/luis, folders planning, planning-2027 (name "2027", parent planning), policies, letters (owner maya), folderGrants (planning-2027: renee commenter), 10 documents keys plan, supplier-policy, checkout-review, lease-letter, staffing-memo, returns-handbook, board-update, carrier-notes, vendor-scorecard (isTemplate), holiday-cutoffs (trashedDaysAgo 4). Fields: grants[], homeRole, openThreads, resolvedThreads, editedDaysAgo, trashedDaysAgo.
Plan: generalAccess viewer, ines editor, dev commenter, priya viewer, homeRole editor; 3 open + 11 resolved threads.
tools/gen-demo.mjs -> sp/data/demoContent.ts (deterministic, ASCII): types DemoPerson, DemoFolder, DemoFolderGrant, DemoGrant, DemoDocument; consts DEMO_ORG_NAME, DEMO_JOIN_CODE, DEMO_PEOPLE, DEMO_FOLDERS, DEMO_FOLDER_GRANTS, DEMO_DOCUMENTS (explicit array types so the compiler keeps unions). Bodies to be added by P8-10.

### P1-14 — 4bb13db

sp/data/demo.ts: status(actor) -> {state: empty|partial|loaded, members: DemoMember[] in fixture order}; load(actor, nowMs) -> {complete, created} (org.manage; idempotent by display name among isDemo members; 1 audit row demo.load per run). sp/actions/demo.ts: loadDemo (no input). sp/components/demoSection.tsx: #demo-status text "Demo data: not loaded|partly loaded|loaded", button "Load demo data", per active demo member a form with button "View as <name>" (startViewAs, hidden memberId).
/admin/: if startViewAs result -> confirmation page (h1 "Viewing as a demo member", link /home/) before the 404 check. Demo folders/docs later extend demo.load (P8).

### P1-15 — efb80eb

tools/session.mjs: after the session check, opens /home/ with the saved state and prints "member: <data-visitor|unknown>" and "viewing-as: <data-viewing-as|none>" (also adds visitor/viewingAs to the JSON line). Reads [data-visitor] on the layout's outer element (not <body>). Exit codes unchanged.
Run: signedIn true, "member: unknown" (live v13 has starter layout), "viewing-as: none".

### P1-16 — 9d604c8

tools/lib/setup.mjs: completeSetup(page) -> fills #orgName (fixture org), keeps prefilled #displayName (or "Home Account"), #joinCode (fixture), submits, stills video/assets/captures/setup-before.png / setup-after.png; no-op when / doesn't lead to /setup/.
tools/walks/phase1.mjs steps: complete setup; /home/ one h1; /admin/ (you) row Admin/Active; save join code unchanged; Load demo data twice (count tr[data-member-id] equal, "Demo data: loaded", all fixture people present); View as Dev Okafor (bar + /admin/ 404 or "Page not found"); Return to your account.

### P1-17 — c8c0ae9

Publish v14 activated (1 publish). Walk phase1: 7 passed, 0 failed. Live Space now set up: org Tidewater Supply Co., home account = first admin (Active), 9 demo members loaded (10 people). Setup stills saved (ignored dir). Session: member ok, viewing-as none.
publish-log appended.

### P1-18 — aa63523

docs/manual-checks.md "Phase 1" appended (first admin sign-in; second account joins/approved as guest/empty library; shells vs mock; View as and return). Push: origin build/2026-12-10 at aa63523.
Manual check: NOT VERIFIED (human)

### P2-01 — ce930e9

sp/lib/folders.ts: type FolderNode {id, parentId}; ancestors (nearest first, stops at missing parent / repeat), wouldCreateLoop, depthOf (root 1), validateMove(folders, childId, parentId|null, maxDepth) codes missing_parent (alone) | loop, too_deep (counts subtree height). 11 tests.
COMPILER: no narrowing through while conditions; Map.get result needs an explicit typed local. Map/Set with type args compile fine.

### P2-02 — 3fa8e5d

sp/lib/library.ts: type LibraryDoc {id, title, updatedAt, ownerId, ownerName, folderId, location, role: DocRole, openThreads, starred, trashedAt, sizeBytes}; orderDocs(rows: LibraryDoc[], "edited"|"title") (copy); emptyBody(schemaVersion); bodyKeyFor(docId, rev) -> "d<id>r<rev>".
sp/lib/trash.ts: purgeDue(nowMs, trashedAt sec, keepDays), daysLeft (ceil, >=0).
Tests: library 5, trash 4.

### P2-03 — 7dd6b37

sp/data/folders.ts: create(actor, name, parentId|null, nowMs) -> {id}; rename(actor, id, name); move(actor, id, parentId|null); trash(actor, id, nowMs) (subtree folders + their docs); get(actor, id) -> FolderView {id, name, parentId, ownerId, crumbs: Crumb[] root first incl self, canManage}; listOwned(actor) -> FolderTreeItem {id, name, depth} DFS name order; listChildren(actor, id) -> FolderRow[].
Exported helpers for documents: allFolders(), nodesOf(rows), folderGrantMap(memberId) -> Map<folderId, GrantRole>, grantsAlong(rows, grants, folderId) -> GrantRole[] nearest first (folder itself first).
Trashed folders read as NotFound. Invalid codes from validateFolderName / validateMove passed through unprefixed.

### P2-04 — 1a06648

sp/data/documents.ts: type DocRow (all columns), Loaded {facts, row}, DocMeta {id, title, folderId, crumbs, ownerId, ownerName, rev, caps, trashed}. factsFor(actor, id) -> Loaded (NotFound if missing); loadFor(actor, id, action in doc.read|edit|trash|share|history|comment) (NotFound if can't read & can't act, else Forbidden); factsFromRow(row, docGrant, folders, folderGrants); docGrantFor(memberId, docId); getRow(id); memberName(id).
create(actor, title, folderId|null, nowMs) -> {id} (doc.create; folder.manage on folder; org default access; rev 1; chunk seq 0 emptyBody under bodyKeyFor(id,1); "Untitled document"); rename(actor, id, title, nowMs) (doc.edit); move(actor, id, folderId|null, nowMs) (doc.trash + folder.manage); meta(actor, id).
Select defaults (paper etc.) come from schema defaults (config values are typed string by compiler).

### P2-05 — 4cd2129

SIGNATURE CHANGE: documents.factsFor(actor, id, nowMs), loadFor(actor, id, action, nowMs) (actions now also doc.restore_trash|doc.delete|doc.transfer), meta(actor, id, nowMs). isGone(row, nowMs) (purgeDue).
documents.trash(actor, id, nowMs) (doc.trash; clears lock), restoreFromTrash(actor, id, nowMs) (doc.restore_trash; folder trashed/missing -> root; audit doc.restore_trash when not owner), deleteForever(actor, id, nowMs) (doc.delete; Invalid not_trashed), removeEverything(row) (chunks head+snapshots, snapshots, grants, threads+comments, stars, opens, image rows, notifications, doc) for cron reuse.
sp/data/stars.ts: star/unstar(actor, docId, nowMs) (doc.read; idempotent), isStarred(actor, docId), recordOpen(actor, docId, nowMs) (read-first upsert; render-safe).

### P2-06 — f48eac9

documents.ts lists: types ListRow {id, title, location ("Home" | folder path | "Shared with me"), ownerName ("You" for self), access (roleLabel), role, openThreads, updatedAt, starred, daysLeft}, ListPage {rows, page, pages, total}.
listHome(actor, page, nowMs) (owned + opened, edited order), listRecent(actor, nowMs) -> ListRow[] (5, open order), listFolder(actor, folderId, page, nowMs) (title order; page must check folder via folders.get first), listShared(actor, page, nowMs) (all non-owned untrashed filtered by can doc.read), listStarred, listTrash (owner's trashed, daysLeft), railCounts(actor, nowMs) -> {shared, trash}.
db `where: { id: { in: ids } }` and `{ ne: x }` compile; guard empty `in` lists.

### P2-07 — 8f2fe82

sp/actions/folders.ts: createFolder{name, parentId}, renameFolder{folderId, name}, moveFolder{folderId, parentId}, trashFolder{folderId}. sp/actions/documents.ts: renameDocument{documentId, title}, moveDocument{documentId, folderId}, trashDocument{documentId}, restoreDocument{documentId}, deleteDocumentForever{documentId}, starDocument{documentId}, unstarDocument{documentId}. Empty or "0" parent/folder = top level. compiler-mem 15 MB.

### P2-08 — 5f446e1

/home/ and /home/page/[n]/ (n>=2) via sp/app/home/load.ts homeData(ctx, page) and helpers rowItems(actor, ListRow[], now) -> DocRowItem[], folderChoices(actor) -> FolderChoice[]; render sp/components/homeView.tsx HomeView (also exports LibraryControls{folderError, parentId}: #title-filter, #import-docx (disabled), "New folder" details form -> createFolder).
sp/components: docTable.tsx DocTable{label, rows, folders, total, page, pages, pathBase, empty} (#list-count line, pager); docRow.tsx DocRow tr[data-doc-id][data-title] with details "More" (Rename form name=title, Move form select name=folderId, Star/Unstar, "Move to trash"); thumbs.tsx RecentSheets (a.thumb[data-doc-id]); when.ts editedLabel(atSec, nowMs) (Today/Yesterday/"Dec 4"[, year], UTC).
Library wrapper div.library-body[data-nebula-mount="library"]. Pages load /nebula/nebula-editor.js + css via metadata.

### P2-09 — afbdbea

/folder/[id]/ (load.ts folderData(ctx, id) -> FolderData|null; sp/components/folderView.tsx FolderView: breadcrumb nav "Home / ...", subfolders list, DocTable "Documents" (single page), controls #title-filter, "New document" -> /d/new/<id>/, "New folder", owner "Folder" details with Rename/Move into/Move to trash; trash result -> redirect /home/).
/d/new/ and /d/new/[folderId]/ create during GET render then redirect to /d/<id>/ (unauthorized -> 404).
/d/[id]/: DocumentShell (title h1, crumbs names, History/Share by caps), text "The editor arrives in the next phase.", stars.recordOpen; trashed/unreadable -> 404.
COMPILER: a JSX prop named `children` must be JSX-typed.

### P2-10 — 71854b8

/shared/ (h1 "Shared with me"), /starred/ ("Starred"), /trash/ ("Trash") via sp/app/shared/load.ts (sharedData, starredData, trashData) and sp/components/listView.tsx (ListView, TrashView: rows tr[data-doc-id], "N days left", Restore button aria "Restore <title>", details summary "Delete forever" -> form "Yes, delete forever"). Empty states: "Nothing has been shared with you yet.", "Star a document to keep it here.", "The trash is empty."
railData now: folders from listOwned (depth), sharedCount/trashCount from documents.railCounts. unreadCount still 0 (P6-12). compiler-mem 25 MB.

### P2-11 — 244900d

client/lib/titleFilter.ts matchesTitle(title, needle) (4 tests). client/ui/libraryFilter.ts mountLibraryFilter(root): finds input[aria-label="Filter by title"] in document, hides [data-title] rows in root, #filter-status role=status "N of M shown". client/main.ts mount(root) dispatches on data-nebula-mount ("library" -> filter), idempotent via data-nebula-ready.

### P2-12 — 94c7ac2

tools/lib/sandbox.mjs: SANDBOX "Flight sandbox", ensureSandbox(page) -> id (rail link or creates via /home/ New folder), createSubfolder(page, parentId, name) -> id, trashFolder(page, folderId).
tools/walks/phase2.mjs: list routes 200 + one h1; create doc via /d/new/<sandbox>/; rename/star via row More; subfolder + move; depth chain to maxDepth then move a stray folder in -> "Folders can be nested only so deep."; trash/restore; /home/ filter by stamp; /d/987654321/ 404; tidy (trash doc + walk folders).
Note: folder page shows rename/move errors only (createFolder errors not shown there).

### P2-13 — cc1314e

Publish v15 activated (1 publish). Walk phase1 7/7, phase2 10/10. Walks are slow (phase2 ~5-8 min): run walks with output redirected to a file and run_in_background, never piped to tail. Sandbox folder "Flight sandbox" id 1 exists on the live Space.

### P2-14 — e0af3e8

docs/manual-checks.md "Phase 2" appended. Push: origin build/2026-12-10 at e0af3e8.
Manual check: NOT VERIFIED (human)

### P3-01 — 540aa33

Deps (prod): @tiptap/core, pm, starter-kit, extension-list (TaskList/TaskItem), extension-table, extension-image, extension-subscript, extension-superscript, extension-text-align (all ^3.35.2). Dev: @playwright/test 1.65.2.
tools/test-editor.mjs (npm run test:editor [playwright args]): build, ephemeral harness server, HARNESS_URL, npx playwright test -c tests/editor/playwright.config.ts (baseURL = HARNESS_URL; use page.goto("harness/index.html")).
tools/licenses.mjs: lockfile production packages; SPDX OR/AND handled.
build-client: minify, no sourcemaps. client/ui/editor.css imported by main.ts (-> nebula-editor.css).
vitest.config.ts added: excludes tests/editor/** (Playwright specs).

### P3-02 — 721fcf0

sp/lib/pagesetup.ts (imports nothing): types PageSetup, PageBox; pageBox(setup, dpi) (Letter 8500x11000, A4 8268x11693 mil; landscape swaps; Math.round(mil*dpi/1000); text = page - margins in px); validatePageSetup(setup, marginMinMil, textMinMil) codes margin_too_small, text_too_narrow, text_too_short. 8 tests.

### P3-03 — f98a629

sp/lib/types.ts adds FooterKind, DocSetup {page: PageSetup, headerText, footerKind, firstPageDifferent}, LockState, LockView {state, holderName}, Anchor, AnchorUpdate {threadId, start, end}, CommentView, ThreadView, Head {body, rev, title, caps, setup, lock, threads}, StaleDetail, VersionRow. Imports type PageSetup from ./pagesetup.

### P3-04 — 846d0b6

client/platform/server.ts: type Server {readHead, save(docId, body, baseRev, wordCount, anchors), acquireLock, heartbeat, breakLock, releaseLock, rename, createDocument(title, folderId), putImage(docId, mime, bytes), imageUrl}; class ServerError(status, code, message, codes=[], detail=null); getServer()/setServer(). Default rejects not_wired.
tools/harness/memoryServer.ts: createMemoryServer() -> MemoryServer (doc 1 "Harness document" empty body; caller "You"; failNext(method, code), setHead(docId, head), setLockHolder(docId, name|null) (also last editor), calls(), saved(docId), images); emptyHead(title).
harness.ts: setServer before mount; window.nebulaHarness {mounted, server, failNext, setHead, setLockHolder, calls, emptyHead, getServer}.
Specs use page.goto("harness/index.html") then waitForFunction(nebulaHarness.mounted).

### P3-05 — 638d1d9

client/editor/schema.ts: documentExtensions() = StarterKit(document/heading/lists/listItem/listKeymap/trailingNode off; link with safeHref) + NebulaHeading (levels 1-4, renders h{level+1} data-level) + NebulaDocument (doc: "title? block+", attrs bodyFont, bodySizePt) + Title (div[data-type=title]) + PageBreak (atom, div[data-type=page-break]) + Subscript + Superscript + BlockAttributes (global id -> data-id on BLOCK_TYPES; align -> data-align on TEXT_BLOCK_TYPES). Exports BLOCK_TYPES, TEXT_BLOCK_TYPES (extend these in P3-06/07).
client/editor/editor.ts createEditor(element, {content?, editable?}). client/lib/links.ts safeHref (4 tests).
main.ts mount(root) -> MountHandle {editor} (editor kind creates div.nebula-sheet host). harness: window.nebulaHarness.editor.
Added dependency @tiptap/extension-heading.

### P3-06 — 3e4cc81

Schema adds bulletList, orderedList, listItem, listKeymap (StarterKit), TaskList, TaskItem({nested:true}) (@tiptap/extension-list), Table({resizable:false}), TableRow, TableHeader, TableCell (@tiptap/extension-table); all in BLOCK_TYPES. 5 specs.
HARNESS LESSON: in Playwright, focus the editor by clicking an element (e.g. locator(".nebula-editor li").click()); editor.commands.focus() inside page.evaluate does not give keyboard focus.

### P3-07 — b7ed7d0

client/editor/footnotes.ts: FootnoteRef (inline atom noteId, sup.footnote-ref[data-note-id]), Footnotes (ol[data-type=footnotes]), Footnote (li[data-note-id], content paragraph+), FootnoteSync (appendTransaction keeps container in ref order; command insertFootnote()), Image base, newNoteId() (client clock + counter).
schema.ts: DocImage (attrs imageId, alt, widthPx; src from getServer().imageUrl), doc content "title? block+ footnotes?"; BLOCK_TYPES += image, footnotes, footnote. Schema complete (schemaVersion 1).
CSS counters number footnotes (editor.css).
Tests: 6 specs. HARNESS: history groups changes within ~500ms; tests that undo wait 700 ms between steps.

### P3-16 — 6b3ad2c

client/lib/ascii.ts: toAsciiJson(value) = JSON.stringify then every UTF-16 code unit > 0x7E written as lowercase \uXXXX (astral -> two surrogate escapes; 0x7F DEL escaped too). fromAsciiJson = JSON.parse. Key order = insertion order.
client/lib/words.ts: countWords(text) = count of /\S+/g matches (JS whitespace incl. NBSP).
Tests: tests/client/ascii.test.ts (7 named tests), tests/client/words.test.ts (4 named tests).
Interpretation: hex digits lowercase, fixed and tested ("é", "😀").

### P3-08 — a77b176

chunks.ts: splitBody(body, chunkChars): string[], joinBody(chunks: Chunk[]): string; exports type Chunk = { seq; body }. joinBody sorts a copy ascending by seq and requires seqs 0..n-1 exactly; a gap, duplicate, or first seq != 0 throws new Invalid(["chunk_gap"]) (err.code is "invalid_input", "chunk_gap" is in err.codes).
locks.ts: lockState(nowMs, lockMemberId|null, lockAt(sec), actorId, ttlMs): LockState ("free"|"mine"|"held"|"expired"), mayAcquire(state, canBreak). Expiry checked before ownership, so the actor's own stale lock is "expired".
Tests: tests/lib/chunks.test.ts (5 named), tests/lib/locks.test.ts (5 named); sizes from config.body.chunkChars / config.lock.ttlMs.
Note: tsconfig has noUncheckedIndexedAccess; use for-of rather than indexed access in core code.

### P3-17 — 1e2653b

client/lib/outline.ts: buildOutline(headings) -> OutlineRow[] {blockId,text,page,indent=level-minLevel}, input order kept. Exports types OutlineHeading, OutlineRow.
client/lib/find.ts: findAll(blocks, needle, matchCase) -> FindMatch[] {blockId,start,end}; order = block input order then start asc; non-overlapping (resume at end); empty needle -> [].
Interpretation: case folding is per character and length-preserving (a char whose lowercase changes length, e.g. U+0130, is kept), so offsets index the original text.
Tests: tests/client/outline.test.ts (4), tests/client/find.test.ts (5).

### P3-09 — 46e9b72

versions.ts: snapshotReason(nowMs, lastSnapshotAt(sec), lastEditedBy, savingMemberId, minIntervalMs): SnapshotReason ("none"|"interval"|"author_change"); pruneAuto(snaps: SnapRow[], keep): number[]. Exports types SnapshotReason, SnapRow.
Interpretation: lastEditedBy 0 = no previous editor (first save falls through to the interval check). Order is createdAt then id, higher id newer on ties; returned ids oldest first; input not mutated; negative keep treated as 0. Only kind "auto" is ever returned.
Tests: tests/lib/versions.test.ts (8 named), interval/keep from config.snapshot.minIntervalMs / keepAuto.

### P3-10 — eaca76f

sp/data/bodies.ts: readHead(actor, id, nowMs): Head (factsFor -> can(doc.read) else NotFound; body via readChunks(bodyKey); caps capsFor; setup setupOf(row); lock lockViewOf; threads [] until P6-06).
Exported for sp/data/ only: readChunks(bodyKey): string (orderBy seq asc, joinBody), writeChunks(bodyKey, body) (deleteChunks first, then one create per splitBody(config.body.chunkChars) slice in seq order), deleteChunks(bodyKey) (no-op on ""), setupOf(row): DocSetup, lockViewOf(actor, row, nowMs): LockView (holderName only for mine/held; expired reads as expired with "").
Interpretation: documents.ts still has its own private deleteChunks (outside this task's files).
Tests: none (platform-only; walked by P3-31).

### P3-11 — a685a0b

bodies.save(actor, id, body, baseRev, wordCount, anchors: AnchorUpdate[], nowMs): { rev }. Save protocol is single (digest), so no appendPart/commit.
Order: loadFor(doc.edit) (NotFound for non-readers) -> Invalid(codes) from validateBody/validateRev + bad_word_count + bad_anchor -> lockState must be mine else Conflict("no_lock", null) -> baseRev === rev else audit doc.conflict + Conflict("stale", {headRev, editorName}) -> writeChunks(bodyKeyFor(id, rev+1)) -> auto snapshot of the old key (old rev/size/words, authorId = lastEditedBy, createdAt now) or delete old chunks -> documents update last (lockAt and updatedAt = now; lastSnapshotAt only when snapped) -> audit doc.save "rev N".
Interpretation: old chunks are kept if any snapshot row of the doc already points at that bodyKey. Wrote `reason === "interval" || reason === "author_change"` because policy-literals-in-policy treats "none" as an access literal.
Reviewer note: per digest Atomicity a throw rolls back the mutation, so the doc.conflict audit row is lost when save runs inside a mutation; the action layer must record it after catching, if it is to persist.
Anchors are validated only; P6-07 applies them.

### P3-12 — 980cb27

documents.ts: acquireLock / heartbeat / releaseLock / breakLock (actor, id, nowMs): Promise<LockView>.
acquireLock: loadFor(doc.edit); mayAcquire(state,false) else returns current view (held + holderName), no error. heartbeat: loadFor(doc.read); refreshes lockAt only when mine and can(doc.edit). releaseLock: loadFor(doc.read); clears lockMemberId only when it is the actor (live or expired). breakLock: loadFor("lock.break") (owner), takes the lock regardless, audit "lock.break" with detail = previous holder's name.
loadFor's action union now includes "lock.break".
Interpretation: private lockView in documents.ts duplicates bodies.lockViewOf to avoid an import cycle (bodies imports documents).
Tests: none (platform-only; walked by P3-31).

### P3-18 — 62cbf5c

client/lib/blockId.ts: formatBlockId(seed,n) = base36(seed).padStart(8,"0")+base36(n).padStart(4,"0") (12-22 chars); isBlockId(v) = /^[a-z0-9]{8,32}$/.
client/platform/ids.ts: createIdSource() -> { next() }, seeded once from client clock.
client/editor/blockIds.ts: BlockIds extension (registered in createEditor after documentExtensions()); exports fillBlockIds(state, source). Fills missing/invalid ids and re-ids later duplicates (first holder in doc order keeps); transformPasted strips ids so pasted blocks always get new ones; onCreate fill uses addToHistory=false.
Tests: tests/client/blockId.test.ts (4), tests/editor/block-ids.spec.ts (7).
Interpretation: also edited tests/editor/schema-text.spec.ts (outside Files touched): its exact round-trip used id null, impossible once ids are filled; now uses valid ids.
HARNESS: Tiptap chain().focus() lands next animation frame; wait for view.hasFocus() before keyboard presses (helper focused() in block-ids.spec.ts).
Note: the footnotes container is recreated by FootnoteSync when note order changes, so its own id is not stable (notes keep theirs).

### P3-13 — b3176d5

Digest Image recipe (storage) overrides the task signature.
sp/data/images.ts: type ImageFileMeta {id, mime, size, ownerId, url}; put(actor, documentId, file: ImageFileMeta|null, uploaderUserId, nowMs): {imageId} (loadFor doc.edit; NotFound if file null; Forbidden unless file.ownerId === uploaderUserId; Invalid bad_type/too_large from config.image; images row storageRef = String(file.id)). get(actor, imageId, nowMs): {storageRef, mime} (image.read via factsFor, else NotFound).
sp/app/api/img/[id]/route.ts: access "authenticated", GET: requireActor -> images.get -> ctx.files.imageFiles.get(Number(storageRef)) -> 302 to meta.url, cache-control private, no-store; any failure 404.
Footgun: sf check refuses passing ctx.files.imageFiles as a function argument (F4001 "expects { get: a function }"), so bucket calls live in the handler (route / action), and the data layer gets metadata.
For P3-29: the imagePut action must read file = await ctx.files.imageFiles.get(fileId) and uploaderUserId = (await visitor(ctx)).userId, then call images.put.

### P3-14 — 61271ec

Transport is the abilities endpoint (digest), so no sp/app/api/doc/.
sp/actions/bodies.ts: docHead (query, {id: string}) -> bodies.readHead; docSave (rate.save, {id, body, baseRev, wordCount, anchors[{threadId,start,end}]}) -> bodies.save; docLockAcquire/docLockHeartbeat/docLockRelease/docLockBreak ({id}) -> documents.*Lock/heartbeat; docRename ({id, title}); docCreate ({title, folderId|null}). All mutations rate.write except docSave.
sp/actions/images.ts: imgPut ({documentId, fileId}) reads ctx.files.imageFiles.get(fileId) in the handler, maps it into ImageFileMeta, passes visitor(ctx).userId, calls images.put -> {imageId}.
Ability URLs (kebab): doc-head, doc-save, doc-lock-acquire, doc-lock-heartbeat, doc-lock-release, doc-lock-break, doc-rename, doc-create, img-put.
Footguns (sf check F4001): an optional array input must be read with `?? []` first; a type from a namespace import (images.ImageFileMeta) is "unknown type", so import the type by name.
For P3-30: the client's putImage(docId, mime, bytes) must upload to /wp-json/spacepress/v1/files/imageFiles first (multipart field "file"), then call img-put with the returned id. Errors: Invalid codes comma-joined in message; stale detail JSON {text, headRev, editorName} in message.

### P3-15 — 5281353

sp/app/d/[id]/page.tsx: metadata.scripts /nebula/nebula-editor.js (defer), links /nebula/nebula-editor.css; hidden nonce form `form[data-nebula-nonce]` bound to docLockHeartbeat (never submitted); mount div #nebula-root.editor-root with data-nebula-mount="editor", data-doc-id, data-caps (JSON of Caps), data-title. documents.meta errors / bad id / trashed -> notFound(); stars.recordOpen on render. No body inlined.
Interpretation: sp/ui/topbar.tsx is sp/components/topbar.tsx (sf check F1003: JSX only under sp/components/, decided in P1-10). The save-state span keeps id="save-state" and adds data-nebula-save-state="" and role="status", empty on the server.
Read-only is decided in the bundle from caps.edit + doc.head's lock (no server-side flag on the page).
app.css: .topbar-save, .editor-host (desk background), .editor-root (min-height 100vh minus bar).

### P3-19 — f049cf7

client/ui/frame.ts: buildFrame(root) -> Frame {frame,toolbar(role=toolbar "Formatting"),outline(nav 200px),desk(tabindex 0, "Document pages"),sheet,status(role=status)}; applyPageSetup(frame, setup) (width/padding/minHeight from pageBox); applyDocType(frame, font, sizePt) sets --nebula-doc-font/size/line; defaultPageSetup(); showStatusLine().
client/editor/editor.ts: bodyToContent(body), loadBody(editor, body) (addToHistory false, doc attrs via setDocAttribute; empty -> one paragraph).
client/main.ts mountEditor: frame + blank read-only editor sync, then readHead(data-doc-id) -> loadBody, pageBox, setEditable(caps.edit) with caps from data-caps (fallback head.caps); root.dataset.nebulaLoaded = "1" | "error". No data-doc-id (bare harness) -> blank editable sheet, no load.
Interpretation: editor created before the head arrives so harness.ts (copies handle.editor once) keeps working.
HARNESS: to load a specific head before mount, use an addInitScript setter on window.nebulaHarness (see openDoc in tests/editor/editor-core.spec.ts) and wait for data-nebula-loaded="1".
Tests: tests/editor/editor-core.spec.ts (7).

### P3-20 — e97540e

client/ui/controls.ts: icon(paths), button({label,icon?,text?,textClass?,toggle?,onPress}), select(label, options, onChange), separator(), menu(label, text, items[{label,checkable?,onPick}]) -> {root,trigger,list,items,open,close}; setPressed/setDisabled(aria-disabled)/setChecked.
client/ui/toolbar.ts: buildToolbar(element, editor) -> {element, zoomSlot, styleSelect, setVisible, refresh}; exports PARAGRAPH_STYLES, currentStyle(editor), applyStyle(editor, style). Roving tabindex over [Undo, Redo, style select, B, I, U, S, More formatting]; later controls must be added to the rove list in buildToolbar.
main.ts: toolbar built after the editor; hidden until load, visible iff caps.edit.
Interpretation: Undo/Redo use aria-disabled; Quote = setParagraph + wrapIn blockquote; Title only valid on first block; zoom slot is an empty span between separators.
Tests: tests/editor/toolbar-marks.spec.ts (12 incl. 7 per-mark tests).

### P3-21 — 5a61543

client/ui/dialog.ts: openDialog(title, fill(body), buttons[{label,primary?,onPress}]) -> {element, body, close, setMessage}; field(label, input). One dialog at a time; focus returns to the element focused at open.
client/ui/linkDialog.ts: openLinkDialog(editor); UNSAFE_LINK_MESSAGE. client/ui/tableMenu.ts: openTableDialog(editor) (1-20 rows/cols, header default on), buildTableMenu(editor) -> {menu, refresh} (hidden outside tables).
client/ui/toolbar.ts: adds Link (toggle), Align menu (exports ALIGNMENTS, setAlign), Bulleted/Numbered/Checklist toggles, Insert menu (Table, Footnote, Page break, Horizontal rule), Table menu; rove() now skips hidden controls and returns settle().
Interpretation: Image is not in Insert yet (P3-29 adds it). Edited tests/editor/toolbar-marks.spec.ts (outside Files touched): last visible control is now Insert.
HARNESS: after a menu pick that runs an editor command, wait for view.hasFocus() before clicking another menu: Tiptap's deferred focus otherwise steals focus and the new menu closes on focusout.
CSS footgun: ::after/::before generated text becomes part of a menu item's accessible name; use empty content.
Tests: tests/editor/toolbar-blocks.spec.ts (18 incl. per-case).

### P3-22 — 4411a3f

client/editor/docAttrs.ts: setBodyFont(editor, font), setBodySize(editor, pt) -> boolean; one undoable setDocAttribute transaction; refuse values not in config.fonts.document / config.fonts.sizesPt. Plain functions, not Tiptap commands (editor.ts not in files).
client/ui/toolbar.ts: Font and "Size in points" selects after Paragraph style, options from config only; synced from doc attrs in refresh(); Toolbar type gains fontSelect, sizeSelect; rove order now Undo, Redo, style, Font, Size, B, I, U, S, More, Link, Align, lists, Insert, Table.
Interpretation: sheet custom properties are updated by main.ts's transaction listener (covers undo), not by docAttrs itself. Edited tests/editor/toolbar-marks.spec.ts (outside Files touched) for the new arrow order.
Tests: tests/editor/font-size.spec.ts (5).

### P3-23 — 774e86d

client/lib/saveState.ts: nextSaveAt, retryDelay, saveLabel, type SaveState. client/ui/saveStatus.ts: bindSaveStatus(fallbackHost) -> (state, rev) => void (writes [data-nebula-save-state]; creates one in the status bar if the page has none).
client/editor/saver.ts: createSaver(editor, docId, startRev, {onState,onStale,onNoLock,onGiveUp}) -> {saveNow, resume, setBaseRev, baseRev, state, dirty, dispose}; bodyOf(editor). stale/no_lock hold the saver until resume(). main.ts: saver only when caps.edit; Mod+S on document.
Interpretation: "Saving" covers the idle wait and the flight; "Not saved" after any failure; retries timed by retryMs only (not the min interval); Mod+S bypasses idle/interval. No lock acquisition yet: real saves get no_lock until P3-26.
HARNESS: saving tests call setLockHolder(1, "You") in the init setter and wrap server.save to record start times; they run in real time with config.save values (~22 s for the spec).
Tests: tests/client/saveState.test.ts (4), tests/editor/saving.spec.ts (6).

### P3-24 — 0503b38

client/platform/draftBuffer.ts: putDraft, getDraft, clearDraft, listDrafts (newest first); types Draft, StoredDraft; IndexedDB "nebula-drafts"/"drafts" keyPath docId; failures resolve quietly.
client/editor/saver.ts: createSaver gains 5th param options {title?: () => string}; rAF-debounced putDraft on change; clearDraft after a save leaving nothing dirty.
client/ui/draftPrompt.ts: offerDraft(draft, {restore, discard}) (modal via dialog.ts). client/ui/draftNotice.ts: showDraftNotice(root), formatDraftTime(atMs).
main.ts: offerBufferedDraft after load (caps.edit only): equal-to-head drafts are cleared silently; restore = saver.setBaseRev(draft.baseRev) + loadBody(draft). Library mount also shows the draft notice.
Interpretation: notice styled inline (editor.css not in files); Escape on the prompt leaves draft and head untouched.
HARNESS: to put a library mount in the harness, append a [data-nebula-mount=library] element in the init setter; main's DOMContentLoaded mountAll picks it up. Saves without the lock fail no_lock, which keeps drafts in the buffer.
Tests: tests/editor/draft.spec.ts (6).

### P3-25 — 96079b9

client/editor/lock.ts: createLock(docId, {onMine, onHeld(name)}) -> {start, reacquire, takeOver, release, mine, dispose}; heartbeat (mine) or re-acquire (held) every config.lock.heartbeatMs after the last answer; pagehide -> releaseLock when mine.
client/ui/lockLine.ts: createLockLine(desk, sheet, onTakeOver) -> {show(name, canTakeOver), hide}; "<name> is editing. You can read and comment." + "Take over" (caps.breakLock only).
client/editor/saver.ts: options.reacquire; no_lock -> reacquire once + immediate retry; then onNoLock.
main.ts: startEditing(): lock first (editable + toolbar only while mine), saver, Mod+S, draft offer; data-nebula-loaded after the first lock answer.
HARNESS: page.clock.install() before goto works with the harness; page.clock.runFor(config.lock.heartbeatMs) drives heartbeats. Memory server's acquireLock grabs a free lock, so specs that never set a holder now save successfully.
Tests: tests/editor/lock.spec.ts (7).

### P3-26 — d825a6e

client/editor/toHtml.ts: documentToHtml(editor, title), htmlFileName(title). client/ui/conflictNotice.ts: showConflictNotice(desk, sheet, name, {reload, saveCopy}) -> NoticeHandle; noticeBox, noticeButton helpers. client/ui/failureNotice.ts: showFailureNotice(desk, sheet, onDownload), downloadFile(name, text, mime).
client/editor/saver.ts: Saver.reset(rev); saveAsCopy(editor, title) -> Promise<newId>.
Interpretation: main.ts (outside Files touched) wires onStale/onGiveUp: client/editor cannot import client/ui and main is the composition point. Stale -> read-only + alert; Reload -> readHead, loadBody, saver.reset, editable iff lock mine; draft buffer untouched. Failure notice persists until a later save succeeds.
HARNESS: page.exposeFunction is a clean way to observe server calls across a navigation (Save as a copy goes to /d/2/; the test fulfils that route).
Tests: tests/editor/conflict.spec.ts (7).

### P3-27 — 127471e

client/ui/outlineRail.ts: buildOutlineRail(nav, editor) -> {refresh, setPages(pageOf)}; rows are buttons .nebula-outline-row (aria-label "<text>, page <n>", aria-current="location" when chosen), indent 8 + 12*indent px inline.
client/ui/statusBar.ts: buildStatusBar(bar, editor) -> {page, words, paper, zoomSlot} slots (data-slot; empty ones hidden); wordLabel(n) ("2,418 words"); count rAF-coalesced.
main.ts: both built right after the toolbar.
Interpretation: title = level-1 outline entry; empty headings get no row; pages are 1 until P4-16 calls setPages. Key `zoom:` is refused by zoom-is-a-transform, hence zoomSlot.
Tests: tests/editor/outline.spec.ts (5).

### P3-28 — 4a05080

client/editor/findDecorations.ts: findPlugin(), findKey, findState(editor), matchesIn(doc, needle, matchCase), setNeedle, moveMatch (wraps), replaceCurrent, replaceAll (one transaction each).
client/ui/findPanel.ts: buildFindPanel(desk, editor) -> {open(withReplace), close}; registers the plugin via editor.registerPlugin; Mod+F / Mod+Shift+H on document; role="search" "Find and replace"; count role=status aria-live polite.
main.ts: buildFindPanel after the status bar.
Interpretation: plugin registered at runtime (editor.ts not in files); text blocks keyed by position; inline atoms are an object char so matches never span them; styling inline (editor.css not in files).
Tests: tests/editor/find.spec.ts (7).

### P3-29 — 15d1610

client/editor/imageView.ts: installImageView(editor) (adds `image` to view.props.nodeViews, keeping existing ones), textWidthOf(view). Node view: img src = getServer().imageUrl(id); selected -> slider "Image width" (arrows ±10, Home 32 px, End text width, drag commits on release) + textbox "Alt text".
client/ui/imageInsert.ts: refusal(file), insertImageFile(editor, docId, file, pos?), chooseImage(editor), docIdOf(editor), enableImages(editor) (node view + paste/drop plugin via registerPlugin).
client/ui/toolbar.ts: enableImages on build; Insert gains "Image" after Table.
tools/harness/memoryServer.ts: imageUrl cached per image; putImage enforces config.image.types/maxBytes.
Interpretation: runtime registration (editor.ts/schema.ts not in files); refusals in an "Image not added" dialog.
Tests: tests/editor/images.spec.ts (7).

### P3-30 — 7b52d15

client/platform/server.ts: realServer is the default (exported); abilities endpoint /wp-json/wp-abilities/v1/abilities/nebula-docs/<kebab>/run, nonce from form[data-nebula-nonce] input[name=_wpnonce]. Queries GET with input[k]=v; mutations POST {input}.
Exported errorFromResponse(status, text): 429 -> rate_limited; 409 stale -> detail parsed from JSON message {text, headRev, editorName}; 409 other -> its code; 422 -> code (invalid_input) + codes split from comma-joined message; 403 forbidden; 404 not_found; anything else and fetch failures -> network.
Save protocol single: one docSave call. releaseLock uses fetch keepalive:true (survives pagehide; sendBeacon cannot send the nonce header).
putImage: upload FormData "file" to /wp-json/spacepress/v1/files/imageFiles, read data.id, then imgPut {documentId, fileId}.
imageUrl /api/img/<id>/. Harness still setServer()s the memory server.
Tests: none new; test:editor 113 green.

### P3-31 — a1c4894

tools/walks/phase3.mjs: 8 steps (create+rename in sandbox; type Title/H1/paragraph/bulleted list/2x2 table, Mod+S, wait "Saved · version N"; reload and find text; footnote + canvas PNG via Insert > Image file chooser, reload, GET /api/img/<id>/ 200 image/*; stale via second page calling doc-head + doc-save in page.evaluate, first page types -> .nebula-conflict-notice, then Reload; third page types and closes after 400 ms -> .nebula-draft-notice on /home/ naming the doc, then Discard; View as Dev Okafor -> /d/<id>/ is 404; return to self).
Selectors: #nebula-root .ProseMirror, [data-nebula-save-state], combobox "Paragraph style", button "Bulleted list", menu "Insert", sup.footnote-ref, img[data-image-id].
Interpretation: title typed with the Title style AND document renamed via the folder row (unique name for the draft notice).
Not yet run live (P3-32).

### P3-32 — 5874f8a

Publishes: v16 (phase3 walk failed at image upload), v17 activated. 2 of 3 publishes used. compiler-mem 30 MB.
Bundle v17: 499,877 B raw, 158,758 B gzip. Walks on v17: phase1 7/7, phase2 10/10, phase3 8/8.
Fixes found by the walk (outside Files touched, per publish protocol): server.ts uploadImage reads {data:{id}} from /wp-json/spacepress/v1/files/imageFiles; toolbar.ts applyStyle("title") inserts an empty paragraph after the only block (schema "title? block+" made setNode fail silently). New harness test "Title applies to the only line of a new document".
Walk notes: after a stale save + Reload the draft stays buffered (SPEC: only a successful save clears it), so the next open offers "Unsaved text on this device" dialog; walk discards it.
Codebase note: spacepress files endpoint wraps its answer in {data: ...}; abilities endpoint does not.

### P3-33 — 742e8d8

docs/manual-checks.md: "Phase 3" section (3,000 words + table + image + two footnotes survive reload; second editor via View as sees the read-only line), each NOT VERIFIED (human).
Push: build/2026-12-10 pushed to origin (742e8d8).
Manual check: NOT VERIFIED (human)

### P4-01 — cbc4101

Deps: @fontsource/source-serif-4 ^5.3.2, @fontsource/geist ^5.3.1, @fontsource/geist-mono ^5.3.1 (OFL-1.1); dev pdfjs-dist 6.5.438 exact (pulls @napi-rs/canvas optional binaries). No pagination package (own-line).
Server gains saveSetup(docId, setup: DocSetup): Promise<void>; real impl -> mutation docSaveSetup {id, setup} (endpoint name doc-save-setup, P4-13 must export `docSaveSetup` taking {id, setup}).
memoryServer.saveSetup: validatePageSetup(page, config.page.marginMinMil, config.page.textMinMil) + validateHeaderText(headerText, config.limits.headerMax); refuses ServerError(422, "invalid_input", codes joined, codes); stores a copy, readHead returns it.
Tests: server.spec.ts +2. licenses.mjs: 50 production packages allowed.

### P4-02 — de01f34

client/lib/paging.ts: Measured, PageBreak (SPEC types), paginate(blocks, textHeightPx, footnoteHeights) and pageOf(breaks, blockId, line, order).
paginate: single pass with `used`; break block sets pendingBreak, recorded before the following block (trailing break adds nothing); a block not fitting moves whole unless the page is empty (used 0). heightOf: table -> sum(rowHeights), else sum(lineHeights), break 0. footnoteHeights unused (void).
pageOf: 1 + breaks at (index < block) or (same block and max(beforeLine, beforeRow) <= line); unknown block -> 1.
Tests: tests/client/paging.test.ts 10 cases (P4-03..05 extend the case table).

### P4-03 — d8756fc

paging.ts: MIN_LINES = 2 constant; paginate is now an index loop with startedHere (Map block index -> used before it, cleared per page) and a keepWithNext run look-back (keepRunStart). Text: fits -> place; else onThisPage = min(fit, n-2) >= 2 -> split (placeSplitting, may split repeatedly; later splits keep 2/2 when possible else page height); used==0 -> forced split at page height; else move whole (with the keepWithNext run if the run does not start the page). Non-text blocks: move whole, or overflow on an empty page (P4-04 adds tables/images).
Tests: +9 cases in "paginate splits text" (19 total in the file).
Interpretation: forced page-height split for a block on an empty page that cannot satisfy 2/2.

### P4-04 — d1de00c

paging.ts: tableCanStart(block, room, emptyPage) (header rows + first body row must fit, or empty page) and placeTable(block, room): splits between body rows, beforeRow = first body row on the new page, used starts at the header height after each break; oversized row placed alone (count 1). Images/unsplittables: move whole, or on an empty page take it (used > page height, so the next block moves).
Tests: +7 cases (26 in file).
Interpretation: headerRows >= rows.length -> treated as 0 header rows.

### P4-05 — 6587e70

paging.ts paginate: footnote-aware costs. span(block, from, to, hasNotes) sums unit heights + footnoteHeights["<blockId>:<k>"] + footnoteHeights.rule once per page (page state: used, notes); countFit is incremental. unitsOf: table rows, break none, else lineHeights (image key is "<id>:0"). Repeated header rows charge height only.
Keys read via hasOwnProperty lookup; record never iterated; non-number/<=0 -> 0.
Tests: +7 footnote cases (33 in file). For P4-08/P4-10: build footnoteHeights with keys "<blockId>:<line|row>" and "rule".

### P4-06 — f67f140

build-client.mjs: common esbuild option external ["fonts/*"]; FONT_FILES (8 latin woff2: Source Serif 4 400/400i/600/600i, Geist 400/500/600, Geist Mono 400) copied to dist/client/fonts -> public/nebula/fonts.
client/ui/fonts.css (imported by main.ts): @font-face font-display block, url("fonts/..."); pre/code -> "Geist Mono"; .nebula-sheet.nebula-fonts-pending {opacity: 0}.
client/platform/fonts.ts: fontsReady() loads each face then document.fonts.ready.
main.ts mountEditor: sheet pending until fontsReady; root data-nebula-fonts="1"; data-nebula-loaded ("1"/"error") now waits for fonts too.
app.css: Geist @font-face from /nebula/fonts/.
Codebase note: tiptap's focus() command is rAF-delayed; a font finishing mid-test made outline.spec's immediate hasFocus() check flaky, hence loaded waits for fonts. Use opacity (not visibility:hidden) to hide a focusable editor.
Tests: fonts.spec.ts (3). test:editor 119 green.

### P4-07 — b7719b8

client/editor/measure.ts: measureBlocks(view): Measurement {blocks, footnoteHeights, order}. Units start at line tops (merged Range.getClientRects of text nodes, skipping [data-paging]); unit height = next unit start - start (last: flow end = last leaf bottom + margin), divided by scale (view.dom rect width / offsetWidth), rounded 0.01 px. First leaf in a container starts at the container top. Kinds: textblocks -> text (title/heading keepWithNext), table -> table (rows = tr, headerRows = leading all-tableHeader rows), image AND horizontalRule -> image, pageBreak -> break (no units). footnotes container skipped; rule = first note top - container margin-box top; note height keyed "<blockId>:<unit index>" of the unit holding its sup.footnote-ref (summed).
[data-paging] elements are display:none during measuring (P4-08 must mark its widget with data-paging).
Block ids come from node.attrs.id (blockIds plugin rewrites ids given in setContent; tests read ids back). Fallback "pos-<n>" if missing.
Tests: measure.spec.ts injects an esbuild bundle of measure.ts (globalName nebulaMeasure).

### P4-08 — 25c1fb0

client/editor/pagination.ts: Extension `Pagination` (added in editor.ts), paginationKey state {breaks, count, decorations}; PAGE_SETUP_EVENT "nebula-page-setup"; setupOf(view) reads sheet data-page-setup; boxOf(view). Debounced (config.paging.debounceMs) run: raw layout (adds .nebula-measuring to view.dom, hides [data-paging]) -> measureBlocks -> paginate (with leading pseudo-block for space above first block) -> targets -> decorations: widget at 0 (div.nebula-paging[data-paging] with spacer/breaker floats) + node decoration tr.nebula-page-row --nebula-push for row breaks. drawPages: .nebula-pages layer boxes (.nebula-page, top = i*(h+gap)), sheet min-height, root data-page-count.
client/editor/pageReport.ts: installPageReport(view, source); window.nebulaDocs = {pageReport(), pageBreaks()}; words placed by layout y / pitch.
frame.ts: imports pages.css; .nebula-pages layer in sheet; applyPageSetup stores data-page-setup + dispatches event.
pages.css: sheet transparent, page boxes with edge/shadow, editor flow-root z-index 1, float classes, row push.
For P4-09/10: header/footer/footnotes can go in the breaker divs or the page layer; page k content top = (k-1)*(heightPx+gapPx) from editor top.
Interpretation: full re-measure + paginate each run (deterministic); table header repeat not drawn yet.
Tests: pages.spec.ts (8). test:editor 134 green.

### P4-09 — 8325295

client/editor/pageFurniture.ts: PAGE_SETUP_EVENT (moved here, re-exported by pagination.ts), Furniture type, furnitureOf(sheet) (sheet data-doc-setup JSON or config.docDefaults), setDocSetup(sheet, DocSetup) (writes data-page-setup + data-doc-setup, fires event), drawFurniture(pageEl, n, count, box, f): .nebula-page-header / .nebula-page-footer at round(margin/2 - 4) px, left/right = box margins; FOOTERS/ALIGN lookups by FooterKind.
pagination.ts drawPages draws furniture per page box.
pages.css: furniture Geist 11px/16px #5f646d.
NEEDS WIRING: main.ts should call setDocSetup(frame.sheet, head.setup) (P4-14 touches main.ts); until then defaults apply in the app.
Tests: furniture.spec.ts (7). test:editor 141 green.

### P4-10 — f3ff8c5

client/editor/footnotePlacement.ts: overlayOf(sheet) (.nebula-page-overlay, z-index 2, pointer-events none), footnotesDecoration(state, top) (node deco on the footnotes container: class nebula-notes-hidden|nebula-notes-editing by selection, --nebula-notes-top), drawFootnotes(view, overlay, box, pitch, count, rule): per page .nebula-page-notes slot > .nebula-page-notes-block (padding-top = measured rule, ::before 160px rule) > ol li clones with value=N; mousedown selects the note.
client/editor/tableHeaders.ts: HeaderRepeat {page, tableBlockId, headerRows, rowTop}; drawTableHeaders draws .nebula-repeat-header (cloned colgroup + header rows) at page*pitch + box.top and .nebula-row-mask strips (white/desk) from the pushed row to the next page's top margin.
pagination.ts: PagingState.notesTop = count*pitch - box.top; decorate returns {set, repeats}; row push = nextTop + header - rowTop; overlays drawn after dispatch.
NOTE for P4-18: pageReport still walks view.dom, so the hidden footnotes container's words land on the last page; the drawn notes (overlay) are not counted. Fidelity vs PDF must account for that (skip ol.footnotes, count overlay notes by page).
Tests: footnotes-pages.spec.ts (6). test:editor 147 green.

### P4-11 — 07ff2e6

client/ui/ruler.ts: buildRuler() (.nebula-ruler[aria-hidden] > .nebula-ruler-bar), drawRuler(ruler, setup): margin spans (box.left/right), .nebula-ruler-text with .nebula-ruler-tick per whole inch (dpi px) or cm (dpi/2.54 px), bar data-unit in|cm.
frame.ts: Frame.ruler; ruler is the desk's first child; applyPageSetup calls drawRuler.
pages.css: .nebula-desk padding-top 0; ruler sticky top 0, z-index 3, margin-bottom 20px; bar transform scale(var(--nebula-scale, 1)) origin top center (P4-12 zoom should set --nebula-scale on the desk or ruler).
Tests: ruler.spec.ts (5). test:editor 152 green.

### P4-12 — a39af34

client/lib/zoom.ts: fitWidthScale(desk, page, padding, steps=config.zoom.steps), twoPagesScale(desk, page, gap, padding, steps) -> fraction clamped to step range.
client/ui/zoomControl.ts: createZoomControl(editor) -> {select (aria-label "Zoom": steps %, "fit", "two"), set(value), state()}; ZOOM_EVENT "nebula-zoom" on desk (detail {label, scale}); desk.dataset.zoomLabel; sheet transform scale with origin 0 0 + margins sized to the scaled footprint (no wrapper: lockLine/notices insertBefore(sheet) in desk); --nebula-scale on desk. Two pages: adopted CSSStyleSheet rules on .nebula-two-pages (multicol column-height/column-wrap, off during .nebula-measuring), remap of .nebula-pages/.nebula-page-overlay children via MutationObserver (data-one-top/left, data-two-top).
toolbar.ts: zoom select in zoomSlot, in rove after Redo; statusBar.ts: .nebula-status-zoom label from the event.
Changed tests/editor/toolbar-marks.spec.ts (Zoom step in arrow-key order).
Known limitation: Two pages mode, footnote page assignment and pageReport use multicol positions.
Codebase note: Chromium 159 supports column-height + column-wrap (CSS multicol level 2).
Tests: zoom.test.ts (4), zoom.spec.ts (5). test:editor 157 green.

### P4-13 — b971cde

sp/lib/validate.ts: validatePaper(paper, orientation) -> bad_paper, bad_orientation.
sp/data/documents.ts: saveSetup(actor, id, setup: DocSetup, nowMs) -> {ok}: doc.edit via loadFor; codes from validatePaper, bad_margin (non-integer), validatePageSetup(config.page.marginMinMil/textMinMil), validateHeaderText(config.limits.headerMax), validateFooterKind -> Invalid; updates typed columns + updatedAt (rev unchanged); headerText trimmed.
sp/actions/bodies.ts: docSaveSetup mutation (rate.write) input {id, setup: {page{paper, orientation, margin*Mil}, headerText, footerKind, firstPageDifferent}} (matches client realServer.saveSetup -> doc-save-setup).
sp/app/d/[id]/setup/page.tsx: same shell/mount as /d/[id]/ plus data-open-panel="setup" (P4-14 reads it).
Tests: validate.test.ts +2.

### P4-14 — 03c3a7f

client/ui/setupPanel.ts: OPEN_PANEL_EVENT "nebula-open-panel" (bubbling, detail "setup"), formatMil, parseMil, paperLine(setup), buildSetupPanel({frame, docId, setup, canEdit}) -> {element, open, close, isOpen}: aside[aria-label="Page setup"] appended to the frame row after the desk; fields Paper (select letter/a4), Orientation (Portrait/Landscape aria-pressed), Top/Bottom/Left/Right, Header, Footer (select), checkbox "No header on the first page"; Export buttons data-export="print"|"docx" (disabled; P4-15/P7-07 enable+wire). change -> validate -> applyPageSetup + setDocSetup -> save via getServer().saveSetup after config.save.idleMs. Guides: sheet.nebula-guides + --nebula-guide-* vars.
main.ts: builds the panel on head load (applies head.setup incl. furniture); data-open-panel="setup" opens it.
toolbar.ts: "Page setup" button last in rove. statusBar.ts: .nebula-paper-line button (text from sheet data-page-setup, updates on PAGE_SETUP_EVENT) opens the panel.
Changed tests/editor/toolbar-marks.spec.ts (End -> Page setup). P4-15 adding Print to the toolbar will move End again.
Tests: setup-panel.spec.ts (8). test:editor 165 green.

### P4-15 — a648325

client/platform/print.ts: FIREFOX_NOTICE, enterPrintLayout(setup, sheet) -> restore fn, printDocument(setup, {notify?}) (fontsReady, fire nebula-page-setup + wait 2 debounce + 2 frames, enter layout, window.print(), restore on afterprint). Print layout: <style data-nebula-print> @page {size: letter|A4 <orientation>; margin: 0} + orphans/widows 1; html.nebula-printing; ancestors .nebula-print-path, siblings .nebula-print-hide; breakers -gap; page boxes/overlay pieces -index*gap; sheet height count*H; two-pages class + transform removed.
client/ui/print.css (imported by toolbar.ts): @media print rules for those classes; hides guides, ruler, panel, find panel, gap masks.
toolbar.ts: Print button (last in rove) + Mod+P; setupPanel.ts: "Print or save as PDF" wired (enabled), notifyThenContinue(text) dialog exported.
Changed tests/editor/toolbar-marks.spec.ts (End -> Print).
Codebase note: Playwright page.pdf() fires afterprint after rendering; tests stub window.print and read the layout before afterprint.
pdf text: pdfjs-dist/legacy/build/pdf.mjs getDocument({data}) in Node works without worker config.
Tests: print.spec.ts (5). test:editor 170 green.

### P4-16 — 10cd218

outlineRail.ts: pageOf from paginationKey state breaks + order of all block ids (pageOf from client/lib/paging); refresh on docChanged or paginationKey meta.
statusBar.ts: .nebula-status-page "Page X of Y" (X from selection head coords when focused, else desk top; pitch = boxOf(view).heightPx + gap; Y = plugin count); rAF-throttled updates on transaction/selection/focus/blur/desk scroll.
Tests: outline.spec.ts +3. test:editor 173 green.

### P4-17 — 3b4791d

tools/gen-fixtures.mjs fidelity -> docs/fixtures/fidelity/{plain-50,tables,footnotes,images,a4-750}.json + README.md. Format {setup: DocSetup (footerKind none), body: {schemaVersion 1, type doc, attrs {bodyFont, bodySizePt 11}, content}, images: [{imageId, mime, width, height, base64}]}. Seeded mulberry32; deterministic (git diff clean after regen).
Harness page counts: plain-50 50, tables 12, footnotes 17, images 15, a4-750 19.
For P4-18: load via setHead({...head, body: JSON.stringify(fx.body), setup: fx.setup}); images must be put in memory server first so imageIds 1..N match (putImage assigns sequential ids starting at 1 in a fresh harness).

### P4-18 — blocked

BLOCKED: Tried: tests/editor/fidelity.spec.ts as specified (pageReport vs pdfjs text per page; header/footer/page numbers/footnote markers ("1"/"1.") /footnote text/table header-row words excluded on both sides). Fixed what it found and committed those fixes in 4493aae (pageReport midpoint + skips ol.footnotes, print spacer gap fix, footnotes container hidden in print, tableWrapper overflow visible in print, harness loadFixture + ?fixture=, tests/editor/lib/pdfText.ts). Result: plain-50, footnotes, images, a4-750 pass; all five pass "identical at zoom 50 and 200". Fails: tables. PDF has an extra page after editor page 3: PDF page 4 holds only the repeated header row (Ember405 Amber406 Oasis407 thicket408), editor pages 4..12 appear on PDF pages 5..13 (page 4 first: editor "Pebble540 Marsh541 ..." | pdf "", page 5 first: editor "canyon652 ..." | pdf "Pebble540 ..."). The first row break in the table (page 2->3) prints correctly; the second (row 21, page 3->4) pushes the rest of the table one page further. Tried in print: (a) row push minus one gap (rows still moved whole), (b) break-before: page on the pushed row with padding = top margin + header, (c) break-after: page on the row before, (d) break-inside: auto on tr/td, (e) border-collapse separate. All give the same blank page. Removing the paging floats changes it, so the suspicion is Chrome's fragmentation of a table (a BFC that avoids floats) in a flow that contains the full-width breaker floats. Suggested fix: print tables without the float interaction (e.g. a print-only layout where each page is a block of the paper size with break-after: page, cloning the page's content), or push rows in screen with a mechanism that does not depend on rows straddling a fragmentainer. The spec file (uncommitted, reset) loads ?fixture=<name>, waits for nebulaLoaded and images, setTextSelection(1), settles, clicks Print (window.print stubbed), emulateMedia print, page.pdf({preferCSSPageSize:true, printBackground:true}), compares first/last eight words per page after filtering; timeout test.setTimeout(4*60*1000).

### P4-19 — 9c6046a

client/ui/thumbs.ts: mountThumbnails(root) (called on library mounts in main.ts): sequential after fontsReady; renderThumb: readHead -> hidden .nebula-thumb-work (fixed, visibility hidden) with .nebula-sheet (+ .nebula-pages), createEditor(editable false), loadBody, doc type vars, setDocSetup -> wait 3 debounce + 2 frames -> clone sheet into .thumb-sheet as .nebula-thumb-sheet (inert, scale(frame.clientWidth / box.widthPx), origin 0 0), frame data-thumb="1"; editor destroyed, work area removed; errors keep the placeholder.
Note: the thumbnail editors' pagination plugins call installPageReport, so window.nebulaDocs points at the last laid-out editor (fine on /home/, which has no main editor).
Tests: thumbs.spec.ts (3). test:editor 176 green.

### P4-20 — skipped

SKIPPED: depends on P4-18

### P4-21 — 32a6bee

tools/walks/phase4.mjs: 7 steps (3 pages via synthetic paste + Mod+S; /d/<id>/setup/ panel, Left 1.5 in changes count and back; footer x_of_y_right reads "Page 2 of N"; pageReport same at zoom 50/200; Print (window.print stubbed) + emulateMedia print + page.pdf page count == editor; /home/ .thumb-sheet[data-thumb='1']; trash walk docs).
export measureRepagination(page): new sandbox doc + plain-50 body via doc-save, 20 mid-document keystrokes timed keydown -> next data-page-count mutation; returns {medianMs, maxMs, pages}.
Not run live (P4-20/P4-22 publish tasks are skipped behind blocked P4-18).

### P4-22 — 9064209

Publishes: v18, v19 activated (2 of 3). Bundle v18 540,129 B raw / 171,789 gzip. Walks on v19: phase1 7/7, phase2 10/10, phase3 8/8, phase4 7/7.
Repagination (paging.budgetMs row in docs/tuning.md): plain-50 live, median 95 ms, max 114 ms (incl. 60 ms debounce), 20 keystrokes. No tunable changed.
DEFECT FOUND + FIXED (sp/lib/validate.ts): doc.save 500 after ~30 s for bodies > 96,000 chars; isAscii per-char loop was quadratic on the server (length + charAt re-scan). Now 4096-char slices split once. Test added in validate.test.ts.
Codebase note: on the SpacePress server runtime, string.length and charAt(i) are O(n); never loop per character over a long string; slice + split per block.
Walk updates: phase3 selects drawn footnote (.nebula-page-notes-block li mousedown); phase4 fills last page before the margin step.
Note: P4-20 (Phase 4 timing/tuning?) is skipped behind blocked P4-18.

### P4-23 — effc691

docs/manual-checks.md "Phase 4": editor vs Editor.dc.html; 1.5 in left margin changes page count; print to PDF and compare three pages by eye; known open item: long tables crossing two page breaks print a blank page (P4-18 blocked). Each NOT VERIFIED (human).
Push: build/2026-12-10 pushed (effc691).
Manual check: NOT VERIFIED (human)

### P5-01 — b681241

Server.readSnapshot(docId, rev): Promise<{body, rev, title, setup}>; real impl = query docSnapshot {id, rev} (P5-04 must export `docSnapshot` query with input {id: string, rev: string}-style query params, since queries send input[k]=String(v)).
memoryServer: Doc.versions Map<rev, {body, rev, title, setup}> filled at creation, setHead and each save; readSnapshot -> 404 not_found for unknown rev.
Tests: server.spec.ts +2 (8 in file). test:editor 178 green.

### P5-02 — d9c4fe8

sp/data/snapshots.ts: list(actor, id, page, nowMs): VersionRow[] (doc.history via loadFor; head first kind "current" current:true, then snapshots createdAt desc/rev desc/id desc; page 1-based, config.limits.pageSize); read(actor, id, rev, nowMs): {body, rev, title, setup} (head or snapshot by (documentId, rev); NotFound otherwise).
sp/data/bodies.ts: pruneAutoSnapshots(documentId, headKey) (exported) called right after an auto snapshot insert in save; keeps config.snapshot.keepAuto autos; deletes rows + chunks unless shared with head or a surviving snapshot.
Interpretation: nowMs added as last param to list/read.

### P5-03 — 9e9afd6

sp/data/snapshots.ts: name(actor, id, rev, label, nowMs) {ok} (doc.history; head without a snapshot -> new named snapshot on the head bodyKey); restore(actor, id, rev, nowMs) {rev} (doc.restore_version via factsFor+can; Conflict "locked" unless mayAcquire(lockState, false); pre_restore snapshot label "Before restore"; new body under bodyKeyFor(id, rev+1); documents updated last incl. lastSnapshotAt; audit doc.restore); copyToNew(actor, id, rev, nowMs) {id} (documents.create "<title> (copy)" no folder, body at rev 2, generalAccess none, setup copied).
Helpers: loadForRestore, versionBody(loaded, rev).

### P5-04 — 14f652a

sp/actions/snapshots.ts: query docSnapshot {id, rev} -> snapshots.read; mutations (rate.write) nameVersion {documentId, rev, label}, restoreVersion {documentId, rev} -> {rev}, copyVersion {documentId, rev} -> {id}. All guard + requireActor + nowMs. rev parsed with idFrom (>= 1).
For P5-06: forms must use exactly these field names; copy result {id} to link "/d/<id>/" via useFormState result.

### P5-05 — 2d43cc3

client/ui/preview.ts: mountPreview(root) for data-nebula-mount="preview" (data-doc-id, data-rev): .nebula-preview > p.nebula-preview-line "Read-only preview" (role status) + .nebula-desk.nebula-preview-desk > .nebula-sheet (+ .nebula-pages); createEditor(editable false); readSnapshot -> loadBody, doc type vars, sizeSheet(pageBox), setDocSetup; root data-nebula-loaded "1"/"error" after fonts. main.ts dispatches kind "preview".
Tests: preview.spec.ts (4). test:editor 182 green.
For P5-06: the /d/[id]/history/[rev]/ page renders <div data-nebula-mount="preview" data-doc-id data-rev> and loads the bundle + nonce form (readSnapshot uses the abilities query with X-WP-Nonce from form[data-nebula-nonce]).

### P5-06 — 36c4fa1

sp/components/versionList.tsx (not sp/ui: F1003): HistoryPage({docId, title, versions, selected, nowMs, canRestore, lockedBy, message, error, copyHref}), versionLabel, kindLabel, whenLabel, retentionSentence. Own topbar (Back to document + title text) so the only h1 is "Version history". Rows: a.version-row[data-rev][aria-current="page"]; forms copyVersion/restoreVersion/nameVersion (fields documentId, rev, label); preview mount div[data-nebula-mount=preview][data-doc-id][data-rev] + hidden nonce form.
Pages: sp/app/d/[id]/history/page.tsx (selected = current), sp/app/d/[id]/history/[rev]/page.tsx (selected by rev across list pages; 404 if unknown). 404 unless meta.caps.history. Lock held -> restore hidden with sentence.
app.css: .history, .version-list, .version-row, .history-* styles.
Codebase note: sf check rejects namespace-qualified types (documents.DocMeta) in pages too; import the type by name.

### P5-07 — ce44c94

tools/walks/phase5.mjs: 8 steps: doc with text A; restore current -> "Before restore" (beforeRev); text B; name beforeRev "Walk checkpoint" via form.history-name + preview holds A, not editable; Make a copy -> "<title> (copy)" on /home/; restore checkpoint -> new "Before restore" above "Walk checkpoint", editor holds A at higher version; View as Dev Okafor -> /d/<id>/history/ 404; trash doc + copy, return to self.
Not yet run live (P5-08).

### P5-08 — 3f2297e

Publish v20 activated (1 of 3). Bundle 541,792 B raw / 172,103 gzip; compiler-mem 37 MB. Walks on v20: phase1 7/7, phase2 10/10, phase3 8/8, phase4 7/7, phase5 8/8.

### P5-09 — 090bba4

docs/manual-checks.md "Phase 5": restore earlier version -> "Before restore" above; named version in list + preview. Each NOT VERIFIED (human).
Push: build/2026-12-10 pushed (090bba4).
Manual check: NOT VERIFIED (human)

### P6-01 — 2da539a

client/platform/server.ts: Server gains listThreads/createThread(docId, anchor, body)/reply(docId, threadId, body)/editComment(docId, commentId, body)/deleteComment(docId, commentId)/resolveThread/reopenThread -> Promise<ThreadView[]> (full list, ascending id). realServer: not_wired (ServerError code "not_wired") until P6-22.
tools/harness/memoryServer.ts: per-doc StoredThread[]; Viewer {name, caps} (default "You", emptyHead caps); mine = author == viewer.name; canDelete = !deleted && (mine || caps.breakLock); canResolve = caps.edit || (author && caps.comment); writes 403 forbidden / 422 invalid_input (validateComment, config.limits.commentMax); delete keeps row deleted:true body ""; only-comment delete removes thread; save applies AnchorUpdate to that doc's threads; readHead.threads fresh; createdAt counter.
harness.ts: nebulaHarness.setViewer(viewer), seedThreads(docId, threads).
Tests: server.spec.ts +5 (13). test:editor 187 green.

### P6-02 — 216423c

sp/lib/notify.ts: exports type NotifyFacts, dedupeKey(kind: string, documentId, threadId: number | null, actorId) -> "<kind>:<doc>:<thread or 0>:<actor>", recipients(kind: string, facts): number[].
recipients: candidates per kind via plain ifs, sorted ascending numerically, deduplicated, actor removed; unknown kind -> [].
Tests: tests/lib/notify.test.ts, 9 named tests from the task.
Interpretation: editorIds is assumed to be already only editors with a named grant (data layer filters); kind is a plain string; zero ids are not filtered, so callers must fill only the fields for the kind (others default 0 is harmless only if no member has id 0).

### P6-14 — 589b359

client/lib/anchors.ts exports resolveAnchor(anchor, block|null) and refreshAnchors(threads, blocks), plus types AnchorState, ResolvedAnchor, TextBlock {id,text}, AnchoredThread {id, anchor}.
Uses Anchor and AnchorUpdate from sp/lib/types.ts.
Tests: tests/client/anchors.test.ts (9 tests: the 8 named ones plus "an empty quote is exact only at its own offsets").
Interpretation: an empty quote never resolves as moved (falls to block unless slice(start,end) is ""). refreshAnchors indexes blocks by id (first wins on duplicates); missing block -> detached -> not returned. Output sorted by threadId ascending.
No config keys.

### P6-03 — 796e31b

sp/data/notifications.ts: notify(actor, kind: NotifyKind, target {documentId, folderId, threadId}, facts: NotifyFacts, nowMs) -> { written }; list(actor, page, nowMs) -> { rows, page, pages, total }, rows { id, kind, actorName, title|null, sentence, href, read, createdAt }, createdAt desc then id desc, config.limits.pageSize; open(actor, id, nowMs) -> { href } (writes: call from a mutation or page render, never a query - sf check F4001); unreadCount(actor) -> number.
Exports types NotifyKind, NotifyTarget, NotificationRow, NotificationPage.
Interpretation: list takes nowMs (factsFor needs it). Unreadable/gone target -> title null, sentence uses "a document"/"a folder". Folder shares: pass folderId (documentId 0), key is dedupeKey(kind+"_folder", folderId, ...), href /folder/<id>/. Inactive actor: notify/list Forbidden, open NotFound, unreadCount 0.
Codebase note: tsc does not include sp/data and sf check only compiles modules reachable from an action/page/route, so an unreferenced sp/data file is unchecked; I checked it with a temporary uncommitted mutation calling all four functions (sf check ok).

### P6-15 — 84389ed

client/lib/cards.ts exports stackCards(cards, gapPx) and types CardBox {id, anchorTop, height}, CardTop {id, top}.
Tests: tests/client/cards.test.ts (5 named tests; the collision test also asserts the input is not mutated).
Interpretation: result is in sorted order (anchorTop asc, then id asc), not input order. gapPx is a caller argument; there is no card-gap key in config (stream may not edit config.ts) - the UI task should add/choose one.
Note: tests/editor/outline.spec.ts "choosing a row moves the selection to that heading" flaked once (focused:false) under parallel-stream load; passed 3/3 alone and on the re-run of the full suite.

### P6-04 — d0241ce

sp/data/grants.ts: shareSet(actor, targetKind: "doc"|"folder", targetId, memberId, role: GrantRole, nowMs), shareRemove(actor, targetKind, targetId, memberId, nowMs), shareGeneralAccess(actor, documentId, access: Access, nowMs); each -> { ok }. Exports type TargetKind.
Access: doc via documents.loadFor(doc.share) (NotFound if unreadable, Forbidden otherwise); folder via allFolders/folderGrantMap/grantsAlong/folderSubject with folder.read -> NotFound, folder.share -> Forbidden; trashed folder NotFound.
Errors: Invalid not_active (missing or inactive member), is_owner, bad_role, bad_access, bad_target.
Audit actions: doc.share/folder.share, doc.unshare/folder.unshare, doc.general_access. shareSet always audits + notifies "shared" (folder: documentId 0, folderId set). shareRemove of a missing grant is a no-op without audit.
Rules test "admin, manage, share and transfer functions write an audit row" passes. sf check verified with a temporary uncommitted probe mutation (sf check does real type checking of reachable modules).

### P6-05 — 79b5efa

sp/data/grants.ts adds transferOwnership(actor, documentId, newOwnerId, nowMs) -> { ok }; listAccess(actor, documentId, nowMs) -> AccessRow[]; listFolderAccess(actor, folderId, nowMs) -> AccessRow[]. Exports AccessRow { memberId, name, orgRoleLabel, roleLabel, grantRole: GrantRole|null, source: "owner"|"direct"|"folder", from, editable } and AccessSource.
Transfer: loadFor(doc.transfer) (works trashed), Invalid not_active / is_owner, deletes new owner's doc grant, previous owner gets editor grant only when actor === previous owner and still active; audit "doc.transfer"; notify "ownership".
listAccess order: owner, direct grants, folder-derived; each group name lower-cased then memberId. from: "Created the document" / "Added by <name|you>, Dec 2[, yyyy]" / Folder "<root / ... / folder>" (folder giving the highest role, nearest on ties).
Interpretation: nowMs added to both list functions; date helper duplicated locally (sp/data may not import sp/components/when.ts); null effective role falls back to the grant's label.
Codebase note: sf check loses null-narrowing of a row property across an await (doc.folderId); copy it into a local const first.

### P6-06 — fcde7d4

sp/data/threads.ts: create(actor, documentId, anchor: Anchor, body, nowMs) -> { threadId, commentId }; reply(actor, documentId, threadId, body, nowMs) -> { commentId }; list(actor, documentId, nowMs) -> ThreadView[]; viewsFor(actor, facts, documentId) (used by bodies.readHead, which now fills threads).
Invalid codes: validateAnchor codes + validateComment codes, concatenated. Thread of another doc -> NotFound("thread"). Never touches documents.rev or the body.
Notifications: comment -> owner + editor grants on the doc or any ancestor folder; reply -> thread author + all earlier comment authors (target threadId set).
Booleans: mine; canDelete = comment.edit_own(authoredSubject author) || comment.delete_any, false once deleted; canResolve = thread.resolve with thread author. Deleted comment: deleted true, body "".
Interpretation: list takes nowMs; bodies stored trimmed.

### P6-16 — f4e4f9a

client/editor/commentDecorations.ts: CommentHighlights extension (added to createEditor in editor.ts). Commands: editor.commands.setCommentThreads(CommentThread[] {id, anchor, open}) and selectCommentThread(id|null); history-free.
Exports: commentKey, commentPlugin, commentAnchors(editor): ResolvedThread[] {threadId,state,start,end,from,to,top}, onCommentAnchors(editor, fn) -> unsubscribe, classes nebula-comment-highlight / nebula-comment-block / nebula-comment-selected (each deco carries data-thread-id).
Only open threads are resolved/listed (ascending id). top = unscaled px from editor's parent (sheet) top, null when detached; measured in a microtask after each view update and stored via a history-free meta tr only on change.
NOT wired to head.threads yet: main.ts was out of scope; P6-18 (margin) must call setCommentThreads on open and after thread changes.
comments.css (imported by editor.ts) holds colours (#FFE58A, #FFF6D6, accent outline #3D4EE8) and its own html.nebula-printing hide rule.
Tests: tests/editor/comment-highlights.spec.ts (6). test:editor 193 green.
Codebase note: in harness specs, ed.chain().focus().setTextSelection() loses the first typed key (Tiptap focus is deferred); set selection, call focus(), then waitForFunction(view.hasFocus()). Also setLockHolder(1,"You") + wait for editor.isEditable before typing, or saves never happen.

### P6-07 — c6632a7

sp/data/threads.ts adds editComment(actor, documentId, commentId, body, nowMs) -> { ok }; deleteComment(actor, documentId, commentId, nowMs) -> { ok, threadRemoved }; resolve(actor, documentId, threadId, nowMs) and reopen(...) -> { ok }; applyAnchors(documentId, anchors) used by bodies.save step 9.
Each loads with doc.read (NotFound), checks the comment/thread belongs to the document (NotFound), then its action (Forbidden): comment.edit_own; edit_own or comment.delete_any; thread.resolve with the thread author.
Interpretation: soft delete uses removedAt (schema name for deletedAt); when no undeleted comment remains the thread and its comment rows are deleted. Editing a deleted comment is NotFound. resolve/reopen are idempotent; only a real resolve notifies "resolved" to the thread author. reopen sets resolvedBy null, resolvedAt 0. applyAnchors updates open threads of the saved document only, skipping unchanged offsets; others ignored silently.

### P6-08 — 392d545

sp/data/maintenance.ts: tick(nowMs) -> { purged, pruned, unlocked } (no actor). Purge: trashedAt lt boundary+1, rechecked with purgeDue, oldest first, <= config.limits.pageSize, via documents.removeEverything. Prune: day-rotating window of pageSize docs in id order (offset = (utcDay % ceil(total/pageSize)) * pageSize), bodies.pruneAutoSnapshots each. Locks: lockMemberId gt 0 and lockAt older than config.lock.ttlMs, rechecked via lockState "expired", set lockMemberId null.
sp/app/api/cron/daily/scheduled/route.ts: access "anyone", GET only; 404 unless request.headers["authorization"] === "Bearer " + CRON_KEY or CRON_SECRET (only when the variable is set and non-empty); runs tick(nowMs()) and returns 204. Secret never logged/echoed.
Not done (out of scope, file closed to streams): the crons entry in spacefast.config.ts (path /api/cron/daily/scheduled) - a later serial task must add it.
Codebase note: where filters `{ lt: n }` / `{ gt: 0 }` are used to skip null columns (trashedAt, lockMemberId); verify live in P9-08.

### P6-09 — 2a08a9f

org.adminCounts(actor, nowMs) -> AdminCounts { people {total, members, guests, pending}, documents {total, trashed}, storage {totalBytes, textBytes, imageBytes}, activity {days, saves, conflicts} }; org.manage; audit "admin.counts".
documents.adminListDocuments(actor, nowMs) -> AdminDocLists { orphaned, trashed } of AdminDocRow { id, title, ownerName, sizeBytes, updatedAt, trashedAt, daysLeft }; doc.list_meta checked with a neutral DocFacts; audit "admin.list_documents".
Interpretation: pending by status, others by orgRole (deactivated included); gone (purge-due) docs excluded; text bytes = documents.sizeBytes + snapshots.sizeBytes; orphaned = untrashed docs of deactivated owners (updatedAt desc, id desc); trashed = all trashed not gone (trashedAt asc, id asc).
Codebase note: sf check does NOT type-check an export nobody calls, even in a reachable module (adminListDocuments had a type error that surfaced only once a probe called it). Probe new data functions with a temporary uncommitted mutation.

### P6-17 — d062af1

client/ui/commentComposer.ts: buildCommentComposer({editor, sheet, docId, canCommentCap, threads, toolbarButton?, onThreads?}) -> {canComment, open, setThreads, threads}; exports commentMargin(sheet) (div.nebula-comment-margin, abs. in sheet at left calc(100%+20px), 252px; reuse for P6-18 cards) and selectionAnchor(editor).
setThreads calls editor.commands.setCommentThreads and toggles the openThreadsMax warning (p.nebula-comment-warning role=status, prepended in the margin).
main.ts: builds the composer after readHead with head.threads (wires P6-16 highlights to the head); toolbar.comment = {element, setEnabled, setAction} (toolbar.ts, "Comment on selection" after Link per mock).
UI: float button .nebula-comment-float "Comment" in the sheet; form aria-label "New comment" (textarea "Comment", buttons Comment/Cancel, Escape cancels, role=alert error). Mod+Alt+M via e.code KeyM.
Interpretation: refusals "Write a comment before sending it." / "A comment can be at most N characters."; server message shown otherwise. No static nebula-print-hide (print.ts owns that class; print.spec counts it) - margin is clipped by print overflow, float hidden on beforeprint.
P6-18 note: the composer is a card in the margin positioned at the anchor top; cards should avoid it or include it in stackCards. A stale Reload in main.ts does not refresh threads.
Tests: tests/editor/comment-create.spec.ts (7). test:editor 200 green.

### P6-10 — bc6f402

sp/actions/grants.ts: shareSetGrant {documentId, memberId, role}, shareRemoveGrant {documentId, memberId}, shareSetGeneralAccess {documentId, access}, transferDocument {documentId, memberId}, shareFolderSet {folderId, memberId, role}, shareFolderRemove {folderId, memberId} - all string form fields, return { ok }.
sp/actions/documents.ts: adminRestoreDocument {documentId}, adminTransferDocument {documentId, memberId}.
sp/actions/threads.ts (abilities transport, for P6-22 client/platform/server.ts): query threadList {documentId}; mutations threadCreate {documentId, blockId, start, end, quote, body}, threadReply {documentId, threadId, body}, commentEdit {documentId, commentId, body}, commentDelete {documentId, commentId}, threadResolve / threadReopen {documentId, threadId}; each returns ThreadView[]. Kebab names: thread-list, thread-create, thread-reply, comment-edit, comment-delete, thread-resolve, thread-reopen.
Interpretation: no sp/app/api/doc/ (digest transport is abilities); thread mutations do op + threads.list (two data calls) to return fresh threads; local grantRoleFrom (guard.ts not in files); no sp/actions/notifications.ts (no page needs one).
compiler-mem peak rose to 226 MB (was 41) with these actions; still far under 3300.

### P6-11 — 20befc0

/d/[id]/share/ (sp/app/d/[id]/share/page.tsx): 404 unless caps.share; own bar (Back to document + title), h1 Share "<title>"; sections aria-label "General access" (h2 "Everyone at <org>", select name=access, Save), "People with access" (AccessTable + AddPerson), "Ownership" (select name=memberId "Transfer to", button "Transfer ownership"); transfer success redirects to /d/<id>/.
sp/components/accessTable.tsx (not sp/ui: F1003): AccessTable{kind, targetId, rows, meId, empty} table.access-table rows tr[data-member-id][data-source]; direct rows: select aria-label "Role for <name>" + Save (aria "Save the role for <name>") and Remove (aria "Remove <name>"); AddPerson{kind,targetId,choices} (select name=memberId "Add a person", select name=role default commenter, Add); FolderSharing section "Share this folder".
/folder/[id]/: owner sees FolderSharing via new optional FolderView prop `sharing` (sp/components/folderView.tsx edited additively - Interpretation).
Interpretation: role labels Can view/comment/edit (SPEC over mock); owner row note "Owner"; add list = active people not listed with "(member)"/"(guest)"; transfer list = active non-guests except owner.
Codebase note: avoid `row.source === "owner"` style comparisons in sp/ - "owner" is a policy literal for policy-literals-in-policy.

### P6-18 — 7ed18e0

client/ui/commentsMargin.ts: buildCommentsMargin(editor, sheet) -> {element, setThreads, select(id|null), detachedButton, resolvedButton}. Count line div.nebula-comment-counts ("N open" strong; "N detached"/"N resolved" buttons, unwired for P6-20). Cards in div.nebula-comment-cards placed with stackCards (gap 8px constant), clamped below the count line; re-render on onCommentAnchors and on selection change. Clicking a highlight/tint ([data-thread-id] in view.dom) selects; card click/Enter selects + scrolls highlight into view.
client/ui/commentCard.ts: buildCommentCard({thread, state, selected, nowMs}) -> section aria-label "Comment from <author>" (data-thread-id, aria-current=true when selected); selected shows replies + input "Reply to <author>" (no action yet - P6-19); others "N replies"/"1 reply"; ATTACHED_LINE, DELETED_TEXT ("Comment deleted"); cardTime(createdAtSec, nowMs) via Intl.DateTimeFormat.
main.ts (outside Files touched, 2 lines): margin built before composer; composer onThreads -> margin.setThreads. P6-19 actions should call composer.setThreads(list) (composer is not yet kept in a variable in main.ts) so highlights, warning and cards all refresh.
Interpretation: frame.ts unchanged (stack not re-centred with margin: zoomControl owns sheet margins/fit width). "N open" includes detached. Count line at page top margin; first-line anchors' cards pushed below it.
Tests: tests/editor/comment-cards.spec.ts (6). test:editor 206 green.

### P6-12 — 3c17d12

/notifications/ and /notifications/page/[n]/ (n>=2; added for paging, shared loader sp/app/notifications/load.ts notificationsData(ctx, page) -> null past the end -> 404). View sp/components/notificationList.tsx NotificationList: ul.notification-list > li[data-notification-id].notification(.unread) > a.notification-link href /notifications/<id>/ with span.notification-new "New" (unread only), sentence, whenLabel time; empty state p.empty-state; pager nav[aria-label=Pages].
/notifications/[id]/: notifications.open during render then redirect(href); NotFound/foreign -> 404.
sp/data/shell.ts railData.unreadCount = notifications.unreadCount(actor); rail component already renders the badge (no rail.tsx change).
CSS for the list appended to sp/app/app.css.

### P6-13 — 0735b71

/admin/: sp/components/counts.tsx (not sp/ui: F1003) Counts (section aria-label "Counts", four .count-block: People "N members, N guests, N pending"; Documents "N in the trash"; Storage "Text N MB, images N MB"; "Saves, last <countDays> days" "N conflicts") and Recovery (section aria-label "Document recovery", li.recovery-row[data-doc-id]; orphaned: select aria-label "New owner of <title>" + button "Transfer ownership" aria "Transfer ownership of <title>" -> adminTransferDocument; trashed: button "Restore" aria "Restore <title>" -> adminRestoreDocument; detail lines per task).
Interpretation: rendered via AdminPage's single `extra` slot (div.admin-extra: counts, recovery, demo) above People, since adminPage.tsx is not in the files; MB decimal; today/yesterday as words; owners = active non-guests. Each view writes admin.counts + admin.list_documents audit rows.

### P6-19 — 32b8d56

commentCard.ts: buildCommentCard({thread, state, selected, nowMs, canComment, actions?: CardActions{reply, edit, remove, resolve, reopen, relayout}}). Actions only on the selected card, each from a server boolean: textarea "Reply to <author>" (caps.comment && open; Enter sends, Shift+Enter newline, Escape leaves), "Edit comment" (mine; textarea "Edit comment" + Save/Cancel), "Delete comment" (canDelete; confirm "Delete this comment?" + Delete/Cancel), "Resolve thread"/"Reopen thread" (canResolve). role=alert sentence on refusal; "edited" span (.nebula-card-edited).
commentsMargin.ts: reads docId/caps from the mount root's data-doc-id/data-caps (page writes them from the server; main.ts untouched); actions call getServer().reply/editComment/deleteComment/resolveThread/reopenThread then setCommentThreads + re-render. Refusal sentences mapped by code (forbidden/not_found/rate_limited/network). Cards rebuilt only when threads/selection/states change (key), else re-placed in place (keeps reply drafts).
Known gap: the composer's openThreadsMax warning does not refresh after margin actions (composer not reachable without main.ts).
Also changed tests/editor/comment-cards.spec.ts (P6-18) to poll positions (race with late re-placement).
Inline styles for new controls (comments.css not in Files touched). Reopen is only reachable once P6-20 shows resolved threads with buildCommentCard.
Tests: tests/editor/comment-actions.spec.ts (7). test:editor 213 green.

### P6-20 — 2f7c374

client/ui/commentsPanel.ts: openCommentsPanel({host, label, entries: PanelEntry{thread,state}[], empty, card, extra?, returnFocus, onClose}) -> {element, update, close}; section region (aria-label = label: "Detached comments" / "Resolved comments" / "Comments"), h2, Close, items in ascending thread id with quote p.nebula-comments-panel-quote ("..."), then the full card. Escape/Close remove it and return focus.
commentsMargin.ts: "N detached"/"N resolved" open panels; narrow layout via ResizeObserver on the desk (NARROW_DESK_PX = 1180 constant, desk.clientWidth): count line + cards hidden, button.nebula-comments-count "N comments" (open threads incl. detached) in the desk's row (class nebula-comments-host, position relative) opens the "Comments" panel, which has its own "N resolved" switch. Margin element itself stays (composer card lives there). Returns countButton too.
Panels update on every thread change; panel cards use the margin's actions (Reopen with canResolve).
Note: default Playwright viewport 1280 gives a 1080 px desk = narrow layout; card specs use 1600 px.
Tests: tests/editor/comment-lists.spec.ts (5). test:editor 218 green.

### P6-21 — 9a8c387

client/editor/saver.ts: exports movedAnchors(editor) = refreshAnchors(open threads from commentKey plugin state, blocks-by-id with text-descendant plain text); fire() computes it right after serializing the body and passes it to server.save; on success adoptSent() updates the plugin's threads via setCommentThreads (no doc change, never dirties). Failed saves adopt nothing; retries recompute. saveAsCopy still sends [].
Tests: tests/editor/comment-anchors-save.spec.ts (4; wraps server.save to record args[4]). test:editor 222 green.
Note: the margin's own ThreadView copies keep the old offsets until the next server list; only quotes are read from them, so nothing visible.

### P6-22 — d52942a

client/platform/server.ts realServer: listThreads -> GET thread-list {documentId}; createThread -> POST thread-create {documentId, blockId, start, end, quote, body} (anchor flattened); reply/editComment/deleteComment/resolveThread/reopenThread -> thread-reply/comment-edit/comment-delete/thread-resolve/thread-reopen. notWired() removed.
Error mapping: same send/errorFromResponse path as P3-30; a non-array answer -> ServerError(0, "network").
Tests: none new; test:editor 222 green.

### P6-23 — 82a56bb

tools/walks/phase6.mjs: 14 steps (sandbox doc with 3 paragraphs; share viewer + Dev commenter + Priya viewer; Dev comments read-only; home sees notification "Dev Okafor commented on <title>", card, replies; highlight follows typing; rewrite -> p.nebula-comment-block + .nebula-card-attached; delete paragraph -> "1 detached" panel; resolve from Detached panel -> "1 resolved"; Tomas read-only no comment control; Priya /shared/ exactly this doc; access none -> Tomas 404; /admin/ Counts + Document recovery read only; Dev share page 404; tidy).
exports viewport 1800x1000 (cards need desk >= 1180) and stopOnFailure=false; every step guards on state.doc, View-as steps use try/finally returnToSelf, tidy always runs.
node --check OK; not run live yet (P6-24).

### P6-24 — 6df20ff

Publish v21 activated (1 of 3). Bundle 565,979 B raw / 179,564 gzip; compiler-mem peak 244 MB.
Walks on v21: phase1 7/7, phase2 10/10, phase3 8/8, phase4 7/7, phase5 8/8, phase6 14/14 (first run 13/14: walk clicked "N resolved" under the open Detached panel, which covers the count line; walk now closes the panel first - walk-only fix in tools/walks/phase6.mjs, outside Files touched).
Live sandbox documents 26, 27 trashed by the walk's tidy step; grants removed.

### P6-25 — 1de90d2

docs/manual-checks.md: "## Phase 6" with four checks (Dev comments via View as; owner moves/rewrites/deletes around the phrase -> detached; guest never sees an everyone-shared document; real second account receives a notification), each NOT VERIFIED (human).
Push: build/2026-12-10 pushed to origin.
Manual check: NOT VERIFIED (human)

### P7-01 — fd4240f

Deps: pandoc-wasm 1.1.0 (exact; GPL-2.0-or-later; + @bjorn3/browser_wasi_shim), fflate ^0.8.4 (dependencies); docx ^9.16.2 (devDependency). licenses: 53 production packages ok.
Server.importBody(docId, body, wordCount, fileName) -> {rev}; real = mutation docImportBody input {id, body, wordCount, fileName} (P7-05 must export `docImportBody` with these keys).
memoryServer: Version gains kind/label; importBody needs caps.edit (403), validateBody (422), head at first rev else 409 "not_new"; no lock needed; records kind "import" label "Imported from <fileName>". New harness method server.versions(docId) -> {rev, kind, label}[] ascending.
Tests: server.spec.ts +2 (15). test:editor 224 green.

### P7-02 — 1ea13c0

client/convert/converter.ts: convert(request) (per task signature), ConvertError {code "unreadable"|"unavailable"}, onConverterLoading(fn) -> unsubscribe (true on first load, false when ready/failed), setConverterBase(url) (default "/nebula/"), types WorkerRequest/WorkerReply, WORKER_FILE/BINARY_FILE.
client/convert/worker.ts: classic worker, fetches pandoc.wasm beside itself, one request at a time; docx->html uses extract-media "media" (media files returned as {name: "media/media/imageN.ext", bytes}); referenceDoc -> --reference-doc; non-"PK" docx refused before pandoc; pandoc throw -> new instance.
client/convert/pandoc-core.d.ts (new, outside Files touched): types for "pandoc-wasm-core", aliased in build-client to node_modules/pandoc-wasm/src/core.js (package exports hide it).
client/ui/converterProgress.ts: createConverterProgress(host) -> {element p[role=status], set(loading)}; text "Preparing the converter (one time)". client/ui cannot import client/convert, so callers wire onConverterLoading -> progress.set.
build-client: dist/client/convert-worker.js + pandoc.wasm (58.6 MB, published under /nebula/); dist/harness/converter.html + converter.js (window.nebulaConverter {convert, events}).
Tests: converter.spec.ts (6). test:editor 230 green.

### P7-03 — eebb80e

client/lib/exportModel.ts: footnoteOrder(refs), milToTwips(mil) = round(mil*1.44).
client/convert/exportHtml.ts: async exportHtml(editor) -> {html, files}; exports PAGE_BREAK_STYLE "Page Break", TITLE_STYLE "Title". Title = p.title data-custom-style="Title"; headings h1-h4; align -> style text-align (pandoc drops it: P7-04 may patch); task list ul.task-list with input checkbox at start of first p; tables thead/tbody with colspan/rowspan; footnotes in pandoc's own form (a.footnote-ref role=doc-noteref href #fnN > sup N; section#footnotes.footnotes role=doc-endnotes > ol > li#fnN), verified with pandoc native that these read back as Note; pageBreak = div.page-break data-custom-style="Page Break" > p(nbsp) -> Word paragraph style "PageBreak"; images src "image-<id>.<ext>", bytes fetched from the editor's rendered img src.
tools/harness/harness.ts (outside Files touched): nebulaHarness.exportHtml().
Note: block ids in editor specs need the 12-char form (e.g. "blockaaa0001") or the block-id plugin replaces them and thread anchors do not resolve.
Tests: exportModel.test.ts (3), export-html.spec.ts (5). test:editor 235 green.

### P7-04 — b2c8f75

tools/gen-reference-docx.mjs -> client/convert/reference.docx (deterministic; sha256 ea144b8b...). Styles: defaults/Normal Source Serif 4 11pt; Title 26 bold; H1 16, H2 13, H3/H4 11 bold; BlockText 11; FootnoteText 9; SourceCode/VerbatimChar Geist Mono 10; custom "Page Break" style (styleId PageBreak) with pageBreakBefore.
pandoc footgun: an output-file named reference.docx is read as the user reference doc ("runGet ... not enough bytes"); name it otherwise.
client/convert/exportDocx.ts: exportDocx(editor, setup: DocSetup, title) -> downloads "<title>.docx" (docxFileName); buildDocx(editor, setup) -> bytes; patchReference(ref, setup); sectionGeometry(setup). reference fetched once from converterAssetUrl("reference.docx").
converter.ts: + converterAssetUrl(file). build-client copies reference.docx beside the worker.
exportHtml change: title is now div[data-custom-style=Title] > p.title (pandoc applies custom-style only on divs).
harness.ts: setConverterBase("../client/") at load; nebulaHarness.exportDocx(setup, title).
Tests: export-docx.spec.ts (5). test:editor 240 green.

### P7-05 — 8cdb185

sp/data/bodies.ts importBody(actor, id, body, wordCount, fileName, nowMs) -> {rev}: loadFor doc.edit; owner else Forbidden("doc.import"); Invalid codes from validateBody/bad_word_count/validateTitle; rev !== 1 -> Conflict("not_new"). Writes bodyKeyFor(id,2) and copy "<key>i"; snapshots row kind import, rev 2, label "Imported from <fileName>" (cut to config.limits.titleMax); deletes rev-1 chunks; documents row last (rev 2, lastSnapshotAt now); audit "doc.import".
sp/actions/bodies.ts docImportBody mutation (rateLimit config.rate.save), input {id, body, wordCount, fileName}. No sp/app/api/doc/ (abilities transport, save protocol single).
compiler-mem 250 MB.

### P7-06 — 88aa93c

client/convert/importDocx.ts: importDocx(file, folderId, ui = {message(text, link|null), go(href)}) -> {ok, id, message}; exports UNREADABLE_TEXT, UNFINISHED_TEXT ("The import did not finish." + link "Open the partial document" to /d/<id>/), UNAVAILABLE_TEXT, IMAGE_TOO_LARGE_TEXT, IMAGE_UNSUPPORTED_TEXT, titleFromFileName. Default ui: p#nebula-import-message[role=alert] + location.assign.
client/editor/parseHtml.ts: parseHtml(html) -> {doc, imageSources}; documentSchema(); withFreshIds(doc). Rewrites pandoc footnotes/task lists/images in the detached DOM; unsafe links unwrapped.
Footgun: in the editor schema, Superscript's plain "sup" parse rule beats sup[data-type=footnote-ref] (mark rules precede node rules at equal priority); parseHtml uses its own parser with the ref rule first. Pasting a footnote ref in the editor may have the same problem.
harness.ts: nebulaHarness.importDocx(bytes[], name, folderId) -> {result, messages, went}.
Tests: import-docx.spec.ts (8). test:editor 248 green.

### P7-07 — eaeb25c

Server: home/page.tsx and folder/[id]/page.tsx compute canImport = can(actor, "doc.create", orgSubject()); sp/components/homeView.tsx ImportButton({folderId}) -> button#import-docx[data-import-docx][data-folder-id] (disabled until the bundle enables it), rendered only with canImport; folderView adds it after "New document" (component edits outside Files touched).
client/ui/importControl.ts mountImportControl(scope, run) -> hidden input[type=file accept=.docx]; client/ui/setupPanel.ts options exportWord?(setup), pageCount?; returns exportBox, setPageCount(n); exportSentence(n) exported. Word button only when exportWord given (caps.exportDoc).
client/main.ts wires importDocx/exportDocx/converter progress/page-count observer.
outline.spec.ts focus check now polled (tiptap focus lands on next frame; raced in full runs).
harness: nebulaHarness.mount.
Tests: import-export-controls.spec.ts (5). test:editor 253 green.

### P7-08 — 2c41df3

tools/gen-fixtures.mjs docx -> docs/fixtures/docx/{headings-lists,tables-merged,footnotes,images,report-30}.docx + README.md (block kinds in order per file, "kind x N" runs, footnote counts). Acceptance re-run: git diff --exit-code clean.
Determinism: docx package output normalized (core.xml dates fixed, media renamed image1..N, zip sorted with fixed mtime).
Fixture notes for P7-09: images sit inside paragraphs in Word (pandoc emits <p><img>), the importer makes them image blocks; tables are followed by an empty Word paragraph that pandoc drops; report-30 has 12 footnotes, 2 tables, 3 bullet lists, ~15,000 words; no Title style (pandoc would move it to metadata).

### P7-09 — 8fc1949

tests/editor/roundtrip.spec.ts (5) + tests/editor/lib/blockKinds.ts (blockKinds(doc) -> {kind, text}[], topLevelRuns(doc) in README vocabulary). All five fixtures round-trip with pandoc; no blocked differences.
Fix found by the test: parseHtml left an empty paragraph each side of an image (pandoc <p><img></p>); a paragraph holding only images is now replaced by them (client/editor/parseHtml.ts, outside Files touched).
Note: ESM test files have no __dirname; use fileURLToPath(new URL(..., import.meta.url)). test.setTimeout(120_000) trips tunable-values-in-config; avoid literal long timeouts in tests.
test:editor 258 green.

### P7-10 — bd0ac76

tools/walks/phase7.mjs: 6 steps (import headings-lists.docx from the sandbox folder with the progress line seen once + converter first-load time and pandoc.wasm bytes; headings/nested lists/Import version in history; import footnotes.docx and find .nebula-page-notes content; setup panel Download Word file -> zip with word/document.xml; text file named .docx -> exact alert, sandbox count unchanged; tidy trashes imports). stopOnFailure=false. node --check OK; not run live yet (P7-11).

### P7-11 — 6fff8e7

Publish v22 activated (1 of 3). Bundle 597,028 B raw / 192,039 gzip; compiler-mem 251 MB.
Converter files on the Space: convert-worker.js 28,467 B (private, no-store, br); pandoc.wasm 58,580,800 B (application/octet-stream, max-age=31536000); reference.docx 10,545 B (private, no-store). Matches digest.
Converter first load live: 1,878 ms to ready; 58,645,611 B transferred.
Walks on v22 all green: phase1 7, phase2 10, phase3 8, phase4 7, phase5 8, phase6 14, phase7 6. Walk imports (docs 33, 34) trashed.

### P7-12 — 30e72e5

docs/manual-checks.md "## Phase 7": import a real Word file; export and open in LibreOffice comparing headings, lists, tables, footnotes; known limits (alignment, page breaks) to inspect. Each NOT VERIFIED (human).
Push: build/2026-12-10 pushed to origin.
Manual check: NOT VERIFIED (human)

### P8-01 — 130b537

client/lib/shortcuts.ts: SHORTCUTS: {id, group, label, keys: string[]}[] (34 entries; Redo keys ["Mod+Shift+Z","Mod+Y"]); ids: bold italic underline strike superscript subscript code link paragraph heading1-4 quote codeBlock orderedList bulletList taskList indent outdent alignLeft alignCenter alignRight alignJustify undo redo find replace comment footnote pageBreak print save shortcuts. Groups contiguous: Text, Paragraph, Lists, Alignment, Editing, Insert, Document. displayKeys(keys, mac): Mod->Ctrl / U+2318, Alt->Option on Mac, joined with "+".
devDependencies: @axe-core/playwright ^4.14.1, markdown-it ^15.0.3, markdown-it-footnote ^4.0.0. licenses ok.
Tests: shortcuts.test.ts (4).

### P8-02 — a4f153b

client/editor/keymap.ts: NebulaKeymap extension (priority 1000) from SHORTCUTS; PAGE_LEVEL ids (find, replace, comment, print, save, shortcuts) left to their page listeners; Mod-Shift-s (strike default) swallowed; keyName("Mod+Shift+X") -> "Mod-Shift-x"; setShortcutHandler(editor, id, fn) via editor.storage.nebulaKeymap.handlers (link set by toolbar).
client/ui/shortcutsDialog.ts: openShortcutsDialog(), bindShortcutsDialog() (Mod+/), isMac(), SHORTCUTS_TITLE; rows tr[data-shortcut] with kbd per combo.
client/ui/toolbar.ts: "Keyboard shortcuts" last item of More formatting; Alt+F10 from editor -> roving toolbar control; Escape on a toolbar control -> editor; F6/Shift+F6 cycle toolbar, outline, pages, comments, status.
Test footgun: editor.chain().focus() focuses on the next frame; tests that press keys right after must use view.focus() or poll hasFocus.
Tests: shortcuts.spec.ts (38). test:editor 296 green.

### P8-03 — be11fff

Files are in sp/components/ (plan says sp/ui/; F1003). Layout: a.skip-link "Skip to content" -> #main (tabIndex -1). app.css: .skip-link, focus ring also on summary and [tabindex]. versionList and share page: inner <main> -> <div> (one main per page). peopleTable: aria-describedby joinCode-error / defaultAccess-error. docRow buttons aria-label "Rename/Move/Star/Unstar <title>", "Move <title> to trash" (visible text unchanged; walks select by text).
Already fine: rail nav "Main" + aria-current=page, th scope everywhere, muted #5f646d, 2 px accent focus. lang comes from the platform's <html>; P8-18's axe run will confirm.
compiler-mem 251 MB.

### P8-04 — 33d6f3b

tests/editor/a11y.spec.ts (8) with @axe-core/playwright: zero serious/critical violations on editor, setup panel, card+composer, Link/Table/Keyboard shortcuts dialogs; toolbar names; keyboard-only write/format/comment/print.
Fixes: toolbar.ts labelTextArea (role=textbox, aria-multiline, aria-label "Document" via editor.setOptions); frame.ts desk role=region "Document pages"; commentComposer.ts margin role=region aria-label "Comment margin" (panel keeps "Comments"); outlineRail.ts row name from content ("<text> page <n>", number aria-hidden, .nebula-sr-only text; outline.spec updated); dialog.ts returns focus to the menu button when opened from a menu item.
Codebase note: label-content-name-mismatch flags an aria-label that does not contain the visible text verbatim; prefer names from content.
test:editor 304 green.

### P8-05 — 1054498

Empty sentences: Home "No documents yet. Choose New document to start one."; folder "This folder is empty." (no subfolders) else "No documents in this folder yet."; shared "Nothing has been shared with you."; starred "You have not starred any documents."; trash "The trash is empty. Documents stay here for <config.trash.keepDays> days."; notifications "You have no notifications."; recovery "No documents need recovery."; demo members "Demo data is not loaded."; history (only current row) "No earlier versions yet. Versions are saved as you edit."; share page (owner only + !grantsAccess(generalAccess)) "Only you can open this document."; outline li.nebula-outline-empty "Headings you add will appear here." (OUTLINE_EMPTY); Comments panel empty "No comments.". All as p.muted.empty-state on the server.
Strings live in sp/components (outside Files touched). Tests: outline.spec +1. test:editor 305 green.

### P8-06 — 2f98fd7

sp/app/error.tsx (new; platform convention unverified - digest names none; P8 walk to confirm). not-found.tsx unchanged (already exact). guard.ts: 500 message now "Something went wrong." (no error text); comment documents 404-not-403 via loadFor.
client/ui/errorNotice.ts: showErrorNotice(root, "not_found"|"error", reload?) -> section[role=alert].nebula-error-notice with h2 + sentence + Reload + "Go to your documents"; exports NOT_FOUND_TITLE/TEXT, ERROR_TITLE/TEXT. main.ts readHead catch uses it (code not_found -> 404 wording).
Tests: editor-core.spec +2. test:editor 307 green.

### P8-07 — 2212ef6

client/ui/narrow.ts: NARROW_QUERY "screen and (max-width: 899px)" (screen: print must not switch mode - plain max-width put the line into the PDF), NARROW_TEXT, narrowMode() {narrow, onChange}, applyNarrow(parts, on). main.ts: narrow at load -> read-only, no lock, setup panel closed; widening -> startEditing once; narrowing later -> read-only, widening restores previous editability. CSS .nebula-narrow hides toolbar children except .nebula-narrow-title and [data-narrow-keep] (zoom slot, Comment on selection), outline, setup panel; line hidden in print.
Server: sp/components/shell.tsx details.narrow-menu with a second Rail (shown only below 900 px; side rail hidden); app.css @media screen and (max-width: 899px).
Tests: narrow.spec.ts (5). test:editor 312 green.

### P8-08 — 275eef5

docs/fixtures/demo-docs/q1-2027-operating-plan.md: YAML front matter {key: plan, title, headerText "Tidewater Supply Co. · Draft", threads[], versions[]}; body Markdown with GFM tables, nested lists, [^footnotes] (3), \pagebreak lines before "## 4. Risks", "## 5. Calendar", "## Appendix: October changes". First line is the subtitle paragraph; the title is front matter (P8-10 should make it the title node).
Thread shape: {author key, open, block: start of block text, quote, daysAgo, time "HH:MM", body, replies?[{author, daysAgo, time, body}]}; 4 open (dev exact + maya reply; ines quote "spend the quarter on supplier intake" no longer in block -> paragraph state; renee "Hiring stays frozen"; ines detached via block start "The returns desk moves to the new queue" which no block starts with) + 11 resolved.
Version shape oldest first: {rev, kind import|named|auto|pre_restore|current, label, author, daysAgo, time, blocks (leading block count; current = 0 means all)}: revs 2,18,22,31,35,38,41,42 per History mock.
Placeholders filled with fictional figures; ~2,350 body words; no capitalized "Date".

### P8-09 — 1be8625

docs/fixtures/demo-docs/: supplier-onboarding-policy (supplier-policy, 1 open by maya), checkout-incident-review (checkout-review, 9 open by dev/maya), warehouse-lease-renewal-letter (lease-letter), peak-season-staffing-memo (staffing-memo, 2 open by maya/renee), returns-handbook, board-update-november (board-update), returns-carrier-contract-notes (carrier-notes), vendor-scorecard-template (vendor-scorecard), holiday-shipping-cutoffs. Same front matter as P8-08 (threads may be YAML flow maps; versions []). Mock thumbnail sentences verbatim as the first two paragraphs. Each has at least one GFM table; some numbered/bulleted lists. Note: demo-org.json says plan openThreads 3 but the mock and P8-08 have 4 open (incl. detached) - P8-10 should follow the md.

### P8-10 — 15038db

tools/gen-demo.mjs now also reads docs/fixtures/demo-docs/*.md (js-yaml from eslint's tree + markdown-it + footnote) -> sp/data/demoContent.ts: types DemoAnchor, DemoReply, DemoThread {authorKey, open, anchor, daysAgo, time, body, replies}, DemoVersion {rev, kind, label, authorKey, daysAgo, time, blocks}, DemoContent {key, headerText, blocks: string[], footnotes: string|null, threads, versions}; DEMO_CONTENT: DemoContent[]; demoBody(content, count) -> stored body string (first count blocks, 0 = all, + footnotes). Also docs/fixtures/demo-docs/bodies.json {key: {body, threads[{authorKey, open, anchor, expect}]}}.
Ids: keyPrefix(key) (FNV-1a base36, 8 chars) + index base36 pad 4. Headings: ## -> level 1. Title node from front matter. Plan: 66 body blocks + footnotes; version blocks updated 33/45/51/57/61/63/65/0.
Module ~100 KB, one module; compiler-mem 251 MB. Tests: demo-bodies.spec.ts (4). test:editor 316 green. Regeneration diff clean.

### P8-11 — 10a8afa

sp/data/demo.ts load(): members -> loadFolders (by name+parent among demo folders; ids map) -> loadDocuments (by title among demo docs; rev = newest fixture version rev or 1; body demoBody(c,0) via bodies.writeChunks under bodyKeyFor(id, rev), then documents row bodyKey/size/wordCount; trashedAt for trashedDaysAgo; doc grants + home account homeRole grant via ensureGrant (skips when the member already has a grant on the target)) -> folder grants. Times nowSec - days*86400. status(): stateOf(members, folders, docs-with-body) -> empty|partial|loaded.
Admin page: partial reads "Demo data: partly loaded. Load demo data again to finish."
demoContent.ts gains blockWords, footnoteWords, demoWordCount(content, n) (generator change).
Compiler footgun: a `let x: {id:number}` assigned in if/else branches reads as possibly undefined (F4001); assign plain numbers inside each branch instead.
compiler-mem 257 MB; sf check ok. Not run live yet (P9-05 seeds).

### P8-12 — 4e7aa5b

sp/data/demo.ts load() adds loadThreads (match by doc+blockId+quote+author; comments by count; resolved by doc owner at +1h), loadVersions (snapshots per fixture version below head rev; own chunks bodyKeyFor(id, rev) from demoBody(c, v.blocks); kind mapped by snapshotKind), loadMarks (opens for every demo member on RECENT = plan, supplier-policy, checkout-review, lease-letter, staffing-memo; star plan for Maya; 3 unread notifications for Maya via dedupeKey: comment dev/plan, comment ines/plan, shared renee/staffing-memo). momentOf(nowSec, daysAgo, "HH:MM") UTC, clamped to now-60s. loadDocuments now returns {ids, created}.
compiler-mem 263 MB. Not run live yet (P9-05).

### P8-13 — ea11ab6

tests/editor/demo-plan.spec.ts (4): 9 pages; outline headings 1,1,1,2,2,2,2,4,6,7; page-1 footnote via .nebula-page-overlay > .nebula-page-notes (top / pitch); header on page 2 not page 1 ("Tidewater Supply Co. · Draft" from front matter).
Plan was 8 pages; added appendix "### Measurements to keep" (3 paras + table) -> 9 pages; regenerated bodies.json + demoContent.ts. Pagination rules untouched. test:editor 320 green.

### P8-14 — 2441013

Measurement: lock.heartbeatMs before 30000 -> measured idle 2 write calls/min vs rate.write 30/min; worst-case typing (bursts with idleMs quiet) 10 saves/min vs rate.save 30/min + 2 writes/min; reader editable within 30 s after a normal leave -> after 30000 (kept). lock.ttlMs before 120000 -> measured 3 missed heartbeats tolerated; killed tab holds <=120 s, reader gets it <=150 s -> after 120000 (kept). Recorded in docs/tuning.md; config comments "tuned P8-14: kept".
Note: continuous typing never saves (saver waits idleMs of quiet); worst case is bursts.
Tests: tests/editor/lock-budget.spec.ts (3). test:editor 323 green.

### P8-15 — 256b830

Measurement: snapshot.minIntervalMs before 600000 -> 48 autos per 8h day (one author, saves every save.minIntervalMs), 49 with two authors swapping hourly (8 author_change, each restarting the interval) -> after 600000 (kept). snapshot.keepAuto before 200 -> 4.2 working days of flat-out single-author history; pruneAuto after a simulated month leaves exactly 200 autos, named kept; storage at cap 10/100/400 MB for 50 KB/500 KB/2 MB bodies -> after 200 (kept; platform storage quota undocumented, flagged for human).
docs/tuning.md rows; config comments "tuned P8-15: kept". Tests: versions.test.ts +3 (11).

### P8-16 — d7bda73

Measurement: limits.commentMax before 4000 -> accepted at 4000, refused 4001; max comment 1,955 px tall in a 252 px card -> card body now max-height 240px + overflow-y auto (client/ui/comments.css, outside Files touched), selected card 346 px; 200-thread max payload ~975 KB vs 16 MB transport -> after 4000. limits.quoteMax before 500 -> 0 of 359 demo paragraphs > 500 (max 439); longer selection cut to 500 -> after 500.
docs/tuning.md now covers every SPEC 5 assumption except the film's (added paging.debounceMs from P4-22). Tests: comment-limits.spec.ts (3). test:editor 326 green.

### P8-17 — 1ec038d

README.md: what it is / is not (SPEC 2 goals and non-goals as two paragraphs, film omitted), requirements, deploying (link private Space, CRON_KEY set by the operator, npm ci, build:client, check, space:publish, status, first-run setup, Load demo data), development command table + harness, architecture (module map + request flow; sp/components as in code), how it was built (Kūkulu flight; docs/spikes/README.md, docs/tuning.md, docs/manual-checks.md), license policy (rule 24 list; pandoc-wasm GPL-2.0-or-later), spike tables to drop (spike1Blobs, spike2Texts, spike2Atomic, spike3Chunks, bucket spike3Images). No secrets, Space address or emoji.

### P8-18 — 2083359

tools/walks/phase8.mjs: 8 steps (sandbox doc; axe on 7 id-less routes; axe on /d/<id>/, setup, share, history; keyboard-only: skip link first, Tab to rail "Flight sandbox", Tab to folder's own New document (href /d/new/<folder>/ - not the rail's, to stay in the sandbox), type, Ctrl+/ dialog, Ctrl+S; 390 px: Menu on /home/, reading line, no toolbar, read-only, same page box size; 404 for unknown path and /d/987654321/ with one h1; empty states /starred/ (if empty) and a fresh subfolder; tidy). stopOnFailure=false. Uses @axe-core/playwright (dev dependency). node --check OK; live in P8-19.

### P8-19 — da76e39

Publishes v23, v24 (2 of 3). Bundle 607,666 B raw / 195,360 gzip; compiler-mem 263 MB.
v23 phase8 axe: label-content-name-mismatch on /trash/ "Delete forever" summary; preview textbox unnamed + desk label without role -> fixed (sp/components/listView.tsx aria-label "Delete forever: <title>"; client/ui/preview.ts named read-only textbox + desk role region).
v24 walks: phase1 7, phase2 10, phase3 8, phase4 7, phase5 8, phase6 14 (after walk fix: Priya may also see the demo plan, since phase1's Load demo data now creates demo documents), phase7 6, phase8 8. All green.
Note: the live Space now holds the demo documents (phase1 presses Load demo data).

### P8-20 — 64a0978

docs/manual-checks.md "## Phase 8": keyboard-only on every route; every route at 390 px; screen reader names the editor regions; tuning.md reasons hold + platform storage quota question. Each NOT VERIFIED (human).
Push: build/2026-12-10 pushed to origin.
Manual check: NOT VERIFIED (human)

### P9-01 — 381eeb3

tools/seed.mjs (npm run space:seed): completeSetup; /admin/ Load demo data until "Demo data: loaded" (<=5 presses); counts (People/Documents count-value) equal after one more press; planId from home's /shared/ tr[data-title="Q1 2027 operating plan"]; letterId via viewAs("Maya Lindqvist") /home/ tr[data-title="Warehouse lease renewal letter"], always returnToSelf; writes .flight/seed.json {planId, letterId, people, documents}. Lines "ok  <step> - detail" / "FAIL ..."; exit 4 no session, 1 on failure. package.json script space:seed added.

### P9-02 — cf2dc64

tools/smoke.mjs (npm run space:smoke): reads .flight/seed.json {planId, letterId}; routes /, /home/, /shared/, /starred/, /trash/, /notifications/, /admin/, /setup/, /join/ -> 200 + one h1 after redirects; /d/<plan>/ and setup/ -> 200, one h1, data-page-count 9 after settling; history/ -> 200; share/ -> 404 for the home account (editor) and 200 as Maya (owner) via View as; /admin/ as Dev -> 404; /d/<letter>/ as Tomas -> 404. returnToSelf in finally. Exit 1 first failure, 4 no session. Script space:smoke added.

### P9-03 — 9401799

tools/walks/personas.mjs (node tools/walk.mjs personas; viewport 1800x1000; stopOnFailure false): EXPECTED table per persona (Maya, Ines, Dev, Renee, Priya, Tomas) over 18 checks (home/shared/admin/editor/setup/share/history answers; toolbar, Comment (.nebula-comment-float present), reply box + Resolve on another's card (Dev's, Renee's for Dev), History/Share links, setup Left field enabled, Download Word file, setup Print, Take over (expected nowhere), Move to trash on plan row). Reads planId from .flight/seed.json. Last step writes docs/persona-walk.md (contradictions first, table expected/observed) and fails on any contradiction.

### P9-04 — b6c52f2

Publish v25 activated (1 of 3); compiler-mem 263 MB. Walks in order on v25: phase1 7, phase2 10, phase3 8, phase4 7, phase5 8, phase6 14, phase7 6, phase8 8 - all passed.

### P9-05 — d1b0942

npm run space:seed exit 0: setup done earlier (Phase 1); 0 presses (already "Demo data: loaded" from phase1 walks); counts equal before/after the extra press: 10 people, 73 documents; .flight/seed.json planId 45, letterId 48. Plan page count in the live editor: 9. No publish.

### P9-06 — 8bcbcb3

Smoke on v25 failed at /setup/ (404 for an active member once the org exists). Fix: sp/app/setup/page.tsx redirects to / when an org exists (/ routes on). Publish v26 (1 of 3). Smoke on v26: 15 lines all ok, exit 0 (plan editor + setup 9 pages; share 404 for home editor, 200 as Maya; /admin/ 404 as Dev; letter 404 as Tomas).

### P9-07 — 47c9255

Persona walk v26: 6 contradictions (no reply/Resolve) - root cause: sp/data/demo.ts loadDocuments never filled its key->id map for documents (P8-12's insertion had silently not applied), so threads/versions/opens/star/notifications were never loaded. Fixed (ids.set for every document). v27 (1 of 3); space:seed again (10 people, 73 docs unchanged); plan now 4 open / 1 detached / 11 resolved. Persona walk v27: 7 passed, docs/persona-walk.md "None". Policy unchanged.
Lesson: verify Python str.replace edits actually matched (assert) - the P8-12 edit used replace without assert.

### P9-08 — 8ab9ff4

tools/cron-once.mjs: reads CRON_KEY from .flight/env (memory only), spawns node tools/sf.mjs crons run /api/cron/daily/scheduled --header "authorization: Bearer <key>" --json as argv, prints only statuses; then GET without header via session expecting 404.
Outcome: Cron: NOT RUN (human) - no .flight/env / CRON_KEY in this checkout. Note: spacefast.config.ts declares no cron schedule; sf crons run may need the path declared (human to confirm).

### P9-09 — 11dabcc

docs/manual-checks.md "## Phase 9": Tidewater with ten documents; plan nine pages, 4 open/1 detached/11 resolved, eight versions; View as each persona vs docs/persona-walk.md; cron with CRON_KEY (may need a cron declaration in spacefast.config.ts); drop spike tables; decide whether to open the Space. Each NOT VERIFIED (human).
Push: build/2026-12-10 pushed to origin.
Manual check: NOT VERIFIED (human)

### P10-01 — a4a0b6c

Read all listed HyperFrames/media-use references and docs/platform/sextant-video. video/STORYLINES.md: A "One plan, from a blank page to print" (PICKED), B "The printout comes first", C "Twelve attachments, one document". video/SPEC.md: spec.md template plus a full restatement of SPEC 6.9 (viewer, 10 chapters, owner decisions, script/narration/capture/look/motion/sound/structure/captions/review/render/delivery).
Tools: hyperframes 0.10.34 via ~/.claude/skills/hyperframes/scripts/plugin-cli.mjs (no project-local install); ffmpeg and ffprobe present. ELEVENLABS_API_KEY NOT present in the run environment, so narration (later task) will block per the owner decision unless the operator provides it.

### P10-02 — e9dcc49

video/ scaffold: index.html (root "main", desk, @font-face Geist 400/500/600 + Source Serif 4 400/600 from @fontsource, colour/font variables, GSAP from video/vendor/gsap.min.js = devDependency gsap@3.15.0), hyperframes.json and meta.json from `hyperframes init` (run in scratch; its package.json with preview/share scripts and CLAUDE.md/AGENTS.md dropped), film.config.json with exactly the SPEC 5 keys.
video/tools/hf.mjs: runs the CLI via ~/.claude/skills/hyperframes/scripts/plugin-cli.mjs --cli-version 0.10.34 and refuses preview/publish/cloud/feedback/open/events/share/auth login. Later tools should call hyperframes() from it.
video/tools/lint.mjs: determinism, ease stated, move/scale tween >= 0.3 s (literal duration required), app imports only sp/lib/config.ts; self-tests on every run. Exports lintText/tweens for growth.
Scripts: video:check = lint.mjs && hf.mjs lint video; video:render / video:verify are stubs (exit 1) until P10-25. Gotcha: an import-like string literal in video/ trips the video-imports-only-config constraint, so lint.mjs builds its fixture imports with a joined "from".

### P10-03 — b8cd06a

video/script.json: top-level array, 53 scenes over chapters 1-10, 1000 spoken words, 5360 chars, est. ~427 s (lint: 2.5 words/s + 0.5 s per scene). Scene ids cN-topic; shot ids chN-state (P10-05 must define exactly these: ch2-new-doc, ch2-ruler, ch2-type-title/-heading/-paragraph, ch2-style-menu, ch2-list, ch2-table, ch2-insert-menu, ch2-zoom-two, ch2-zoom-back, ch2-last-line, ch3-plan, ch3-outline, ch3-page4, ch3-footnote, ch3-header, ch3-wordcount, ch3-find, ch3-replace, ch4-saved-a/-b, ch4-editing-line, ch4-recovered, ch4-history, ch4-preview, ch4-restore, ch5-share, ch5-org, ch5-aiko-add, ch5-aiko-added, ch5-priya, ch5-renee, ch6-dev-select, ch6-dev-comment, ch6-maya-card, ch6-reply, ch6-rewrite, ch6-detached, ch6-resolve, ch6-notifications, ch7-import, ch7-imported, ch7-setup, ch7-repaginated, ch7-pdf, ch7-download, ch8-people, ch8-wren-pending, ch8-wren-approved, ch8-transfer, ch8-audit). Chapters 1 and 9 name no shots; ch10 reuses ch2-last-line.
Optional key "fallback" (number-free text) required when text carries {fact:...}; only c9-facts uses tokens: tasksDone, tasksTotal, testsPassing.
lint.mjs: lintScriptData (schema, budget, banned words incl. superlatives/dates/prices/customer, 12-30 words, chapters 1-10, length estimate, no question after ch1, tracked changes only negated, no digits in ch9) with self-tested faults.

### P10-04 — 350cad5

video/tools/facts.mjs -> video/facts.json {tasksDone, tasksTotal, tasksBlocked, unitTests, editorTests, testsPassing, reviewRounds, tables}; --no-tests reuses previous test counts. A full run takes about 4.5 min because of test:editor (326 editor + 616 unit = 942).
video/tools/build.mjs -> video/timeline.json {provisional, total, scenes[{id, chapter, start, duration, voiceStart (0.25, scene-relative), voice, text (facts filled or fallback), shots, words[{word,start,end} voice-relative]}]} and index.html between <!-- build:start/end --> markers: hosts only for existing compositions/<id>.html; narration <audio id="vo-<id>"> only when not provisional; root data-duration = total. Exports timeline/fillFacts/hostBlock for reuse. --check mode.
Provisional now: 53 scenes, 453 s. Rerun `npm run video:build` before render so chapter-9 counts are current.

### P10-05 — 3f76f7e

video/shots.json: {note, shots[52]}; each shot has id chN-*, persona (display name or null = home account), path with {plan},{filmFolder},{filmDoc},{importDoc},{sentRev}, steps, optional after, targets, writes, fullPage, optional closeUp/navigate/note.
video/tools/capture.mjs: live via tools/lib/browser.mjs openSession/viewAs (exit 4 "Session: UNAVAILABLE (human)"); per shot <id>.png/.json (targets in image CSS px, page size and scroll, caret), stills <id>-NN.png for typed words and "still" steps, closeup at DSF 3 via CDP, ch7-pdf.pdfpage.png via pdftoppm; runtime ids in assets/captures/state.json; manifest.json + tracked video/capture.lock.json (files, px sizes, sha256, source). Flags: --resume, --only <id>, --static (harness), --fresh-film. Refuses to retake a written shot without --resume. Always returns to the home account.
Smoke: --only ch3-plan worked live (outputs removed). Live pages show the "Viewing as ... (demo)" bar and Spacefast's floating badge at the bottom left; both are real UI.
Script fix: c6-detached now describes paragraph attachment.

### P10-06 — blocked

BLOCKED: The preconditions hold: .flight/seed.json exists and npm run space:smoke passes (15/15). However, the Claude Code auto-mode permission classifier denied `npm run video:capture`, because the capture writes to the live Space: it creates the Film folder and draft, edits the plan, adds a share grant, comments, approves Wren and transfers a document. That denial is the operator's permission system, so it was not worked around. The --static harness fallback was not used either, since SPEC allows it only when the session fails twice or the Space is unseeded. Fix: the operator runs `npm run video:capture` (about 30 min; continue with `-- --resume` after an interruption) or allows it for the flight, then commits video/capture.lock.json. The tool itself was smoke-tested on a read-only shot (P10-05).

### P10-07 — 80c540e

video/tools/narrate.mjs: ElevenLabs with-timestamps per scene (voice/model/format from film.config.json, fixed VOICE_SETTINGS, previous_text/next_text); writes assets/narration/<id>.mp3 + <id>.json {id,key,duration,words}; tracked narration.lock.json {scenes[{id,key,characters,duration}]}; ledger .flight/narration-ledger.json, refuse before send past maxSpendChars. Exit codes 1 refused, 2 no key, 3 ElevenLabs failed. --dry-run: 53 scenes, 5326 chars, under 24000. The key is absent from this environment.

### P10-08 — blocked

BLOCKED: Narration: BLOCKED. ELEVENLABS_API_KEY is not set in this run's environment, and `npm run video:narrate` exits 2 without sending anything. Per the owner decision, no other voice or engine is used. Fix: the operator exports ELEVENLABS_API_KEY and runs `npm run video:narrate`, then `npm run video:build`, and checks that the total falls within 360 to 480 s. The dry run shows 5326 of 24000 characters needed.

### P10-09 — 0fa32ae

video/lib/look.css: tokens (--nd-desk/sheet/ink/accent/highlight, display/body fonts, shadow) and classes nd-desk, nd-sheet (680x880), nd-sheet-front/back, nd-frame (240,90,1440x900, r16), nd-cam, nd-ring (2px accent with 45% dim shadow), nd-label, nd-display. video/lib/paper.js: window.NDPaper {FRAME, MIN_MOVE, dur, slideOn, slideOff, turn, view(img, box, zoom) -> {x,y,scale}, place, glide, drift, ringBox, highlight}. Both are loaded in index.html <head>. compositions/shared/paper.html (id paper) and frame.html (id frame, variables src/imgW/imgH/box) were verified by snapshot of a scratch host. Lint: eases must be named strings, and back/elastic/bounce are refused.

### P10-10 — 3aae488

video/lib: camera.js NDCamera {needsCloseUp(img, zoom), follow(tl, cam, img, cues[{at,box,zoom}], start, end, maxFreeze) -> end state, reveal(tl, nextStill, at, region, img)}; pointer.js NDPointer {LEAD 0.2, moveTo(tl, el, from, to, changeAt, s), press, show, hide}; caret.js NDCaret {run(tl, stills[{el,caret}], caretEl, at, cadence, state|null, dsf), blink}; highlight.js NDHighlight {ring, cue(scene, phrase) from timeline words, label(tl, wordEls, at, "words"|"ink"|"line")}. All are loaded in index.html. shared/camera.html (id camera) and shared/pointer.html (id pointer) were verified by snapshot of a scratch host. Gotcha: a later fromTo needs immediateRender:false, or its start state shows at frame 0. Lint: a capture scene must attach a camera move.

### P10-11 — skipped

SKIPPED: depends on P10-08

### P10-12 — skipped

SKIPPED: depends on P10-08

### P10-13 — skipped

SKIPPED: depends on P10-08

### P10-14 — skipped

SKIPPED: depends on P10-08

### P10-15 — skipped

SKIPPED: depends on P10-08

### P10-16 — skipped

SKIPPED: depends on P10-08

### P10-17 — skipped

SKIPPED: depends on P10-08

### P10-18 — skipped

SKIPPED: depends on P10-08

### P10-19 — skipped

SKIPPED: depends on P10-08

### P10-20 — skipped

SKIPPED: depends on P10-08

### P10-21 — skipped

SKIPPED: depends on P10-20

### P10-22 — skipped

SKIPPED: depends on P10-08

### P10-23 — 4725f6a

video/README.md written: purpose, files table, rebuild steps (video:build, capture [writes, runs once, --resume/--fresh-film/--static], narrate [key, ledger, --dry-run], captions, check, render, verify) and what each needs; ignored media; owner decisions. It notes that captions/render/verify come from later tasks (P10-21, P10-25, which are skipped behind the blocked narration).

### P10-24 — skipped

SKIPPED: depends on P10-21

### P10-25 — skipped

SKIPPED: depends on P10-24

### P10-26 — skipped

SKIPPED: depends on P10-08

### P10-27 — d0ef7f1

Film NOT rendered: no video/out/nebula-docs-walkthrough.mp4, so no duration or size to record. Capture source: none (P10-06 blocked because the host permission classifier refused the live-writing capture). Narration spent: 0 characters (P10-08 blocked, no ELEVENLABS_API_KEY). Upload: NOT DONE (human). docs/manual-checks.md "## Phase 10" lists the operator steps. Branch pushed.
Manual check: NOT VERIFIED (human)

### P4-18 — unblocked (round 1)

The blocker is the print layout, not the fidelity test. client/platform/print.ts took the gaps out of one continuous flow and let Chromium cut pages, so Chromium fragmented the table itself. SPEC 6.5 and the digest's Print recipe require one paper-sized block per computed page with break-after: page. R1-05 rebuilds the print layout that way; if R1-05 is not done yet, do R1-05 first. Then write tests/editor/fidelity.spec.ts exactly as P4-18 specifies (all five fixtures, the same page count and the same first and last eight words per page, then zoom 50 and 200), with pdfjs-dist 6.5.438 as the digest names, and keep the fixes already committed in 4493aae. Do not weaken the comparison. If tables still fails on the new layout, list the failing pages and block again.

### P4-20 — unblocked (round 1)

reopened: it was skipped because of P4-18, which is open again

### P4-18 — a090089

tests/editor/fidelity.spec.ts: 10 tests (5 fixtures x {PDF pages equal editor pages, identical at zoom 50 and 200}), all green.
Done on the R1-05 print layout, committed just before in 20303f0 (subject R1-05:) because the unblock reason required R1-05 first and task_next handed P4-18 first.
Exclusion rule (both sides): words in .nebula-page-overlay (header, footer, numbers, drawn notes, repeated table headers), ol.footnotes and table th, collected per text node (textContent glues a note's last word to the next number), plus bare numbers /^\d+\.?$/ (footnote markers are CSS counters).
Comparison: pageReport's eight words less excluded ones vs PDF filtered words at the same positions; only pages that start or end on a table's own header row compare fewer than eight.
Fixes from 4493aae kept (pageReport midpoint, harness loadFixture/?fixture=, lib/pdfText.ts with pdfjs-dist 6.5.438).
Codebase note: textContent of the overlay concatenates pieces without spaces; walk text nodes.

### P4-20 — 3e7c727

tests/editor/paging-budget.spec.ts: "median repagination on plain-50 is within the paging budget" (50 keystrokes mid-document, keydown to data-page-count write; prints median/p95).
Measurement on the harness, three runs: median 93/91/94 ms, p95 105/105/107 ms, max 111 ms (60 ms of it is paging.debounceMs).
paging.budgetMs 150 -> 150; paging.debounceMs 60 -> 60 (no code or value change; p95 ~45 ms under budget).
docs/tuning.md: two P4-20 rows appended (the P4-22 live rows kept).
sp/lib/config.ts untouched.

### R1-01 — 71315f4

sp/lib/policy.ts: export grantCanEdit(role: GrantRole) (plain if, true only for "editor").
sp/data/threads.ts namedEditors: doc and folder grants use grantCanEdit; the typed "editor" constant and roleRank import are gone.
tests/lib/policy.test.ts: "grantCanEdit is true only for an editor grant".
docs/kukulu.json policy-literals-in-policy: new alternative for `const x: GrantRole|Access|OrgRole|MemberStatus|DocRole = "<rule 7 literal>"`; shouldMatch adds the original line, shouldNotMatch adds the let default and the GRANT_ROLES list. Whole tree: no hits. compiler-mem 264 MB.

### R1-02 — 33dd820

sp/components/ imports sp/lib only (plus each other). Bound forms moved unchanged into new sp/app/forms.tsx (builders: docRowMores, newFolderForm, folderCreateForm, folderManagePanel, trashRestoreForms/trashDeleteForms, peopleRoleForms/peopleActionForms, joinCodeForm, defaultAccessForm, loadDemoForm, viewAsForms, transferForms, recoveryRestoreForms, accessChanges, addPersonForm, versionCopy/Restore/Name/NonceForm).
sf check F4001 refuses a function passed as a prop ("holds functions ... can't be used as a value in PHP"): render-function props are impossible, so pages pass elements (one per form, or an array per row indexed by map((r, i))).
Also touched sp/components/adminPage.tsx (pass-through, not in the list); accessTable exports AddFields.
docs/kukulu.json: ui-imports-core-only paths [sp/components/] (+ createFolder shouldMatch; old tree: 9 files hit, now 0); data-layer-imports and actions-never-import-app forbid components/ (+ DocRow shouldMatch).
Not yet live: R1-06 must walk home, folder, shared, starred, trash, admin, share and history pages (forms post as before).
Codebase note: SpacePress compiles server JSX to PHP; values holding functions cannot be passed or stored (F4001), only called.

### R1-03 — c7c4ca6

tests/client/paging.test.ts: new describe "paginate continuation pages" with the three named cases (100 px page, 10 px lines; table [20 header, 8x10] after 50 px; 21-line and 20-line paragraphs).
Mutation check by hand on client/lib/paging.ts (restored each time): used = 0 (:180), kept = fit (:147), rest < textHeightPx (:141) each fail exactly their new case. paging.ts unchanged.

### R1-04 — 9845dbb

tests/client/links.test.ts: "a href with a control character is dropped" (https with \n, https with \u0000, mailto with \t -> null).
Mutation check by hand: deleting the < 0x20 guard in client/lib/links.ts fails the new case; file restored, unchanged.

### R1-05 — 7b502af

Code in 20303f0 (done ahead, during P4-18, whose unblock reason required R1-05 first); 7b502af is an empty record commit.
client/platform/print.ts enterPrintLayout: one div.nebula-print-page per computed page (pageBox size, border-box, overflow hidden, break-after page, last auto) in div.nebula-print-pages after the sheet; each holds a deep clone of the one-column sheet at top -k*(H+gap), minus top-level blocks starting below the window and overlay pieces of other pages; ids and contenteditable stripped; two-page pieces back at data-one-top/left. Live sheet gets nebula-print-hide. printDocument awaits decode() of the clones' images. Gap removal and --nebula-print-gap no longer used (pages.css still reads the var with 0 default; harmless, outside files).
client/ui/print.css: .nebula-print-pages hidden on screen, shown in print.
tests/editor/print.spec.ts: the two named tests (both fail on the old layout, checked); zoom test uses .nebula-sheet .first() (clones are sheets too during print).
Fidelity on all five fixtures passes on this layout (P4-18).

### R1-06 — ac580d4

Publish: v28 activated (1 of 3), message R1-06; build:client ok, sf check ok.
Smoke on v28: 15/15 ok (/d/45/ 9 pages).
Walks on v28: phase1 7 passed; phase2 10 passed (R1-02 library forms post: rename, star, move, trash/restore); phase4 7 passed (live PDF page count equals the editor's on the R1-05 print layout); phase5 8 passed (history forms); phase6 14 passed (share forms, admin recovery list); personas 7 passed, no contradiction.
No re-seed, no schema change, session returned to the home account.
docs/publish-log.md: one line.
Push: done by kukulu_run_finish at the end of the round.
Manual check: NOT VERIFIED (human)

### P10-06 — reopened

REOPENED: The operator authorized the capture and it was run from the controller session: `npm run video:capture` completed, 52 shots, source live, and video/capture.lock.json is committed in 6e0be83. Stills are in video/assets/captures/. Do not run the capture again (shots that write are never retaken). Three fixes were made while capturing, in the same commit: heading targets in video/shots.json use h2, the outline row target accepts any aria-current value, and holdLockAs in video/tools/capture.mjs keeps the holder's page open until releaseLockAs.

### P10-12 — reopened

reopened: it was skipped because of P10-06, which is open again

### P10-13 — reopened

reopened: it was skipped because of P10-06, which is open again

### P10-14 — reopened

reopened: it was skipped because of P10-06, which is open again

### P10-15 — reopened

reopened: it was skipped because of P10-06, which is open again

### P10-16 — reopened

reopened: it was skipped because of P10-06, which is open again

### P10-17 — reopened

reopened: it was skipped because of P10-06, which is open again

### P10-18 — reopened

reopened: it was skipped because of P10-06, which is open again

### P10-20 — reopened

reopened: it was skipped because of P10-06, which is open again

### P10-21 — reopened

reopened: it was skipped because of P10-20, which is open again

### P10-24 — reopened

reopened: it was skipped because of P10-21, which is open again

### P10-25 — reopened

reopened: it was skipped because of P10-24, which is open again

### P10-08 — reopened

REOPENED: The operator supplied the ElevenLabs key and narration was run from the controller session: `npm run video:narrate` narrated 53 of 53 scenes, 5326 of 24000 characters spent, and video/narration.lock.json is committed in 6e0be83. Audio and word timings are in video/assets/narration/; the ledger is .flight/narration-ledger.json. ELEVENLABS_API_KEY is still not in the subagent environment, so do not run video:narrate again; run `npm run video:build` for the real timings and check the total length.

### P10-11 — reopened

reopened: it was skipped because of P10-08, which is open again

### P10-19 — reopened

reopened: it was skipped because of P10-08, which is open again

### P10-22 — reopened

reopened: it was skipped because of P10-08, which is open again

### P10-26 — reopened

reopened: it was skipped because of P10-08, which is open again

### P10-06 — 2b8e76f

Capture ran live from the controller session (6e0be83): source live, 52 shots; video/capture.lock.json lists all 52 and every shot has .png and .json under video/assets/captures/ (170 files with stills). Not re-run. This commit (2b8e76f) is empty and only marks the task.
Read ten captures as images (ch2-table, ch2-type-heading, ch3-footnote, ch3-find, ch4-history, ch5-aiko-add, ch6-maya-card, ch7-repaginated, ch8-wren-pending, ch8-audit); each shows its named state.
DEFECT: from ch2-type-heading on, the Film draft heading reads "Where we areWhere we are" (the text was typed twice), visible in later ch2 shots and the outline. It was a written shot, so it was not retaken. Fixing it needs a fresh Film draft (--fresh-film) and a re-capture of ch2, which only the operator can approve.
Identical sha256 pairs (ch2-new-doc/ch2-ruler, ch3-plan/outline/wordcount, ch4-preview/restore, ch5-share/org, ch5-aiko-added/renee) are the same screen with different targets. That is expected.

### P10-08 — 115f22e

Narration came from the controller session (6e0be83): 53 of 53 scenes, 5326 of 24000 characters spent. Not re-run here.
npm run video:build: 53 scenes, total 417.556 s, within 360 to 480 s; the timeline is no longer provisional. The shortest scene is 6.25 s, and every scene has an .mp3 and a .json with word timings.
Facts at this build: tasksDone=197/213, unitTests 621, editorTests 339 (960 tests), reviewRounds=1. Rerun video:build before render so these are final.
Interpretation: video/facts.json (regenerated by video:build) was committed alongside the files the task touched.
Note: npm run check emits gitleaks "generic-api-key" warnings (warnings only, exit 0) on the narration.lock.json cache keys, which are hashes and not secrets.

### P10-11 — be8a923

The three drawn scenes are in video/compositions/ch01/<id>.html: c1-question (the sheet rises, the question arrives word by word, and a page, people and a house draw in on their cues), c1-today (the question greys on "Word", and three copies slide out with drawn arrows, then back), and c1-name (the question leaves, the last word blurs into the name, corner margins draw in on "paged", a browser draws in on "browser", and the page turns at the end, leaving a blank sheet).
Infrastructure later chapters use:
- build.mjs mounts compositions/ch<NN>/<id>.html (or the flat path).
- build.mjs writes video/lib/film-data.js (window.NDFilm {source, maxFreeze, total, scenes{id: timeline scene}, shots{id: {file, image, dsf, page, targets{name: box CSS px}, caret, frames[{file,label,caret}], closeUp?}}}). Rerun `node video/tools/build.mjs` after adding scenes.
- video/lib/scene.js NDScene {scene, shot, phrase, firstSentence, cue, voiceEnd, spans}.
Lint gotcha: a position or scale tween with a computed duration must use window.NDPaper.dur(...).
The hf lint warning "subcomposition_blanks_before_host" on the first host is expected while later scenes are missing.
Snapshots: `cd video && node tools/hf.mjs snapshot --at t1,t2,...` writes to video/.hyperframes/artifacts/snapshots/<uuid>/contact-sheet.jpg.
Interpretation: the question is set at 68 px (not 84) to fit the sheet.

### P10-12 — df84cf2

Seven scenes in video/compositions/ch02/: c2-new, c2-ruler, c2-type, c2-styles, c2-list-table, c2-more, c2-zoom.
New shared lib video/lib/shot.js (NDShot, loaded in index.html) works in image px inside the camera layer:
- box(shot, target, padCss), union, wide(img, top), glide(tl, cam, img, from, cues[{at, state|box,zoom}], to|null, end), reveal(tl, el, at, region|null, img), ring(tl, el, at, until, box, scale), mid, point(tl, el, from, to, changeAt, scale, secs, again), away, type(tl, stills, caret, from, until, scale, dsf), stillsOf(shot, root).
look.css adds .nd-over, .nd-caret, .nd-pointer, .nd-turn/.nd-face/.nd-face-back, .nd-frame-turn/.nd-frame-face (a frame that turns over at a chapter end).
Conventions: every scene starts and ends on the wide view, so there is no jump at a seam. Each <img> carries data-file="assets/captures/..." because mounting inlines the src as a data URI.
Chapter seams: ch1 to ch2, the sheets leave as the frame slides on. ch2 to ch3, c2-zoom turns its frame over onto ch3-plan.png, so c3-plan must start with ch3-plan at the wide view in a plain .nd-frame (the turned page's back slides away).
Debug a scene error with `cd video && node tools/hf.mjs check --json`: runtime.findings lists composition script errors, and a scene that throws freezes at its untransformed state.
Capture defect: the doubled heading "Where we areWhere we are" is visible in ch2 and later Film shots (see P10-06).

### P10-13 — a469a6f

Five scenes in video/compositions/ch03/: c3-plan, c3-jump, c3-footnote, c3-count-find, c3-replace. Each named element is ringed on its cue and carries a label below the frame (top 994, 28 px, spans start at opacity 0).
NDShot additions: label(tl, el, sceneId, words, at, until, style). box() throws for a target outside the capture.
Gotcha: capture targets are viewport px, and the plan page is 1093 tall in a 1000 viewport, so the status bar (page and word count) is only in the 93px-scrolled shots (ch3-page4, ch3-header). The outline is a fixed sidebar and does not move when the page scrolls.
build.mjs adds closeUp.image {width,height} from the PNG header: the close-ups are DSF 2 (190x58 for 95x28 CSS), not the 3 the json says. No scene uses a close-up yet, since every zoom fits under 1:1.
Chapter seams: ch2 to ch3 is a page turn (c3-plan's back slides away left). ch3 to ch4 is a sheet sliding on: c3-replace ends with a sheet showing ch4-saved-a.png at the wide view, so c4-saved starts with ch4-saved-a wide in a plain .nd-frame.

### P10-14 — 5c27ac5

Six scenes in video/compositions/ch04/: c4-saved, c4-editing, c4-recovered, c4-history, c4-preview, c4-restore. Snapshots were read across all six.
NDShot additions: hover(tl, el, from, to, at, scale, secs) points without pressing; caretAt(tl, el, caretCss, dsf, at, scale); grow(tl, el, at, fromRegion, toRegion, img) widens a revealed still's clip.
HyperFrames lint warns duplicate_media_discovery_risk when one scene has two <img> with the same src. Use grow() instead of a second copy.
Chapter seam ch4 to ch5: c4-restore's frame slides off upward (slideOff), uncovering ch5-share.png at the top-wide view in a plain .nd-frame (#c4-restore-next), so c5-share must start on ch5-share wide (H.wide(img, true)).
hf check can fail with "Browser process did not exit after forced shutdown"; a rerun passes. This is a flaky tool, not a scene error.

### P10-15 — 9c87802

Five scenes in video/compositions/ch05/: c5-share, c5-org, c5-aiko, c5-priya, c5-renee. Snapshots were read, including 187.6 s (Priya's guest row ringed, label "Priya is a guest").
Interpretation: the pointer acts only in c5-aiko, the one captured action. It goes to points within the measured add-form box, since the controls were not measured one by one. Priya's row is placed from the pitch of Aiko's and Renee's measured rows.
Gotchas:
- ch5 captures are full-page (3200x2082 and 3200x2100). Start and end on H.wide(img, true), and pass the overlay's own image to H.reveal for a whole-image wipe when heights differ.
- gen naming: a scene with turn_next already owns the id <scene>-next (the next frame), so no overlay suffix may be "next" in such a scene.
Chapter seam ch5 to ch6: a page turn onto ch6-dev-select.png at the top-wide view, so c6-dev must start there with the turned back sliding away, as in c3-plan.

### P10-16 — f0948e6

Eight scenes in video/compositions/ch06/: c6-dev, c6-role, c6-card, c6-reply, c6-detached, c6-resolve, c6-notify, c6-no-tracking. Snapshots were read across all eight.
Interpretation:
- The "Viewing as" bar is scrolled out of the ch6 captures, so the persona change is carried by the narration and the label "Back as Maya".
- Off-viewport targets: ch6-detached paragraph (y -11) and ch6-resolve resolved (y -978). The paragraph is ringed from ch6-rewrite's measurement at the same scroll; resolve has no ring.
- The Resolve and Reply controls were not measured, so the pointer targets the measured card or reply box.
Gotcha: H.glide starts each glide 0.9 to 1.4 s before its cue. When two cues are close, the camera leaves the first target early, so ring windows must end before the next glide starts.
Chapter seam ch6 to ch7: a sheet slides on carrying ch7-import.png at the top-wide view, so c7-import starts there in a plain .nd-frame.

### P10-17 — 3f0e900

Six scenes in video/compositions/ch07/: c7-import, c7-imported, c7-setup, c7-print, c7-download, c7-roundtrip.
c7-print side by side: one scale s = floor(888/2112) for both pages. The editor capture's page box sits at frame x 40 (camera state {x: 40 - page.x*s, y: 6 - page.y*s, scale: s}), and the PDF page (ch7-pdf.pdfpage.png, 1632x2112, the same pixel scale as the DSF-2 capture) sits in a desk-coloured panel at frame x 735, top 6. Both tops are level, verified in snapshots at 294.5 to 297 s. The camera holds still while paired; rings in frame px use a second ring element outside the camera layer.
Interpretation:
- The imported table and footnotes are below the fold (y 30759 and 3034), so the outline carries the structure.
- Round trip: there is no Word capture, so the outline is ringed.
- The Download button is only hovered, since the download shows no visible change.
Chapter seam ch7 to ch8: a page turn onto ch8-people.png at the top-wide view (a full page, 3200x9416), so c8-people starts at H.wide(img, true) with the turned back sliding away.

### P10-18 — 618feb0

Four scenes in video/compositions/ch08/: c8-people, c8-wren, c8-transfer, c8-audit. The admin captures are full pages (about 9400 px), so the camera travels from the top to each measured section.
Interpretation:
- Approve sits at the right end of Wren's measured row.
- The transfer controls were not measured. The first recovery row sat where the measured status line stands, with its select and button at 42% and 53% across the recovery section.
- The point that admins see titles and owners, never the text, is made by ringing that measured note (ch8-audit "note") with the label "without opening or reading them".
Also fixed here (ch05/ch07, outside Files touched): hyperframes check craft warnings for labels leaving too early, and a gsap_tween_tail on a too-short ring window. `node tools/hf.mjs check --json` now reports only the expected dead_stretch over unbuilt ch9/ch10 and the first-host lint warning.
Chapter seam ch8 to ch9: an ink sheet (#16181D, full 1920x1080) slides up over everything (expo.out 0.9 s, ending at scene end), so ch9's first frame must be full ink ground.

### P10-19 — ecb674c

Six drawn scenes in video/compositions/ch09/ on the ink ground. One diagram (the same SVG in every scene file) grows a part per named thing via data-scene/data-cue attributes, with labels from NDScene.phrase, and a slow push carried across scenes. The counts come from the scene's filled text, matched by the regexes "(\S+ of \S+ planned tasks)" and "(\S+ tests passing)"; when the facts are missing, the fallback sentence is shown. No number is typed.
Seams: in, from c8's ink sheet; out, the ink lifts (exit 0.6 s), uncovering the desk with a frame of ch2-zoom-back.png. The camera there settles from a 1.03 view to wide, so c10-last starts at H.wide(ch2-zoom-back) on that image.
HyperFrames gotcha: a tl.set(...opacity 0) at position 0 does not render at frame 0. Hide later elements with el.style instead.
KNOWN ISSUE for P10-25 and the operator: c9-facts audio says "181 of 207 ... 942 tests" (synthesized with old facts) while the screen and captions use the current facts.json (197/213/960). Before render, run video:build with the final facts, then video:narrate (re-synthesizes only c9-facts, about 80 characters, which needs ELEVENLABS_API_KEY), then video:build again. The cues in c9-facts use "finished" and "passing", not the numbers.

### P10-20 — f42b480

Three scenes in video/compositions/ch10/:
- c10-last: ch2-last-line stills over ch2-zoom-back, with the caret.
- c10-recap: three script clauses as labels in three entrance styles; then the frame slides off onto the sheet.
- c10-close: drawn on the ch1 sheet. The name lands on its cue, the closing line lands word by word ahead of the voice, and the name turns accent; the last 2.5 s (maxFreeze) hold still.
The last frame shows "Nebula Docs" and no address (snapshot 417.5 s). All 53 scenes are now mounted: video:check reports 0 errors and 0 warnings, and hyperframes check is ok.
Interpretation: the 2.5 s final hold beats landing every closing word on its spoken word, because scene length is fixed by build.mjs (voice plus 1 s air). In ch09, the dimmed diagram in c9-built and c9-facts is data-layout-ignore (it is decoration behind the counts).
Chapter seams: 1-2 slide on, 2-3 turn, 3-4 sheet slides on, 4-5 slide off, 5-6 turn, 6-7 sheet slides on, 7-8 turn, 8-9 ink sheet up, 9-10 ink lifts. Within ch10, the frame slides off onto the sheet.

### P10-21 — 7de95eb

No bed: `node video/tools/hf.mjs auth status` reports not signed in, which sound.json records (bed.present false).
Interface sounds come from media-use's bundled set: click-soft on pointer presses and key-press under typing, three rotated takes each. That is 75 events, declared in video/sound.json as {scene, sound, at:[cue|null, offset] | run:{from, until, count, pick?}}. mix.mjs resolves them from timeline.json the way the scenes do and writes <audio id="sfx-NNN"> clips between <!-- sound:start/end --> in index.html, each on the lowest free lane from track 3.
video/tools/mix.mjs renders video/out/nebula-docs-walkthrough.mix.wav (narration plus sfx, master gain, limiter), solves the master gain (+5.4 dB) and writes masterGainDb and measured into sound.json. `mix.mjs --measure` reports -16.1 LUFS and -2.3 dBTP, exit 0. Sound files go in the ignored video/assets/sound/ (video/.gitignore line added).
For P10-25: render.mjs should run video:build, then mix.mjs (the mix must follow the final timeline), and mux the mix wav as the audio track. Rerun mix.mjs whenever the timeline changes, for example after re-narrating c9-facts.
lint.mjs check 7 (sound.json and <audio> ids) has self-tests.

### P10-22 — 1682164

video/tools/captions.mjs and the npm script video:captions write video/out/nebula-docs-walkthrough.vtt: 108 cues, at most 2 lines, about 42 characters (max 45).
- Built from timeline text (facts filled, never `say`); a sentence end always closes a cue, and lines break at clause ends where possible.
- Every cue is clamped inside its scene, and cues never overlap.
- Self-check (WEBVTT, order, no overlap, at most 2 lines, joined text equals the scenes' text joined) runs on every write; exit 1 on failure.
Timing when the spoken and shown word counts differ (the Kukulu respelling, ".docx", c9-facts' stale spoken numbers): proportional index mapping.
For P10-25: rerun captions after the final video:build, then mux the vtt as a soft subtitle stream (mov_text in mp4).

### P10-24 — 713634f

video/REVIEW.md covers all 53 scenes, with no mount defect. 73 snapshots were read (every midpoint, both sides of each chapter seam, 0 s, 417.5 s). video:check reports 0 errors and 0 warnings; hyperframes check is ok with no remaining warnings.
Fixed here: the c8-transfer label hold, and data-layout-allow-overflow on #c10-close-cam.
Open notes, ranked:
- P0, before render: c9-facts audio says the old counts. Fix: video:build, then video:narrate (only c9-facts, needs the key), then video:build, mix.mjs and video:captions.
- P1: the doubled "Where we areWhere we are" heading from the capture.
- P1: c7-roundtrip has no Word capture.
- P2: the c6-detached note is cut at the top of its capture.
- P2: c6-resolve has no post-change ring.
The committed facts are 210/213 tasks and 960 tests; the timings are unchanged.

### P10-25 — b91f682

Rendered through kukulu_verify: video:render exit 0 (about 13 min of HyperFrames capture at 60 fps, 3 workers), and video:verify exit 0 with every check passing:
- 417.57 s, 1920x1080, 60 fps, with audio and subtitle streams;
- -16.1 LUFS and -2.3 dBTP;
- longest frozen stretch 2.4 s, at 415 s (the close's hold);
- narration spend 5326 of 24000.
File: video/out/nebula-docs-walkthrough.mp4 (488 MB, not committed). Intermediates in video/out/: .picture.mp4, .mix.wav, .vtt.
render.mjs: video:build, then narrate only if a scene is stale and the key is set, then mix.mjs, captions.mjs, the HyperFrames render (delivery, landscape, fps from config), and the ffmpeg mux (copy video, AAC 192k, mov_text English).
verify.mjs: freeze detection from 480x270 grey frames at 5 fps, pixel delta above 3, frozen when under 0.02% of pixels change (calibrated on a 5 fps draft render); it also checks the true peak against -1.
STILL OPEN (P0 in REVIEW.md): the c9-facts voice says "181 of 207 ... 942 tests", while the screen and captions show 211/213/960 (facts at render time). The operator re-narrates c9-facts with the key (render.mjs then does it automatically), then reruns video:render and video:verify.
Manual check: NOT VERIFIED (human): watch and listen to the film.

### P10-26 — 5719bfe

Measurement for narration.maxSpendChars:
- Before: 24000. The script is 5369 characters (say or text, fact tokens unfilled).
- Measured (.flight/narration-ledger.json): 5326 characters in 53 requests, 0 retakes, 22% of the budget. With the owed c9-facts re-narration (80 characters, by narrate --dry-run) the total would be 5406.
- After: 24000, kept, since the operator owns it.
A row was appended to docs/tuning.md, with a recommendation of about 2.5 times the script length for the next film. voice.id and the implementer routing are operator settings, and no task tuned them. Nothing under video/ changed.

### R2-01 — cdfc255

Film: video/out/nebula-docs-walkthrough.mp4 (not committed). Duration 416.73 s, 486306171 bytes (~486 MB), 1920x1080 at 60 fps, -16.1 LUFS, -2.3 dBTP.
Capture source: live (52 shots, video/assets/captures/manifest.json).
Narration spend: 5406 of 24000 characters (.flight/narration-ledger.json; only presence and the total were read).
npm run video:verify exited 0 before this record was written.
Upload: NOT DONE (human) because `sf storage put ... --content-type video/mp4 --json` was refused with validation_error "Storage uploads are limited to 5 MiB". No workaround was tried; --public, share and access were not used.
docs/manual-checks.md Phase 10 is rewritten: rendered from a live capture and verified; 63a1594 retook the draft shots and re-narrated c9-facts; video/REVIEW.md still lists that P0 and the doubled-heading P1. Added a check to decide where the film is delivered.
Manual check: NOT VERIFIED (human): watch it.
