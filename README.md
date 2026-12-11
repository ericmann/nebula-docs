# Nebula Docs

A paged word processor for one organization, running as a single SpacePress app on a private Spacefast Space. People sign in with Spacefast, write in an editor whose editing surface is the printed page, share documents, comment on them, keep their history, and move them in and out of Word.

## What it is

Nebula Docs gives an organization a library of documents in nested folders, with Recent, Shared with me, Starred and a Trash that can be restored from, and a title filter. The editor works on pages: paper size and orientation, four margins, a running header and footer with page numbers, a ruler and zoom that never reflows the text. It has paragraph styles from Title to Code, the usual character formats, links, nested bulleted, numbered and check lists, tables with merged cells, images, footnotes at the foot of their page, hard page breaks, alignment and horizontal rules, an outline with page numbers, word and page counts, and find and replace. Work saves itself with optimistic concurrency behind an advisory editing lock, and a local draft buffer keeps text that has not reached the server. Every document has a version history with automatic and named versions, a read-only preview, restore and make a copy. Owners share with people as editor, commenter or viewer, share folders whose grants their documents inherit, set an organization-wide access level that never reaches guests, and transfer ownership. Signed-in people comment in threads anchored to text that follow edits, with replies, edits, deletes, resolve and reopen. Documents import from and export to `.docx` in the browser, and print to paper or PDF from the editor's own pages. There are in-app notifications, an admin page with people, policy, counts and document recovery, an audit log, and "Load demo data" with "View as" for a set of fictional people.

## What it is not

It has no tracked changes or suggested edits, and no live co-editing: one person edits a document at a time while others read and comment. There is no anonymous or link access; every reader is an approved, signed-in member or guest. It sends no email and has no Slack, webhook or public API. There is no full-text search, only a title filter. Markdown, EPUB, typesetting templates and math are not built. There are no columns, text boxes, drawings, section-specific headers, mail merge, macros or citation manager, and spell-check is the browser's own. Below 900 px wide the app reads and comments but does not edit. It serves one organization per Space, with no billing or SSO configuration. It uses no paid editor package, hosted editor service or CDN.

## Requirements

- A current Node.js LTS release and npm.
- A Spacefast account and the `sf` command line (installed as a dev dependency and run through `node tools/sf.mjs`).
- A private Space linked to this checkout.

## Deploying into a Space

1. Link a private Space to the checkout with the Spacefast tooling. Keep the Space private; the app expects every visitor to sign in.
2. Set `CRON_KEY` yourself as a secret variable of the Space, through the Spacefast dashboard or your own `sf` session. It protects the maintenance route. Never commit it.
3. Install and build:

   ```sh
   npm ci
   npm run build:client
   npm run check
   npm run space:publish -- --message "first publish"
   npm run space:status
   ```

   `npm run build:client` must run before every publish: it writes the editor bundle, the converter worker, its WebAssembly binary and the Word reference document into `public/nebula/`, which the Space serves from `/nebula/`.
4. Open the Space and sign in. The first person to sign in completes first-run setup (the organization's name and their own display name) and becomes its first admin.
5. On `/admin/`, "Load demo data" adds the fictional Tidewater Supply Co. people, folders and documents. It can be run again safely; a second run adds nothing.

## Development

| Task | Command |
|---|---|
| Type check | `npm run typecheck` |
| Lint | `npm run lint` |
| Unit tests (the two pure cores) | `npm test -- --run` |
| One test file | `npx vitest run <file>` |
| Platform check | `npm run check` |
| Build the browser bundle | `npm run build:client` |
| Editor tests | `npm run test:editor` |
| Server compiler memory | `node tools/compiler-mem.mjs` |
| Dependency licenses | `node tools/licenses.mjs` |
| Regenerate demo content | `node tools/gen-demo.mjs` |
| Regenerate test fixtures | `node tools/gen-fixtures.mjs fidelity` and `node tools/gen-fixtures.mjs docx` |

`npm run test:editor` builds the client, serves the harness from `dist/` on a free local port, and runs the Playwright specs in `tests/editor/` against it in headless Chromium. The harness is the same client code on a static page with an in-memory server that applies the server's own save, lock and comment rules, so the editor can be tested without a Space.

## Architecture

The server is a SpacePress app under `sp/`; the browser code is a bundle under `client/`. Each directory has one job and a fixed list of what it may import:

- `sp/lib/` is the server's pure core: types, `config.ts` (every tunable), the access policy (`policy.ts`, the only place a role, status or access level is compared), validation and every other rule. It imports only its own files, has no clock and no randomness.
- `sp/platform/` holds the one clock and the one door to the signed-in identity (`actor.ts`).
- `sp/schema.ts` declares every table, each deny-all.
- `sp/data/` is the only door to the database: one file per aggregate. Every function checks `can(...)` before it reads or writes and returns plain objects; a reader without access gets "not found", never "forbidden". Every admin, manage, share and transfer function writes an audit row.
- `sp/actions/` holds the throttled mutations and queries the pages and the editor call; `sp/app/` the pages and routes; `sp/components/` the server-rendered fragments.
- `client/lib/` is the browser's pure core (it may also read `sp/lib/types.ts`, `config.ts` and `pagesetup.ts`). `client/platform/` holds the browser's clock, the draft buffer (the only storage), and `server.ts`, the only file that talks to the server. `client/editor/` is the Tiptap editor: schema, block ids, pagination, footnotes, comment decorations and keyboard map. `client/ui/` builds the toolbar, ruler, outline, comments, panels and dialogs with DOM calls only, never HTML strings. `client/convert/` runs pandoc, compiled to WebAssembly, in a Web Worker for Word import and export.

A request goes from a page, action or route to `requireActor(ctx)`, then to one `sp/data/` function, which asks the policy before touching the database. Nothing about the caller is taken from the browser, and the browser never decides access: it receives capability booleans and the server refuses regardless. Pagination adds nothing to the stored document, and zoom is a transform, so pages keep their size on every screen.

## How it was built

Nebula Docs was built from `docs/SPEC.md` by an unattended Kūkulu flight: a plan of small tasks, each with its tests, implemented and verified one at a time, with the Space published and walked at the end of every phase. The platform questions the specification left open were answered by spikes before the build; their notes and decisions are in `docs/spikes/README.md`. Every value the specification marked as an assumption was measured and kept or changed with a reason in `docs/tuning.md`. What a person still has to check by hand, phase by phase, is in `docs/manual-checks.md`.

## Dependency licenses

Production dependencies must carry a license on the allowed list: MIT, ISC, BSD-2-Clause, BSD-3-Clause, Apache-2.0, MPL-2.0, OFL-1.1, GPL-2.0-or-later or GPL-3.0-or-later. An SPDX `OR` expression passes when one side is allowed. `node tools/licenses.mjs` checks the lockfile and fails naming any package that does not. The converter, `pandoc-wasm`, is GPL-2.0-or-later.

## Spike tables the operator may drop

The spikes created tables and a bucket that the app does not use. They stay in `sp/schema.ts`, deny-all, because a published table is never removed by a build; the operator may drop them from the Space: `spike1Blobs`, `spike2Texts`, `spike2Atomic`, `spike3Chunks`, and the file bucket `spike3Images`.
