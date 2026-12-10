# Nebula Docs: Technical Design

Version 0.2, 2026-12-10. Status: draft for Eric's review. Changed in 0.2: the editor is paged (AD-7), spike S8, and the mock direction. Archetype: Platform TDD, adapted to Spacefast (no cloud account, network, or container layer of our own).

"Nebula Docs" is a working name taken from the "Nebula Suite" idea. The slug `nebula-docs` would appear in two config files and the package name, so renaming is cheap until the first publish.

Unknowns are marked `⚠️ ASSUMPTION:`. Section 12 collects them as spikes and open questions.

---

## 1. Introduction

**What this document addresses.** The design of a word processor that runs as one SpacePress app on one Spacefast Space, good enough that its author never has to open Microsoft Word or Google Docs to write, share, review, print, or exchange a text document.

**Motivation.** Two purposes, in priority order:

1. A document editor Eric owns and uses for his own writing (papers, columns, book interiors, letters), on Linux and in the browser.
2. A second proof, after Sextant, that Spacefast can carry a real multi-user business app: sign-in, roles, per-document permissions, review comments, and file interchange, with no infrastructure beyond the Space.

**In scope (v1).**

- Rich text editing: paragraph styles (Title, Heading 1 to 4, Body, Quote, Code), bold, italic, underline, strikethrough, sub and superscript, links, bulleted, numbered and check lists with nesting, tables, images, footnotes, page breaks, alignment, horizontal rules.
- A document library: folders, starred, recent, shared with me, trash.
- Autosave, version history, named versions, restore.
- Sharing with per-document roles (owner, editor, commenter, viewer) and an organization-wide access level.
- Threaded comments anchored to text, with resolve and reopen. Every commenter is signed in.
- A paged editing surface: fixed-size pages on screen with real margins, headers, footers, and page numbers. What is on screen is what prints.
- Import and export of `.docx`. PDF through the browser's print dialog, from the same pages. Page setup: paper size, orientation, margins, header, footer, page numbers.
- Find and replace, word count, document outline.
- In-app notifications.

**Nice to have, designed for but not required in v1.** Markdown paste with autoformat, Markdown import and export, EPUB export, typesetting templates (trim size, fonts, running heads), LaTeX math.

**Out of scope.** Tracked changes and suggested edits. Live co-editing (two cursors in one document). Anonymous or link-based access. Email. Mobile editing. Spreadsheets, slides, drawings, mail merge, macros, a citation manager. Free-form page layout (frames, text flow between boxes, cover design).

**Related documentation.**

- Sextant's `docs/TDD.md`, `docs/SPEC.md` and `docs/spikes/README.md`. This design inherits Sextant's architecture, engineering principles, and platform recipes, and lists every place it departs from them.
- Marginalia (`DisplaceTech/marginalia`). It already put a rich editor on Spacefast, so its flight record should answer spike S1 before we run it.
- Screen mocks: `docs/mock/` (six screens and the design tokens), live at https://claude.ai/artifact/112NszCFTab9i7NJx7J7kS
- Pandoc 3.9 release notes (first official WebAssembly build): https://github.com/jgm/pandoc/releases
- Tiptap open-source editor and its license boundary: https://tiptap.dev/open-source-to-platform

---

## 2. Context

### Current state

Eric writes in several places: Google Docs or Word when someone else needs to comment or needs a `.docx`; Markdown in a repo with pandoc and tectonic for papers; Affinity (unavailable on Linux) or nothing for print interiors. Review comments live wherever the reviewer happens to be. No single tool is his, runs in a browser on Linux, and exchanges files with people who use Word.

On the platform side, Sextant proved server-rendered CRUD on SpacePress with zero client components. It did not exercise a large client-side editor, binary uploads, or documents of several hundred kilobytes.

### Target state

One private Space is one organization's document workspace. A member signs in with Spacefast, lands in a library, and opens a document into an editor that autosaves. They share it with named people at a chosen role; those people sign in and leave anchored comments; the author resolves them. A `.docx` from outside imports with its structure intact, and any document exports to `.docx` or prints to PDF with page numbers.

### Human actors

- **Author (1 to a few dozen per Space).** Writes and owns documents. Needs an editor that never loses work, and predictable export.
- **Reviewer (several per document).** Reads and comments. Needs to sign in once, find the document, and comment on a specific passage.
- **Guest (occasional).** An outside reviewer admitted by an admin. Sees only documents shared with them by name.
- **Organization admin (1 to 3).** Approves people, sets roles and the default access level, recovers documents from departed members.

### System interactions

- **Spacefast sign-in.** Built-in redirect (`/__spacefast/sign-in?return=/path/`). Identity is `ctx.user.id`, a number, with no email address.
- **SpacePress runtime and MySQL.** Pages, mutations, routes, one database per Space.
- **Spacefast Storage.** Candidate home for images and imported originals. ⚠️ ASSUMPTION: a running app can write and read private objects through a server API; Sextant only used the CLI (`sf storage put`).
- **Pandoc (WebAssembly, in the browser).** Converts between the editor's HTML and `.docx`, Markdown, EPUB. No server call.
- **Browser print.** Produces the PDF from the editor's own pages.

---

## 3. Architectural diagrams

### 3.1 Layers

