<h1 align="center">Nebula Docs</h1>

<p align="center">
  <strong>A real word processor, with real pages, in one app on one Spacefast Space.</strong><br>
  Write on the page you will print. Share it, argue in the margins, roll it back, and take it home as a Word file.
</p>

<p align="center">
  <a href="https://github.com/ericmann/nebula-docs/releases"><img alt="Release" src="https://img.shields.io/github/v/release/ericmann/nebula-docs?color=4f46e5&label=release"></a>
  <a href="LICENSE"><img alt="License: GPL-3.0-or-later" src="https://img.shields.io/badge/license-GPL--3.0--or--later-blue"></a>
  <img alt="Runs on Spacefast" src="https://img.shields.io/badge/runs%20on-Spacefast-22c55e">
  <img alt="SpacePress app" src="https://img.shields.io/badge/app-SpacePress-0f172a">
  <img alt="Editor: Tiptap 3" src="https://img.shields.io/badge/editor-Tiptap%203-6d28d9">
  <img alt="TypeScript" src="https://img.shields.io/badge/TypeScript-strict-3178c6?logo=typescript&logoColor=white">
  <img alt="Tests: Vitest and Playwright" src="https://img.shields.io/badge/tests-Vitest%20%2B%20Playwright-6e9f18">
</p>

<p align="center">
  <img alt="The Nebula Docs editor: an outline with page numbers on the left, a paged document with a table and a footnote in the middle, and comment threads on the right" src="docs/screenshots/editor.webp" width="900">
</p>

## Why it is fun

Most editors on the web give you one endless scroll and call it a document. Nebula Docs gives you paper. The page you type on has a size, four margins, a header, a footer and a page number, and it is the same page that comes out of the printer. Zoom in and nothing reflows. Add a footnote and it lands at the foot of its own page.

And it is not a toy. There is a whole small office in here: folders, sharing, comments, version history, Word import and export, an admin page and an audit log. All of it is one SpacePress app, with no editor service to rent and nothing loaded from a CDN.

## What you get

**Pages that mean it**

- Paper size and orientation, four margins, and a running header and footer with page numbers.
- A ruler, and zoom that is a transform, so a page keeps its shape on every screen.
- Footnotes at the foot of their page, hard page breaks, and print to paper or PDF straight from the editor's own pages.

**Everything you expect to type with**

- Paragraph styles from Title to Code, the usual character formats, links and alignment.
- Nested bulleted, numbered and check lists.
- Tables with merged cells, images and horizontal rules.
- An outline with page numbers, live word and page counts, and find and replace.

**Work that does not get lost**

- Autosave with optimistic concurrency behind an advisory editing lock.
- A local draft buffer that holds on to text the server has not seen yet.
- Version history with automatic and named versions, a read-only preview, restore, and make a copy.

**People**

- Share with a person as editor, commenter or viewer, or share a folder and let its documents inherit.
- An organization-wide access level that never reaches guests, and ownership transfer.
- Comment threads anchored to the text they are about. They follow edits, and take replies, edits, resolve and reopen.
- In-app notifications.

**Word, in the browser**

- Import and export `.docx` without a server round trip: pandoc, compiled to WebAssembly, runs in a Web Worker.

**A library and someone to run it**

- Nested folders, Recent, Shared with me, Starred, a title filter, and a Trash you can restore from.
- An admin page with people, policy, counts and document recovery, plus an audit log of every admin, share and transfer action.
- "Load demo data" fills the place with the fictional Tidewater Supply Co., and "View as" lets you walk around as any of its people.

<table>
  <tr>
    <td width="50%"><img alt="A comment thread anchored to a highlighted phrase, with a reply and a Resolve button" src="docs/screenshots/comments.webp"></td>
    <td width="50%"><img alt="Version history listing automatic, named and imported versions with a Restore button" src="docs/screenshots/history.webp"></td>
  </tr>
  <tr>
    <td align="center"><sub>Comments stay attached to the words they are about.</sub></td>
    <td align="center"><sub>Every version is kept, named or not, and any of them can come back.</sub></td>
  </tr>
</table>

## How it was built

Nebula Docs was built from one specification, [`docs/SPEC.md`](docs/SPEC.md), by an unattended [Kūkulu](docs/flights/nebula-docs/SUMMARY.md) flight: 214 small tasks, each with its own tests, implemented and verified one at a time, then reviewed three times before a person merged it.

- Eight spikes answered the platform questions before the build started. Their notes are in [`docs/spikes/`](docs/spikes/README.md).
- Every number the specification guessed at was measured, then kept or changed with a reason, in [`docs/tuning.md`](docs/tuning.md).
- 621 unit tests cover the two pure cores, and 49 Playwright specs drive the editor in headless Chromium.
- What a person still has to check by hand is listed, phase by phase, in [`docs/manual-checks.md`](docs/manual-checks.md).

The archive of the whole flight, with its plan, progress log and summary, is in [`docs/flights/nebula-docs/`](docs/flights/nebula-docs/).

## Run your own