```mermaid
graph TB
    subgraph Browser["Browser"]
        ED["Editor (Tiptap on ProseMirror)"]
        CP["Comments panel"]
        CV["Converter worker (pandoc.wasm)"]
        PV["Pagination plugin (pages, headers, footers)"]
        DB1["Draft buffer (IndexedDB)"]
    end
    subgraph Space["One Spacefast Space"]
        PG["Pages: library, share, history, admin (server-rendered)"]
        AC["Actions: mutation() and query()"]
        DL["Data layer: the only code that touches db.system"]
        LIB["Pure core: policy, anchors, versions, validation"]
        CR["Daily cron route"]
        SQL[("MySQL")]
        ST[("Storage: images")]
    end
    ED -->|save, lock, heartbeat| AC
    CP -->|threads and replies| AC
    ED --- DB1
    ED --> CV
    ED --> PV
    PG --> DL
    AC --> DL
    DL --> LIB
    DL --> SQL
    DL --> ST
    CR --> DL
```

### 3.2 Save with optimistic concurrency

```mermaid
sequenceDiagram
    participant E as Editor (client)
    participant A as saveDocument (mutation)
    participant D as Data layer
    participant P as Policy (pure core)
    E->>A: body, baseRev, anchors
    A->>D: save(actor, id, body, baseRev, anchors, nowMs)
    D->>P: can(actor, "doc.edit", subject)
    P-->>D: allowed
    alt baseRev equals documents.rev
        D->>D: snapshot if due, write chunks, rev + 1
        D-->>A: rev
        A-->>E: saved at rev
    else someone saved first
        D-->>A: Conflict(head rev, editor name)
        A-->>E: 409
        E->>E: keep local draft, offer Reload or Save as copy
    end
```

### 3.3 Comment anchoring

```mermaid
sequenceDiagram
    participant R as Reviewer (commenter role)
    participant A as createThread (mutation)
    participant D as Data layer
    participant O as Owner's editor
    R->>A: blockId, start, end, quote, body
    A->>D: createThread(actor, docId, anchor, body, nowMs)
    D->>D: can(actor, "doc.comment"), insert thread and comment, notify
    Note over R,D: The document body is not modified. A commenter never writes it.
    O->>O: open document, load threads
    O->>O: resolve each anchor: block by id, then quote at offsets, then quote search in block
    O->>O: draw highlights as decorations
    O->>A: next save carries refreshed offsets for threads that moved
```

### 3.4 Data model

```mermaid
erDiagram
    ORG ||--o{ MEMBERS : has
    MEMBERS ||--o{ DOCUMENTS : owns
    FOLDERS ||--o{ FOLDERS : contains
    FOLDERS ||--o{ DOCUMENTS : holds
    DOCUMENTS ||--o{ BODY_CHUNKS : "head body"
    DOCUMENTS ||--o{ SNAPSHOTS : history
    SNAPSHOTS ||--o{ BODY_CHUNKS : "snapshot body"
    DOCUMENTS ||--o{ GRANTS : "shared with"
    FOLDERS ||--o{ GRANTS : "shared with"
    MEMBERS ||--o{ GRANTS : receives
    DOCUMENTS ||--o{ THREADS : has
    THREADS ||--o{ COMMENTS : has
    DOCUMENTS ||--o{ IMAGES : embeds
    MEMBERS ||--o{ NOTIFICATIONS : gets
    MEMBERS ||--o{ STARS : marks
```

---

## 4. Non-functional requirements

Numbers here are targets to be measured in the tuning phase, as Sextant did. Each has a config key.

### Availability

- Inherits Spacefast's availability; the app adds no SLA of its own.
- A failed save never loses text: the editor keeps the unsaved document in a local draft buffer and retries.
- Graceful degradation: if a save fails 3 times, the editor shows a persistent "Not saved" banner and offers "Download a copy" (the document as HTML) without a server call.
- Health: `tools/smoke.mjs` requests every page of the live Space as a signed-in session, as in Sextant.

### Performance

- Editor interactive within 2 s for a 50-page document (about 25,000 words) on a mid-range laptop.
- Typing latency p95 under 50 ms at 100 pages, with repagination of the affected pages finishing within 150 ms of the keystroke.
- Save round trip p95 under 1.5 s for a 500 KB body.
- Library page under 1 s server time with 500 documents visible to the actor.
- Converter: first use downloads pandoc.wasm once and caches it. ⚠️ ASSUMPTION: the binary is tens of megabytes; it is loaded only when the person first imports or exports.

### Scalability

- One Space: up to 300 members, 10,000 documents, 200 folders per member.
- One document: up to 2 MB of body JSON (roughly 300 pages of plain prose) and 200 open threads. Above the cap, saving is refused with a clear message.
- Autosave is throttled below the mutation rate limit: at most one save per 5 s, so 12 per minute against a limit of "30/min".
- No horizontal scaling concerns of our own; a Space is one runtime and one database.

### Durability

- Every save is atomic at the document level: body chunks and the `rev` counter change together or not at all. ⚠️ ASSUMPTION: several `db.system` writes inside one mutation share a transaction; if they do not, chunks are written under a new `bodyKey` first and the `documents` row flips to it last, so a torn write leaves the old body intact.
- Automatic snapshots: at most one per 10 minutes of active editing, plus one whenever the saving author differs from the previous one, plus one before any restore or import-replace.
- Client retries with backoff (2 s, 5 s, 15 s). A 409 is never retried; it goes to the conflict flow.
- Trash keeps a document for 30 days. Purge runs from the daily cron, and no correctness depends on the cron firing on time.