You need a current Node.js LTS release, npm and a [Spacefast](https://spacefast.com) account. The `sf` command line comes with the project as a dev dependency.

### Remix it

The repository is public, so Spacefast can copy it into a new Space of your own, then build and publish it:

```sh
sf spaces create --git https://github.com/ericmann/nebula-docs
```

### Or publish from a checkout

```sh
git clone https://github.com/ericmann/nebula-docs.git
cd nebula-docs
npm ci
npm run build:client
npm run check
npm run space:publish -- --message "first publish"
npm run space:status
```

`npm run build:client` runs before every publish. It writes the editor bundle, the converter worker, its WebAssembly binary and the Word reference document into `public/nebula/`, which the Space serves from `/nebula/`. A build from Git runs it for you.

### Then

1. Open the Space and sign in. The first person to sign in names the organization and becomes its first admin. Everyone after that joins and waits for an admin to approve them.
2. On `/admin/`, press "Load demo data" to meet Tidewater Supply Co. It is safe to press twice; the second run adds nothing.
3. Set `CRON_KEY` as a secret variable of the Space. It protects the daily maintenance route. Never commit it.

## What it does not do

One person edits a document at a time while others read and comment: there is no live co-editing, and no tracked changes or suggested edits. Every reader is an approved, signed-in member or guest, so there are no anonymous links. It sends no email and has no webhooks or public API. Search is a title filter, not full text. There are no columns, text boxes, drawings, math, mail merge or macros, and spell-check is the browser's own. Below 900 px wide the app reads and comments but does not edit. One Space serves one organization.

## Under the hood

The server is a SpacePress app under `sp/`; the browser code is a bundle under `client/`. Each directory has one job and a fixed list of what it may import.

| Directory | Job |
|---|---|
| `sp/lib/` | The server's pure core: types, every tunable (`config.ts`), the access policy (`policy.ts`), validation and every other rule. No clock, no randomness, no imports from outside itself. |
| `sp/platform/` | The one clock, and the one door to the signed-in identity (`actor.ts`). |
| `sp/schema.ts` | Every table, each deny-all. |
| `sp/data/` | The only door to the database, one file per aggregate. Every function asks `can(...)` before it reads or writes. |
| `sp/actions/` | The throttled mutations and queries that pages and the editor call. |
| `sp/app/`, `sp/components/` | Pages, routes and server-rendered fragments. |
| `client/lib/` | The browser's pure core. |
| `client/platform/` | The browser's clock, the draft buffer (the only storage), and `server.ts`, the only file that talks to the server. |
| `client/editor/` | The Tiptap editor: schema, block ids, pagination, footnotes, comment decorations and keyboard map. |
| `client/ui/` | Toolbar, ruler, outline, comments, panels and dialogs, built with DOM calls only, never HTML strings. |
| `client/convert/` | pandoc as WebAssembly in a Web Worker, for Word import and export. |

A few rules do most of the work:

- **The browser never decides access.** It receives capability booleans, and the server refuses regardless. Nothing about the caller is taken from the browser.
- **No access means "not found".** A reader without access never learns that a document exists.
- **Pagination adds nothing to the document.** Pages are drawn around the stored text, not saved into it.
- **Every rule has a test that fails when the rule is removed.** The layering itself is checked by tests that read the repository as text.

[`CLAUDE.md`](CLAUDE.md) has the full module map and the check behind each constraint; [`docs/TDD.md`](docs/TDD.md) has the data model.

## Development

| Task | Command |
|---|---|
| Type check | `npm run typecheck` |
| Lint | `npm run lint` |
| Unit tests | `npm test -- --run` |
| One test file | `npx vitest run <file>` |
| Platform check | `npm run check` |
| Build the browser bundle | `npm run build:client` |
| Editor tests | `npm run test:editor` |
| Server compiler memory | `node tools/compiler-mem.mjs` |
| Dependency licenses | `node tools/licenses.mjs` |
| Regenerate demo content | `node tools/gen-demo.mjs` |
| Regenerate test fixtures | `node tools/gen-fixtures.mjs fidelity` and `node tools/gen-fixtures.mjs docx` |

`npm run test:editor` builds the client, serves a harness from `dist/` on a free local port, and runs the specs in `tests/editor/` against it. The harness is the same client code on a static page, with an in-memory server that applies the server's own save, lock and comment rules, so the editor can be tested without a Space.

<details>
<summary>Spike tables the operator may drop</summary>

The spikes created tables and a bucket that the app does not use. They stay in `sp/schema.ts`, deny-all, because a published table is never removed by a build. The operator may drop them from the Space: `spike1Blobs`, `spike2Texts`, `spike2Atomic`, `spike3Chunks`, and the file bucket `spike3Images`.

</details>

## License

Nebula Docs is free software under the [GNU General Public License, version 3 or later](LICENSE).

Production dependencies must carry a license on the allowed list: MIT, ISC, BSD-2-Clause, BSD-3-Clause, Apache-2.0, MPL-2.0, OFL-1.1, GPL-2.0-or-later or GPL-3.0-or-later. `node tools/licenses.mjs` checks the lockfile and fails naming any package that does not. The converter, `pandoc-wasm`, is GPL-2.0-or-later.