### Deployment

- `sf publish` to one private Space. Each publish is a version; the previous version stays available. ⚠️ ASSUMPTION: a previous version can be made live again from the CLI; Sextant only listed versions.
- Schema changes are additive only (Sextant's rule): new tables, or new columns with `.optional()` or a default.
- One environment. A second "scratch" Space is used for spikes and destructive tests so the working Space never holds spike tables.

### Data integrity and retention

- Deny-all tables. Every read and write passes `can(...)` in the data layer.
- The body is validated on save: parses as JSON, top-level node is `doc`, `schemaVersion` is known, size under the cap. Deep validation happens in the client schema; the server never interprets node content.
- Links accept only `http`, `https` and `mailto`. The schema has no raw-HTML node, so stored content cannot carry script.
- Audit rows for every admin action, every share change, every ownership transfer, every restore.
- Named versions are kept until deleted by the owner. Automatic snapshots: the newest 200 per document.
- Transport encryption is the platform's. No app-level encryption at rest in v1, because server-side features (listing, word counts, future search) need the plaintext.

### Analytics and ETL

- No analytics pipeline. The `audit` table is the record of who did what.
- An admin page shows counts: members by role, documents, storage used by bodies and images, saves and conflicts in the last 7 days (from `audit` and counters on `documents`).
- Runtime errors are read with `sf logs runtime`. `console.log` does not reach those logs (Sextant spike 3), so server errors are thrown, not logged.

### Technical debt

- **Debt being addressed.** Sextant's "at most one client component" assumption; no story for binary files; no story for large text values.
- **Acceptable new debt.**
  - Full-document saves instead of incremental steps. Simple and safe with a single writer; wasteful for large documents.
  - No full-text search. `db.system` has no `contains` operator, so v1 searches titles in the browser over the actor's library listing.
  - `.docx` fidelity is structural. Fonts, colors, columns and section layouts from other people's files are not preserved.
  - The read-only view also needs JavaScript, because the body is rendered by the editor in non-editable mode.

### Testability

- Every rule lives in the pure core (`sp/lib/`) with table-driven Vitest tests: effective role, capability checks, anchor resolution, snapshot scheduling, lock expiry, body validation, chunking, trash and purge eligibility. Every exported function is called in its test.
- Client logic that can be pure is kept pure and tested the same way: the anchor resolver and the HTML serializer.
- Round-trip fixtures: a set of `.docx` files (headings, nested lists, tables, footnotes, images) imported and re-exported, with the structure compared.
- Live walks with Playwright against the Space, per phase, as in Sextant: type, save, reload, comment as a second persona, resolve.
- `node tools/compiler-mem.mjs` before every commit that touches server code; budget 3300 MB.

### Rollout

- Phase gate after the spikes: if S1 or S2 fails without a workable fallback, the build stops there.
- First user is Eric alone with real documents for two weeks. Then one outside reviewer as a guest. Then the "View as" demo organization for showing it at work.
- A demo data loader seeds a small organization with shared documents and open threads.

---

## 5. Logical overview

### Environments

| Environment | Identifier | Notes |
|---|---|---|
| Working Space | `nebula-docs` on Eric's own team | Private. ⚠️ ASSUMPTION: built on his own hardware, time, and team, as Sextant and Nebula Slides were. |
| Scratch Space | `nebula-docs-scratch` | Spikes and destructive tests only. Deleted after Phase 0. |
| Local | none | No local SpacePress runtime. `sf check`, Vitest, and the compiler-memory tool run offline. |

### Core components

| Component | Purpose | Notes |
|---|---|---|
| Library pages | Folders, lists, trash | Server-rendered, forms bound to mutations. |
| Editor | Writing surface | Client component. Tiptap open-source core on ProseMirror. |
| Comments panel | Threads beside the text | Client component; shares the editor's state. |
| Share page | Grants and access level | Server-rendered form page, not a client dialog. |
| History pages | Snapshots, preview, restore | Server-rendered list; preview uses the read-only editor. |
| Converter | `.docx`, Markdown, EPUB | pandoc.wasm in a Web Worker. |
| Pagination | Fixed pages in the editor, page setup, PDF | A pagination plugin over the editor; printing sends the same pages. See AD-7. |
| Admin page | People, roles, policy, counts | Ported from Sextant. |

### Architecture decisions

**AD-1. Editor engine: Tiptap open-source core (MIT) on ProseMirror.** It is the closest fit to a flowing word processor with a strict schema, tables, and input rules for Markdown-style autoformat. Tiptap's Comments, Collaboration, and Conversion products are paid and are not used; comments are our own (AD-5), conversion is pandoc (AD-6). Rejected: Gutenberg (block-first, weak fit for continuous text and `.docx`), Lexical (younger table and schema story), raw ProseMirror (same result, more glue).

**AD-2. Canonical format: versioned ProseMirror JSON.** Stored as text in MySQL, split into ordered chunks. Markdown is an import and export format, since tables with merged cells, footnotes, and alignment do not round-trip through it. This reverses the earlier lean toward Markdown as the stored format; that made sense when Markdown was the headline, and Word parity is the headline now.

**AD-3. One writer at a time, with optimistic concurrency.** Saves carry the revision they were based on; a stale save gets a 409. An advisory lock ("Maya is editing", heartbeat every 30 s, expires after 2 minutes) keeps people from colliding in the first place. Anyone with edit rights can take over an expired lock, and an owner can break a live one.

**AD-4. Bodies are chunked rows from day one.** The size of an `f.text()` column is unknown (S2), and a long document passes 64 KB quickly. Chunks of 48 KB under a `bodyKey` remove that unknown from the critical path.

**AD-5. Comments anchor to stable block ids plus a quote, stored outside the body.** Every block node (paragraph, heading, list item, table cell) carries a generated id. A thread stores `blockId`, start and end offsets, and the quoted text. The client resolves anchors on open: exact offsets, then a search for the quote inside the block, then "attached to this paragraph", then "detached" in the panel if the block is gone. The server never needs to run editor code, and a commenter never writes the document. This replaces the frozen-review-snapshot idea: it works on the live document and needs no merge step.

**AD-6. Conversion runs in the browser with the official pandoc WebAssembly build.** Export: body to HTML (client) to pandoc to `.docx`, Markdown, or EPUB, with a reference `.docx` for house styles. Import: `.docx` to pandoc to HTML to the editor's parser. Pandoc is GPL-2.0-or-later, compatible with this project's GPL-3.0. Fallback if the binary is too heavy to ship: mammoth for import and the `docx` package for export, both pure JavaScript.

**AD-7. The editor is paged, and print sends the same pages.** A document editor has to show the layout as it will print, so there is no separate flowing view and no separate preview.

- *Fixed geometry.* A page is a fixed box in CSS pixels taken from page setup (Letter is 816 by 1056 at 96 per inch, margins inside it). Zoom is a CSS transform on the page, so window size and zoom never change a line break.
- *Fixed fonts.* Documents use a small set of fonts bundled with the Space and loaded before first paint. No system-font fallback inside a page, so metrics match across machines and in print.
- *Pagination as decoration.* The stored document stays one continuous flow with no page nodes. A pagination plugin measures line boxes, decides page breaks (including inside a paragraph, with widow and orphan control), and draws the page gaps, margins, running header, footer, and page numbers as decorations. Storage, comments, and conversion are unaffected by it.
- *Print.* `@page` takes the paper size with zero browser margins, and print CSS turns each computed page into a forced break, so the browser does not paginate on its own.
- *Acceptance.* For the fixture documents, the printed PDF has the same page count as the editor, and every page starts and ends on the same words.
- *Engine.* Tiptap's own Pages extension is paid and is not used. Spike S8 tries the community pagination extensions for Tiptap 3 against that acceptance test. Fallback: our own plugin that breaks only between blocks in v1 (a paragraph never splits across pages), with line-level breaks later.

This is the hardest client-side piece in the design and the one most likely to move the schedule. Tables that cross a page, footnotes at the page foot, and images near a break are the known hard cases.

**AD-8. Authorization is Sextant's model with a second layer.** Organization role (admin, member, guest) and status (pending, active, deactivated) come from Sextant. Document access is a computed effective role from the owner, named grants on the document or any ancestor folder, and the document's organization-wide access level.

**AD-9. Admins recover, they do not read.** An organization admin can see document metadata, transfer ownership, and restore from trash, each with an audit row. Admin status alone grants no access to a body.

**AD-10. Single app repository now, shaped for extraction later.** Identity, policy scaffolding, error mapping, and design tokens sit in clearly bounded files so a later suite can lift them into a shared package. No monorepo or build flags in v1.

### What carries over from Sextant, and what changes

| Sextant rule | Decision | Why |
|---|---|---|
| Pure core, one clock, one database door, one identity door | Keep | Unchanged. |
| Deny-all tables, policy in one place | Keep | Unchanged. |
| At most one client component | Change | The editor, comments panel, converter, print view, and draft buffer are client code, fenced in `sp/components/`. |
| No browser storage | Change, narrowly | IndexedDB only, only in `sp/components/draftBuffer.ts`, only for unsaved bodies. |
| Text stays text (no `innerHTML`) | Keep | The body is rendered by ProseMirror from JSON. Imported HTML goes through the editor's schema parser, never into the DOM directly. |
| Public surface is two files | Keep | The landing page and the cron route. |
| Every mutation throttled from config | Keep | Autosave is designed under the limit. |
| Schema changes additive only | Keep | Unchanged. |
| Join by code with admin approval | Keep | `ctx.user` still has no email. |

---

## 6. Infrastructure

### Compute

One SpacePress runtime per Space; nothing to size. The compiler-memory budget (wasm32, 4096 MB hard limit, 3300 MB working limit) is the real constraint on server code. Policy stays one `can` function with plain `if` statements, as Sextant's measurements require.

### Secrets and configuration

- `CRON_KEY` as a secret Space variable, checked as a bearer header on the cron route.
- No third-party keys in v1.
- Tunables live in `sp/lib/config.ts`:

| Key | Default | Note |
|---|---|---|
| `body.maxBytes` | 2,000,000 | ⚠️ ASSUMPTION, pending S2 |
| `body.chunkBytes` | 48,000 | Under a 64 KB text column |
| `save.minIntervalMs` | 5,000 | Keeps autosave under the rate limit |
| `save.idleMs` | 2,000 | Save after this much quiet |
| `lock.heartbeatMs`, `lock.ttlMs` | 30,000, 120,000 | |
| `snapshot.minIntervalMs` | 600,000 | |
| `snapshot.keepAuto` | 200 | |
| `trash.keepDays` | 30 | |
| `image.maxBytes` | 5,000,000 | ⚠️ ASSUMPTION, pending S3 |
| `comment.maxChars`, `quote.maxChars` | 4,000, 500 | |
| `folder.maxDepth` | 8 | |
| `rate.write` | "30/min" | From Sextant |
| `join.codeMinLength` | 16 | From Sextant |

### Other components

- **Storage for images.** Private objects, served through `/api/img/[id]/` after a policy check. Fallback if apps cannot use Storage: images as chunked rows with a 1 MB cap.
- **Cron.** One daily tick: purge expired trash, prune automatic snapshots, expire stale locks.
- **Static assets.** pandoc.wasm and the document fonts ship as published files of the Space, not from a CDN.

---

## 7. Network architecture

There is no network of our own to design. The Space is private; Spacefast terminates TLS and handles DNS and certificates. The only inbound surfaces are pages, the actions endpoint (`/wp-json/spacepress/v1/actions/<name>`), the image route, and the cron route. The app makes no outbound requests in v1.

A custom domain (for example `docs.eamann.com`) is a Space setting and changes nothing in the app.

---

## 8. Software architecture

### Authentication

Spacefast sign-in. `sp/platform/actor.ts` is the only file that reads `ctx.user`, and resolves it to an `Actor` (`memberId`, `orgRole`, `status`). First run: `/setup/` while the `org` table is empty; the first visitor becomes the first admin. Joining: `/join/` with the join code and a display name creates a `pending` member; an admin approves as `member` or `guest`.

### Authorization

Effective document role, computed in `sp/lib/policy.ts` from facts the data layer loads:

1. The owner is `owner`.
2. Otherwise the highest of: a grant on the document; a grant on any ancestor folder; the document's `generalAccess` (none, viewer, commenter, editor), which applies to `member` but never to `guest`.
3. Deactivated and pending actors have no role anywhere.

| Capability | Owner | Editor | Commenter | Viewer | Org admin (no grant) |
|---|---|---|---|---|---|
| Open and read | yes | yes | yes | yes | no |
| Edit body, title, page setup | yes | yes | no | no | no |
| Add a comment or reply | yes | yes | yes | no | no |
| Edit or delete own comment | yes | yes | yes | no | no |
| Resolve or reopen a thread | yes | yes | thread author only | no | no |
| Delete any comment | yes | no | no | no | no |
| See version history, name a version | yes | yes | no | no | no |
| Restore a version | yes | yes | no | no | no |
| Share, change access level | yes | no | no | no | no |
| Export, print, make a copy | yes | yes | yes | yes | no |
| Move to trash, restore from trash | yes | no | no | no | restore only |
| Delete forever | yes | no | no | no | no |
| Transfer ownership | yes | no | no | no | yes |
| See title, owner, size in admin lists | n/a | n/a | n/a | n/a | yes |

Organization-level capabilities (manage people, roles, join code, default access level, demo data) belong to admins, as in Sextant.

### Core technologies

| Component | Technology | Version or note |
|---|---|---|
| Runtime | SpacePress on Spacefast | `spacefast` CLI 0.15 or later |
| Language | TypeScript and TSX | 5.6 or later |
| Editor | Tiptap open-source core, ProseMirror | Tiptap 3.x, MIT |
| Block ids | Own small ProseMirror plugin | ⚠️ ASSUMPTION: avoids depending on whether Tiptap's unique-id extension is open source |
| Conversion | pandoc.wasm | 3.9 or later, GPL-2.0-or-later |
| Pagination | Chosen in spike S8 | Community Tiptap 3 pagination extension, or our own plugin |
| Tests | Vitest, Playwright | As Sextant |
| License | GPL-3.0 | Eric's default |

### Module layout

| Path | Holds | May import |
|---|---|---|
| `sp/lib/` | Types, config, policy, anchors, versions, locks, chunking, validation, errors | `./` only |
| `sp/platform/` | `clock.ts`, `actor.ts` | `sp/lib/`, `sp/data/members.ts`, `spacepress*` |
| `sp/schema.ts` | All tables, deny-all | `spacepress` |
| `sp/data/` | One file per aggregate: `org`, `members`, `folders`, `documents`, `bodies`, `snapshots`, `grants`, `threads`, `images`, `notifications`, `audit`, `demo` | `sp/lib/`, `sp/schema.ts`, `spacepress*` |
| `sp/actions/` | `mutation()` and `query()` per aggregate, `guard.ts` | `sp/lib/`, `sp/platform/`, `sp/data/` |
| `sp/app/` | Pages, layout, styles, cron and image routes | All of the above, `sp/ui/` |
| `sp/ui/` | Server-rendered fragments | `sp/lib/` |
| `sp/components/` | `Editor`, `CommentsPanel`, `Converter`, `PrintView`, `draftBuffer`, the document schema | `sp/lib/` types and pure functions |
| `tests/` | Vitest suites and fixtures | `sp/lib/`, pure parts of `sp/components/` |
| `tools/` | Publish, session, walks, smoke, seed, compiler-memory | Node, Playwright |

### Data model

All times are epoch seconds in integer columns ending `At`. Text in a unique key is 191 characters or fewer.

| Table | Columns | Keys and notes |
|---|---|---|
| `org` | `name`, `joinCode`, `defaultGeneralAccess`, `createdAt` | One row. |
| `members` | `userId`, `displayName`, `orgRole` (admin, member, guest), `status` (pending, active, deactivated), `isDemo`, `createdAt` | Unique `userId`. |
| `folders` | `name`, `parentId?`, `ownerId`, `trashedAt?`, `createdAt` | Depth capped in policy. |
| `documents` | `title`, `folderId?`, `ownerId`, `generalAccess`, `rev`, `bodyKey`, `schemaVersion`, `sizeBytes`, `wordCount`, `pageSetup` (JSON text), `lockMemberId?`, `lockAt`, `lastEditedBy`, `lastSnapshotAt`, `isTemplate`, `updatedAt`, `createdAt`, `trashedAt?` | Index on `ownerId`, on `folderId`. |
| `bodyChunks` | `bodyKey`, `seq`, `body` | Unique (`bodyKey`, `seq`). Shared by heads and snapshots. |
| `snapshots` | `documentId`, `rev`, `bodyKey`, `kind` (auto, named, pre_restore, import), `label?`, `authorId`, `sizeBytes`, `createdAt` | Index (`documentId`, `createdAt`). |
| `grants` | `targetKind` (doc, folder), `targetId`, `memberId`, `role` (viewer, commenter, editor), `grantedBy`, `createdAt` | Unique (`targetKind`, `targetId`, `memberId`). |
| `threads` | `documentId`, `blockId`, `startOffset`, `endOffset`, `quote`, `status` (open, resolved), `authorId`, `revAtCreate`, `resolvedBy?`, `resolvedAt`, `createdAt` | Index (`documentId`, `status`). |
| `comments` | `threadId`, `authorId`, `body`, `editedAt`, `deletedAt?`, `createdAt` | Plain text. |
| `images` | `documentId`, `mime`, `sizeBytes`, `storageRef`, `uploadedBy`, `createdAt` | Access follows the document. |
| `stars` | `memberId`, `documentId` | Unique pair. |
| `notifications` | `memberId`, `kind` (shared, comment, reply, resolved, ownership), `documentId`, `threadId?`, `actorId`, `readAt?`, `createdAt` | |
| `audit` | `actorId`, `action`, `targetKind`, `targetId`, `detail`, `createdAt` | Append-only. |

A save never overwrites chunks in place. It writes the new body under a fresh `bodyKey`, then updates the `documents` row. The old `bodyKey` becomes a snapshot if one is due, or is deleted.

### Routes

Pages cannot read a query string (Sextant spike 2), so every view is a path segment with a trailing slash.

| Route | Page | Rendering |
|---|---|---|
| `/` | Landing and sign-in | Server, public |
| `/setup/`, `/join/` | First run, joining | Server |
| `/home/` | Recent documents | Server |
| `/folder/[id]/` | A folder | Server |
| `/shared/`, `/starred/`, `/trash/` | Filtered lists | Server |
| `/d/[id]/` | Editor and comments | Server shell, client editor |
| `/d/[id]/share/` | Grants and access level | Server |
| `/d/[id]/history/` | Version list | Server |
| `/d/[id]/history/[rev]/` | Version preview and restore | Server shell, read-only editor |
| `/d/[id]/print/` | The editor with the page setup and export panel open | Server shell, client editor |
| `/notifications/`, `/notifications/[id]/` | List; open and mark read | Server |
| `/admin/` | People, policy, counts | Server |
| `/api/img/[id]/` | Image bytes after a policy check | Route |
| `/api/cron/daily/scheduled` | Purge, prune, expire | Route |

### Error handling and API standards

Sextant's scheme: domain errors `Forbidden`, `NotFound`, `Invalid`, `Conflict` thrown in the data layer and mapped once in `guard.ts` to `HttpError` 403, 404, 422, 409. A reader without access gets 404, never 403, so document ids do not leak existence. Client mutations surface `code` and `message`; a 409 on save carries the head revision and the editor's display name.

### Local development

`npm run typecheck`, `npm run lint`, `npm test -- --run`, `npm run check` (`sf check`), and `node tools/compiler-mem.mjs`. The editor and its schema are also developed against a plain static harness page (`tools/harness/`) that mounts the same components with an in-memory store, so editor work does not need a publish per change.

---

## 9. Implementation plan

Ordered by risk. Phase 0 exists to fail fast.

### Phase 0: spikes

| Spike | Question | Fallback |
|---|---|---|
| S1 | Can a client component bundle Tiptap (about 300 KB) and call a mutation with a large string payload? Check Marginalia's record first. | If client mutation calls are refused: post through a hidden bound form. If bundling is refused: stop. |
| S2 | What is the largest `f.text()` value, and the largest mutation payload? | Chunking already covers the column. If the payload limit is under 2 MB, save in parts under a pending `bodyKey`. |
| S3 | Can a running app write and read private Storage objects? | Images as chunked rows, 1 MB cap. |
| S4 | pandoc.wasm: size on the wire, load time, memory, and a `.docx` round trip in a worker. | mammoth plus `docx`. |
| S5 | Print fidelity: does the browser print the editor's pages with forced breaks and zero margins, on Chromium and Firefox? | Support printing from Chromium only in v1, and say so in the dialog. |
| S6 | Compiler memory with the new policy function and data modules stubbed. | Restructure before any feature work. |
| S7 | Do several writes in one mutation share a transaction? | The `bodyKey` flip already tolerates a torn write. |
| S8 | Paged editing: which engine passes AD-7's acceptance test on a 50-page fixture, and how long does repagination take after a keystroke? | Our own block-level pagination plugin; paragraphs do not split across pages in v1. |

Success: eight notes, a digest (`docs/spikes/README.md`), and a go or stop decision.

### Phases 1 to 8

| Phase | Scope | Success |
|---|---|---|
| 1. Identity and shell | Schema, actor door, policy skeleton, setup, join, approval, admin people list, navigation | A second persona joins, is approved as guest, and sees an empty library. |
| 2. Library | Folders, document create, rename, move, star, trash, restore, lists | Live walk across every list route. |
| 3. Editor and saving | Schema, paged editor, ruler, zoom, toolbar, block ids, save, lock, draft buffer, conflict flow, outline, word count, find and replace | Type 50 pages, reload, nothing lost; a forced conflict resolves cleanly. |
| 4. History | Snapshots, named versions, preview, restore, pruning | Restore brings back an earlier body and leaves a pre-restore snapshot. |
| 5. Sharing and comments | Grants, access level, share page, threads, replies, resolve, anchor resolution, notifications | A commenter comments; the owner edits around it; the highlight follows; a deleted paragraph yields a detached thread. |
| 6. Import, export, print | Converter worker, `.docx` both ways, page setup panel, PDF by print | The round-trip fixtures pass; a 20-page document prints with the same page breaks as the editor. |
| 7. Hardening | Accessibility, keyboard map, error copy, layout below 900 px (read and comment only), tuning | Every tunable measured and logged in `docs/tuning.md`. |
| 8. Live Space and demo | Demo organization, "View as", smoke check, optional walkthrough film | The Space is seeded and smoke-checked. |

Markdown, EPUB, templates, and math are a Phase 9 that reuses the converter and the print view.

### Tickets

**Story 1: Platform spikes and digest**

*Description:*
- Run S1 to S8 on the scratch Space, at most 3 publishes each.
- Write one note per spike and a digest that later tasks treat as authoritative on mechanics.

*Acceptance criteria:*
- Each note has Question, What was tried, Result, Decision, Fallback taken.
- No spike table, route, or cron remains on the scratch Space.

**Story 2: Schema and deny-all tables**

*Description:*
- Declare every table in section 8 in `sp/schema.ts` with `{ access: DENY }`.

*Acceptance criteria:*
- The count of `table(` equals the count of `{ access: DENY }`.
- `npm run check` passes and the first publish succeeds.

**Story 3: Actor door and organization roles**

*Description:*
- Port `actor.ts`, setup, join, approval, and deactivation from Sextant; add the `guest` role.

*Acceptance criteria:*
- `.user` appears only in `sp/platform/actor.ts`.
- A pending member sees only the waiting page; a guest's library lists nothing shared by access level.

**Story 4: Effective role and capability checks**

*Description:*
- Implement `effectiveRole` and `can` in `sp/lib/policy.ts` for every row of the capability table.

*Acceptance criteria:*
- One table-driven test per capability row and role column.
- Role literals are compared nowhere else under `sp/`.
- Compiler memory stays under 3300 MB.

**Story 5: Library pages**

*Description:*
- Home, folder, shared, starred, trash; create, rename, move, star, trash, restore.

*Acceptance criteria:*
- A document in a folder shared at `viewer` appears in the grantee's "Shared with me".
- Trash lists only the actor's own documents; an admin sees all trashed titles on the admin page.

**Story 6: Document schema and editor**

*Description:*
- Define the ProseMirror schema (nodes, marks, block ids) with a `schemaVersion`.
- Build the editor, toolbar, style menu, tables, images, footnotes, outline, word count, find and replace.

*Acceptance criteria:*
- Every block node receives an id that survives split, join, copy, and paste without duplicates.
- Links with any protocol other than `http`, `https`, `mailto` are dropped on input.

**Story 7: Saving, locking, and the draft buffer**

*Description:*
- `saveDocument` with `baseRev`, chunked writes, and the `bodyKey` flip; lock acquire, heartbeat, take-over; IndexedDB draft buffer and recovery prompt.

*Acceptance criteria:*
- A save based on a stale revision returns 409 and changes nothing.
- Killing the tab mid-edit and reopening offers the unsaved draft.
- Autosave never exceeds 12 mutations per minute.

**Story 8: Version history**

*Description:*
- Snapshot scheduling in the pure core; history list, preview, name, restore; pruning in the cron.

*Acceptance criteria:*
- Restoring revision N creates a `pre_restore` snapshot of the head first.
- The 201st automatic snapshot removes the oldest automatic one and never a named one.

**Story 9: Sharing**

*Description:*
- Share page with named grants, access level, ownership transfer; audit rows; "shared" notifications.

*Acceptance criteria:*
- A guest never gains access through `generalAccess`.
- A non-owner requesting `/d/[id]/share/` gets the 404 page.

**Story 10: Comments and anchors**

*Description:*
- Threads, replies, edit, delete, resolve, reopen; the pure anchor resolver; highlights as decorations; refreshed offsets on save.

*Acceptance criteria:*
- Resolver tests cover exact match, moved within block, quote edited, block deleted.
- Creating a thread never changes `documents.rev`.
- A viewer sees threads but has no comment controls, and the mutation refuses them.

**Story 11: Import and export**

*Description:*
- Converter worker, lazy load and cache of pandoc.wasm, `.docx` import (new document or replace with a snapshot), `.docx` export with a reference document.

*Acceptance criteria:*
- The round-trip fixtures keep heading levels, list nesting, table shape, footnotes, and images.
- Nothing is sent to the server during conversion except the final save.

**Story 12: Page setup and print**

*Description:*
- Page setup panel beside the pages, header and footer fields, two-page zoom, print to PDF from the editor's own pages.

*Acceptance criteria:*
- Letter and A4, four margins, page numbers in the footer, a table that breaks across pages with its header row repeated.
- Changing a margin repaginates the open document, and the printed PDF matches the editor page for page.

**Story 13: Notifications and the daily cron**

*Description:*
- Notification list and mark-read page; cron for purge, prune, lock expiry.

*Acceptance criteria:*
- Every state the cron cleans up is also handled correctly on read if the cron never runs.

**Story 14: Hardening, demo, and smoke**

*Description:*
- Accessibility pass, keyboard shortcuts, tuning, demo organization with "View as", smoke tool.

*Acceptance criteria:*
- Every control has an accessible name; the editor is fully usable from the keyboard.
- `npm run space:smoke` passes on the live Space.

---

## 10. Monitoring and observability

- **Metrics.** Counters on the admin page: saves, conflicts, failed saves reported by clients, imports, exports, storage used. Sources are `audit` and `documents`.
- **Alarms.** None automated in v1. The smoke tool is run after each publish.
- **Logs.** `sf logs runtime` for server errors; publish logs for build failures; `tools/compiler-mem.mjs` for the compiler budget.
- **Client errors.** A `reportClientError` mutation writes an audit row with the error code only (never document text), rate-limited from config.

---

## 11. Rollback plan

### Triggers

- Saves failing for more than a few minutes after a publish.
- Any report of lost or corrupted text.
- A publish that fails to build with a schema error.

### Procedure

1. Make the previous version live again (see the deployment assumption in section 4).
2. Because schema changes are additive, the previous code runs against the newer schema without a migration.
3. Bodies are never overwritten in place, so a bad save path leaves earlier `bodyKey` values and snapshots readable. Recovery is "restore the last good snapshot".
4. Fix forward on the scratch Space, then publish again.

---

## 12. Conclusion

A single-writer editor with chunked JSON bodies, block-anchored comments, browser-side conversion, and Sextant's permission architecture gives a Word and Docs replacement that fits what Spacefast is known to do. The parts that are new to the platform are isolated in seven spikes that run before anything else is built.

### What you still give up against Word and Google Docs

| Capability | Status | Consequence |
|---|---|---|
| Tracked changes, suggested edits | Out by decision | The one remaining reason to open Word: an editor or lawyer who requires redlines in a `.docx`. |
| Live co-editing | Out | One editor at a time; comments work concurrently. |
| Exact `.docx` appearance | Structural fidelity only | Other people's fonts, colors, columns, and section layouts are not preserved. |
| Full-text search | Titles only | Until a spike finds a way around the missing `contains`. |
| Offline editing | Draft buffer only | A lost connection keeps your text; it does not let you open documents. |
| Phone editing | Read and comment below 900 px | Pages are fixed size, so a phone pans and zooms them. |
| Same pages in Word | Not promised | An exported `.docx` is laid out again by Word with its own fonts and rules. Only printing and PDF keep these exact pages. |
| Equations, drawings, mail merge, macros, citations | Out | Math is planned with the nice-to-haves. |

### Next steps

1. Review this document and the six mocks; settle the name.
2. Read Marginalia's flight record for what it learned about client components on Spacefast.
3. Create the repository and the scratch Space.
4. Turn this TDD into `docs/SPEC.md` (the Kūkulu contract) with the engineering principles as checkable constraints.
5. Run Phase 0 and decide go or stop.

### Open questions

1. **Tracked changes.** Do your publishers or editors require redlined `.docx` files? If yes, Word stays in your life for those exchanges.
2. **Guests.** Is "an admin approves each outside reviewer" acceptable friction, or does review need a lighter path later?
3. **Admin access.** Is "admins recover, they do not read" the right default for an enterprise demo, or should there be an audited break-glass read?
4. **Folder sharing.** Is inherited folder access worth its policy cost in v1, or should sharing be per document only?
5. **Templates.** Is "new from template" (a copy of a template document) enough for v1, with typesetting templates deferred?
6. **Home.** Your own team's Space, or a new team so it can be shown at work without moving later?
