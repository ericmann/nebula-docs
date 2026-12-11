# Spike digest

The eight spike notes in this folder, condensed. Every later task reads this page for platform mechanics. Where this page and a task's wording differ on mechanics, this page wins, and the task wins on behavior (CLAUDE.md, "Platform"). Each point below says whether it **confirms**, **extends** or **replaces** `docs/platform/sextant-digest.md` (called "Sextant" here). Sextant's rules that no spike touched are carried over at the end, under "Carried over from Sextant".

Platform as measured: Spacefast CLI 0.15.1. The linked Space is `nebula-docs`. The session is the operator's WordPress user. Versions v1 to v13 were spike publishes; v13 is live and holds no spike pages.

## Spike 1: browser code and the server

Decision: the client bundle is a static file under `public/`, loaded by `metadata.scripts`. It calls the `query` and `mutation` exports in `sp/actions/` through the platform's abilities endpoint, sending `X-WP-Nonce` taken from a bound form on the page.

- Extends Sextant ("Mutation options", "Forms and lists"): the same actions are reachable from `fetch`. A mutation is `POST /wp-json/wp-abilities/v1/abilities/nebula-docs/<kebab-case name>/run` with `{"input":{...}}`. A query is a `GET` with `?input[k]=v`, and its values arrive as strings. The response is the handler's return value as JSON.
- Extends Sextant ("Errors"): `HttpError(status, code, message)` reaches the browser as that status with `{"code":"sp_<code>","message":...}`, the code prefixed with `sp_`. The `Conflict` detail does not survive and has to travel in the message or through a follow-up query.
- Replaces SPEC 9's option (a): a client component under `sp/components/` cannot import `client/` (F1210, outside `sp/`), and a bundle copied under `sp/` is compiled as server code (`document` isn't defined). There is no `sp/app/editor-mount.tsx` and there are no `/api/doc/` routes.
- Extends Sextant: a component cannot render `<script>`. Scripts go in `metadata.scripts`, stylesheets in `metadata.links`. `metadata` accepts only title, description, canonical, robots, openGraph, twitter, viewport, themeColor, links, jsonLd and scripts.
- Extends Sextant ("Mutation options"): `rateLimit: "30/min"` per mutation. The 31st call in a minute answers **429 with an HTML page and no `Retry-After`**.
- JSON routes need `X-WP-Nonce` for `POST` (401 without it); `GET` routes work without it. The `Origin` equals `"https://" + headers.host`.

## Spike 2: large text

Decision: `single`. One mutation carries the whole body. 64 KB to 16 MB of ASCII stored and read back intact, and the writes of one mutation are atomic.

- Extends Sextant ("Schema builders"): `f.text()` holds at least 16 MB. Server `.length` and `.slice` agree with the browser's.
- Extends Sextant: one mutation is one transaction, and a throw rolls back every write in it. Page-render writes (Sextant's "Writes from a page render") were not tested for atomicity.
- Extends Sextant: table and action export names share one namespace (F1221 "names two things").

## Spike 3: image bytes

Decision: `storage`. The browser uploads to a private file bucket, a mutation attaches the file id, and `/api/img/[id]/` redirects to the file's signed URL.

- Extends Sextant: server code can only read a bucket (`get(id)`, `readText(id)`, `readBase64(id)`). Uploads are `POST /wp-json/spacepress/v1/files/<bucket>` with the multipart field `file`.
- Extends Sextant: a route cannot return raw binary. `body` is a string and is UTF-8 encoded on the way out. `atob` is unavailable, and `new Response(...)` takes only a string. Use `302` to `meta.url`.
- Extends Sextant ("Schema builders"): `files({ accept, maxBytes, access })` requires a numeric `maxBytes`. `sp/schema.ts` reads it from `./lib/config` (rule 9).

## Spike 4: the converter

Decision: pandoc, through `pandoc-wasm` 1.1.0 (pandoc 3.10) in a module worker served from `/nebula/`.

- New (nothing in Sextant). The binary is 58.6 MB, served uncompressed and cached for a year. The first live conversion took 2.3 s, then about 0.2 s per conversion. The round trip kept headings, nested lists, tables and footnotes.

## Spike 5: print

Decision: Chromium is the reference. The SPEC 6.5 print CSS prints exactly the given pages for Letter and A4. Firefox cannot be measured headless, so its notice is shown.

- New (nothing in Sextant).

## Spike 6: compiler memory

Decision: keep `can` as one function of plain `if` statements over a flat `Subject`. The whole spike tree measured 6 MB, and a 200 KB literal module adds about 3 MB.

- Extends Sextant ("Compiler memory budget"): under CLI 0.15.1 the compiler is far cheaper than Sextant measured, and Sextant's 1,250 MB line costs about 1 MB here. Sextant's statement rules for `can` and the 3300 MB budget **stay in force**. Measure on every server change.

## Spike 7: static files and fonts

Decision: `public/nebula/` is served at `/nebula/`. `tools/build-client.mjs` copies the build there, and the directory is git-ignored but still published.

- Extends Sextant (Sextant served no static files). Content types are right except `.wasm` (`application/octet-stream`). Everything is `private, no-store` with an ETag, except `.wasm` (a year). Workers and fonts load same-origin. A 30 MB file is served whole.

## Spike 8: paged editing

Decision: `own-line`, our own decoration plugin. It splits paragraphs between lines with float spacers at the breaks `paginate` computes, and it passed the fidelity checks on 63 pages with 6 ms of repagination work.

- New (nothing in Sextant).

## Transport recipe

Verbatim from spike 1's note.

The server side is an ordinary action in `sp/actions/<aggregate>.ts`:

```ts
// sp/actions/doc.ts
import { mutation, query } from "spacepress";
import { config } from "../lib/config";
import { requireActor } from "../platform/actor";
import { nowMs } from "../platform/clock";
import { saveBody } from "../data/bodies";
import { toHttpError } from "./guard";

export const docSave = mutation({ access: "authenticated", rateLimit: config.rate.save }, async (ctx, input: { id: number; body: string; baseRev: number }) => {
  try {
    const actor = await requireActor(ctx);
    return await saveBody(actor, Number(input.id), input.body, Number(input.baseRev), nowMs());
  } catch (e) {
    return toHttpError(e); // throws HttpError(status, code, message)
  }
});

export const docHead = query({ access: "authenticated" }, async (ctx, input: { id: string }) => { /* Number(input.id) */ });
```

The client side lives only in `client/platform/server.ts`:

```ts
const APP = "nebula-docs";
function abilityUrl(name: string): string {
  // docSave -> doc-save
  return `/wp-json/wp-abilities/v1/abilities/${APP}/${name.replace(/[A-Z]/g, (c) => "-" + c.toLowerCase())}/run`;
}
function nonce(): string {
  const f = document.querySelector<HTMLInputElement>("form[data-nebula-nonce] input[name=_wpnonce]");
  return f ? f.value : "";
}
export async function callMutation(name: string, input: object): Promise<unknown> {
  const res = await fetch(abilityUrl(name), {
    method: "POST", credentials: "same-origin",
    headers: { "content-type": "application/json", accept: "application/json", "x-wp-nonce": nonce() },
    body: JSON.stringify({ input }),
  });
  return settle(res);
}
export async function callQuery(name: string, input: Record<string, string | number>): Promise<unknown> {
  const qs = new URLSearchParams();
  for (const k in input) qs.set(`input[${k}]`, String(input[k]));
  const res = await fetch(`${abilityUrl(name)}?${qs}`, { credentials: "same-origin", headers: { accept: "application/json", "x-wp-nonce": nonce() } });
  return settle(res);
}
async function settle(res: Response): Promise<unknown> {
  if (res.status === 429) throw { status: 429, code: "rate_limited" };   // the body is HTML
  const text = await res.text();
  const data = text ? JSON.parse(text) : null;
  if (!res.ok) throw { status: res.status, code: String(data?.code ?? "").replace(/^sp_/, ""), message: data?.message ?? "" };
  return data;
}
```

Error status and code: the HttpError's status is the response status. The code is `data.code` with the `sp_` prefix removed. A `Conflict` detail (head rev, editor name) does not survive `HttpError`, so put it in the message, or have the client make a follow-up `query` for the head.

## Mount recipe

Verbatim from spike 1's note.

The page renders the mount element and a nonce form, and loads the files in its `metadata`:

```tsx
// sp/app/d/[id]/page.tsx
export const metadata = {
  title: "Document",
  scripts: [{ src: "/nebula/nebula-editor.js", strategy: "defer" }],
  links: [{ rel: "stylesheet", href: "/nebula/nebula-editor.css" }],
};
// in the JSX: a bound form, hidden, as the nonce carrier (any harmless mutation), and the mount point
<form action={noop} data-nebula-nonce="1" hidden><button>noop</button></form>
<div id="nebula-root" data-nebula-mount="editor" data-doc-id={String(id)} data-caps={JSON.stringify(caps)}></div>
```

Rules:
- Never render `<script>` in a component. Use `metadata.scripts`, with `strategy: "defer"` for the classic IIFE bundle.
- Every literal input `name` inside a bound form must be a field of its mutation's input type.
- The `/nebula/` path is provisional; S7 fixes it. `dist/` is git-ignored and so not published, so the build has to copy the bundle under `public/`.
- `metadata` is static per page module. Data for the client goes in `data-*` attributes on the mount element, which hold server-sent booleans only (rule 7).

## Session in tests

Verbatim from spike 1's note.

`tools/lib/browser.mjs` `openSession()` mints the session (`tools/session.mjs`, `.flight/state.json`) and returns `{ page, base }`. A walk opens `base + "/d/<id>/"`, waits for `[data-nebula-ready="1"]`, and can call the transport from inside the page with `page.evaluate(...)`, reading `_wpnonce` from the page's form. The session is the operator's own WordPress user (id 2 on this Space). Probes run from scratch files, not committed tools, and never print the session or a query string.

## Save protocol

Verbatim from spike 2's note.

`single`: one `mutation` call carries the whole body, up to `body.maxBytes` (2,000,000 today; 16 MB measured fine). No `bodies.appendPart` or part size is needed. The body is still stored in `bodyChunks` rows of `body.chunkChars` characters, as SPEC 5 requires; the column could hold more, but chunking keeps every row small.

## Atomicity

Verbatim from spike 2's note.

The writes inside one mutation are atomic: a throw rolls back every write made earlier in the call. So the flip-last order (write new chunks, then the snapshot, then update `documents` last) is not *required* for safety. It is kept anyway (SPEC 6.2): it costs nothing, and it stays correct if a write path ever runs outside a mutation (for example a page render, where atomicity was not tested).

Save timing: a 2 MB save took under 1 s and a read about 0.4 s, which fits `save.minIntervalMs`.

## Image recipe

Verbatim from spike 3's note.

`storage`.

- Schema: one private bucket, `export const imageFiles = files({ accept: [the four image types], maxBytes: config.image.maxBytes, access: { create: "authenticated", read: "owner", delete: "owner" } })`. `files()` requires a positive integer `maxBytes`, and rule 9 forbids writing the number outside `config.ts`, so `sp/schema.ts` imports `./lib/config` (a file that imports nothing). `sf check` accepts `config.image.maxBytes` there, and the `images` table row from the TDD. `images.storageRef` holds **the bucket file id as text** (for example `"17"`), and the row also keeps `mime` and `sizeBytes`. Name the bucket so it does not clash with a table export name (F1221), for example `imageFiles`.
- Upload (in `client/platform/server.ts`): `POST /wp-json/spacepress/v1/files/imageFiles`, `FormData` field `file`, header `X-WP-Nonce`. Read `data.id`. Then call the mutation `imagePut({ documentId, fileId })`. Server: `images.put(actor, documentId, fileId)` calls `can(doc.edit)`, reads `ctx.files.imageFiles.get(fileId)` (it must exist and its `ownerId` must be the signed-in user's id, read only through the actor door), checks `mime` against `config.image.types` and `size` against `config.image.maxBytes`, and inserts the `images` row. An uploaded file that is never attached stays orphaned in the bucket, which is harmless.
- Serving `/api/img/[id]/`: `route.ts` with `access = "authenticated"` and `GET` only. It runs `optionalActor(ctx)` (404 when null), then `images.get(actor, id)`, which calls `can(image.read)` (through `doc.read`) and returns `{ storageRef }`. Then `ctx.files.imageFiles.get(Number(storageRef))`, then `return { status: 302, headers: { location: meta.url, "cache-control": "private, no-store" }, body: "" }`. Return 404 on any refusal (never 403). The signed URL lasts about 5 minutes, so the editor re-requests the route rather than caching the signed URL.
- `image.maxBytes` stays 5000000 (not the 1000000 rows value). The bucket's own `maxBytes` enforces it as well.

## Static recipe

Verbatim from spike 7's note.

- **Directory:** `public/nebula/`. `tools/build-client.mjs` builds into `dist/client/` and then copies everything there (except source maps) to `public/nebula/`, clearing the directory first. `public/nebula/` is generated and git-ignored.
- **URL prefix:** `/nebula/`. The bundle is `/nebula/nebula-editor.js`, the styles are `/nebula/nebula-editor.css`, and later the worker, the converter binary and the fonts go in the same place (for example `/nebula/convert-worker.js`, `/nebula/pandoc.wasm`, `/nebula/fonts/<file>.woff2`). Anything written to `dist/client/` is published with them.
- **Loading:** per S1's mount recipe, `metadata.scripts: [{ src: "/nebula/nebula-editor.js", strategy: "defer" }]` and `metadata.links: [{ rel: "stylesheet", href: "/nebula/nebula-editor.css" }]`.
- **Fonts:** `@font-face { src: url("/nebula/fonts/<file>.woff2") format("woff2"); font-display: block; }` in the bundle's CSS. Same origin, no CDN (rule 19).
- **Binary:** fetch it, then `WebAssembly.instantiate(await res.arrayBuffer())`, never `instantiateStreaming`.
- **Publish order:** `npm run build:client` before every `npm run space:publish` (CLAUDE.md publish protocol), so `public/nebula/` is never stale.

## Converter choice

Verbatim from spike 4's note.

`pandoc`.

- Install: `pandoc-wasm@1.1.0` (pandoc 3.10, GPL-2.0-or-later) as a production dependency. Its dependency `@bjorn3/browser_wasi_shim@^0.4.2` (MIT OR Apache-2.0) comes with it. `tools/licenses.mjs` must accept an SPDX `OR` expression when one alternative is on the rule 24 list.
- Ship: `client/convert/worker.ts` imports `pandoc-wasm/src/core.js` and is bundled by `tools/build-client.mjs` into `dist/client/` as a module worker. `node_modules/pandoc-wasm/src/pandoc.wasm` is copied there too, so both are published under `/nebula/` (S7's static recipe).

## Print recipe

Verbatim from spike 5's note.

- CSS that worked: `@page { size: <letter|A4> <portrait|landscape>; margin: 0 }`; `html, body { margin: 0; padding: 0 }`; each computed page is a block of exactly the paper size (from `pageBox(...)`: 816 x 1056 CSS px is 8.5 x 11 in at 96 dpi), `box-sizing: border-box`, `overflow: hidden`, `break-after: page`; the last block `break-after: auto`, or the PDF gains a blank fourth page. Hide the desk, ruler, comments and chrome under `@media print`.
- Fidelity test (P4): `page.emulateMedia({ media: "print" })`, then `page.pdf({ preferCSSPageSize: true, printBackground: true })`, then the per-page text with **`pdfjs-dist` 6.5.438** (`pdfjs-dist/legacy/build/pdf.mjs` in Node, `getTextContent()` items joined by spaces, whitespace collapsed). Take the first and last eight words of each page from that text. Add `pdfjs-dist@6.5.438` as a dev dependency in the task that writes the fidelity test. `pdftotext` (poppler) is also on this machine, but is not used, so the test depends only on npm.

## Policy shape

Verbatim from spike 6's note.

Keep `can` as one function of plain `if` statements. No `return` combines `&&`, `||` or `?:` (rule 16, `policy-plain-returns`). The `Subject` is PLAN.md's flat record. `factsFor` lives in `sp/data/documents.ts` and is called once per document function. Verbatim skeleton (the spike's code):

```ts
// sp/lib/policy.ts
import type { Actor, Caps, DocFacts, DocRole, GrantRole } from "./types";

export type Action =
  | "org.manage" | "member.read_list" | "doc.create" | "doc.read" | "doc.edit" | "doc.comment" | "thread.resolve"
  | "comment.edit_own" | "comment.delete_any" | "doc.history" | "doc.restore_version" | "doc.share" | "doc.export"
  | "doc.trash" | "doc.restore_trash" | "doc.delete" | "doc.transfer" | "doc.list_meta" | "lock.break"
  | "folder.create" | "folder.manage" | "folder.share" | "folder.read" | "image.read" | "demo.act_as";

export type Subject = {
  doc: DocFacts | null;
  authorId: number | null;
  folderOwnerId: number | null;
  folderGrants: GrantRole[];
  targetIsDemo: boolean;
};

function rank(role: string): number {
  if (role === "owner") return 4;
  if (role === "editor") return 3;
  if (role === "commenter") return 2;
  if (role === "viewer") return 1;
  return 0;
}

function roleOfRank(n: number): DocRole | null {
  if (n === 4) return "owner";
  if (n === 3) return "editor";
  if (n === 2) return "commenter";
  if (n === 1) return "viewer";
  return null;
}

export function isActive(actor: Actor): boolean {
  return actor.status === "active";
}

export function isAdmin(actor: Actor): boolean {
  if (actor.status !== "active") return false;
  return actor.orgRole === "admin";
}

export function effectiveRole(actor: Actor, facts: DocFacts): DocRole | null {
  if (actor.status !== "active") return null;
  if (actor.memberId === facts.ownerId) return "owner";
  let best = 0;
  if (facts.docGrant !== null) best = rank(facts.docGrant);
  for (const g of facts.folderGrants) {
    const r = rank(g);
    if (r > best) best = r;
  }
  if (actor.orgRole !== "guest") {
    const r = rank(facts.generalAccess);
    if (r > best) best = r;
  }
  return roleOfRank(best);
}

export function can(actor: Actor, action: Action, subject: Subject): boolean {
  if (actor.status !== "active") return false;
  const admin = actor.orgRole === "admin";
  const guest = actor.orgRole === "guest";
  if (action === "org.manage") return admin;
  if (action === "member.read_list") return !guest;
  if (action === "doc.create") return !guest;
  if (action === "folder.create") return !guest;
  if (action === "demo.act_as") {
    if (!admin) return false;
    return subject.targetIsDemo;
  }
  if (action === "folder.manage" || action === "folder.share") {
    if (subject.folderOwnerId === null) return false;
    return subject.folderOwnerId === actor.memberId;
  }
  if (action === "folder.read") {
    if (subject.folderOwnerId === actor.memberId) return true;
    return subject.folderGrants.length > 0;
  }
  const facts = subject.doc;
  if (facts === null) return false;
  const role = effectiveRole(actor, facts);
  const r = role === null ? 0 : rank(role);
  if (action === "doc.list_meta") return admin;
  if (action === "doc.transfer") {
    if (r === 4) return true;
    return admin;
  }
  if (action === "doc.restore_trash") {
    if (r === 4) return true;
    return admin;
  }
  if (action === "doc.delete") return r === 4;
  if (facts.trashed) return false;
  if (action === "doc.read" || action === "doc.export" || action === "image.read") return r >= 1;
  if (action === "doc.edit" || action === "doc.history" || action === "doc.restore_version") return r >= 3;
  if (action === "doc.comment") return r >= 2;
  if (action === "comment.edit_own") {
    if (r < 2) return false;
    return subject.authorId === actor.memberId;
  }
  if (action === "thread.resolve") {
    if (r >= 3) return true;
    if (r < 2) return false;
    return subject.authorId === actor.memberId;
  }
  if (action === "comment.delete_any" || action === "doc.share" || action === "doc.trash" || action === "lock.break") return r === 4;
  return false;
}

export function docSubject(facts: DocFacts): Subject {
  return { doc: facts, authorId: null, folderOwnerId: null, folderGrants: [], targetIsDemo: false };
}
// ... orgSubject(), authoredSubject(facts, authorId), folderSubject(ownerId, grants), demoSubject(isDemo) build the same record.

export function capsFor(actor: Actor, facts: DocFacts): Caps {
  const s = docSubject(facts);
  return { read: can(actor, "doc.read", s), edit: can(actor, "doc.edit", s), /* ... one can() per field */ };
}
```

```ts
// sp/data/documents.ts
export async function factsFor(actor: Actor, id: number): Promise<DocFacts> {
  const doc = await db.system.documents.get(id);
  if (!doc) throw new NotFound("document");
  // the actor's own grant on the document, then on each ancestor folder (ancestors(...) nearest first)
  const folderGrants: GrantRole[] = [];
  for (const folderId of ancestors(folders, doc.folderId)) { /* push the actor's grant role, if any */ }
  return { ownerId: doc.ownerId, generalAccess: doc.generalAccess, docGrant: own, folderGrants: folderGrants, trashed: doc.trashedAt !== null };
}
// every caller:  const facts = await factsFor(actor, id); if (!can(actor, "doc.edit", docSubject(facts))) throw new Forbidden(...);
// reads map "cannot read" to NotFound, never Forbidden (SPEC 6.2).
```

Rules that still hold, from the digest: never `return a() && b.c` (or `||`, `?:`) in `can` or in the helpers called from many places; do not split `can` into one helper per action; measure with `node tools/compiler-mem.mjs` on every server change and stay at or under 3300 MB.

## Large literals

Verbatim from spike 6's note.

Affordable. A 200,000-character string literal module costs about 3 MB of compiler memory (6 to 9 MB), passes `sf check`, and passes the hosted build (v12), where the page rendered it. A 2,000,000-character literal costs 30 MB. `sp/data/demoContent.ts` can hold every demo body as plain string literals, so no size cap below 2 MB is needed. Keep each body one literal (`export const PLAN_BODY = "..."`) rather than a large concatenation.

## Pagination engine

Verbatim from spike 8's note.

`own-line`: our own decoration plugin, which splits paragraphs between lines. No package is installed.

How the gap inside a paragraph is made (P4-08 builds on this):
- One `Decoration.widget(0, ..., { side: -1 })` holds every page break. The widget's element is `contentEditable=false` and marked (for example `data-paging`) so that measuring, the word count and the comment code can skip it. It adds nothing to the document (rule 21).
- For page k, the plugin appends a spacer `div` (`float: left; clear: both; width: 0; height: 0; margin-top: <used_k px>`) and then a breaker `div` (`float: left; clear: both; width: 100%; height: <textHeight − used_k + bottom margin + gap + top margin>`). Inside the breaker are the footer of page k, the gap (desk color, negative side margins to span the sheet), and the header of page k+1. `used_k` is the distance in raw layout from the first line of page k to the first line of page k+1, as `paginate` decides: whole lines, a heading moved with its next block, a table split between rows, footnote space reserved.
- The line boxes that would overlap a breaker are pushed below it by the browser, so a paragraph continues on the next page with no document change. Block boxes are not moved, only their lines.
- Measure in raw layout: add a class that sets the widget to `display: none`, read `Range.getClientRects()` for each text node in the changed range (merging rects on the same line), then remove the class. All of this happens in one task after `paging.debounceMs`.
- Print: hide the gaps (`display: none`), so every page is exactly the paper height. Use `@page { size: <paper> <orientation>; margin: 0 }`, `* { orphans: 1; widows: 1 }`, and no browser pagination of its own. Chromium then cuts the PDF exactly at the editor's page boundaries. P4-15 can use this period slicing rather than cloning pages into blocks. If it clones instead, it keeps `orphans/widows: 1` and S5's `break-after` rules.

## Carried over from Sextant

These are SPEC 9's "Known from Sextant's flight" points and the rest of Sextant's digest that no spike replaced. Each is **confirmed** unless marked. The spikes touched these only incidentally.

- **Identity.** `ctx.user` is `{ id: number; name: string; role: string } | null` in page `props`, layout `props`, query and mutation `ctx`, and route `ctx` (the second argument). Confirmed: S1's route saw `ctx.user.id` 2. Use `name` to pre-fill `/join/` and ignore `role`. Only `sp/platform/actor.ts` reads it (rule 5).
- **Pages.** `props` is `{ params, user, db }`. There is no query string: every view or page number is a path segment (`.../page/[n]/`), written with a trailing slash in links. Unknown segment values render `notFound()`.
- **Navigation.** `redirect()` works from a page and fails inside a mutation. After a post, render a link from `useFormState(m).result`, or use a GET page that redirects. `notFound()` and `redirect()` work from helper files.
- **Writes during render.** `db.system.<kind>.create/update` works in a page render, but a path without a trailing slash renders twice, so render-time writes are idempotent: read first, write only when missing, and let a unique key be the last guard.
- **Cron.** A cron path must be literal. The secret travels as `authorization: Bearer <CRON_KEY>` (or `CRON_SECRET`), never in the path. `process.env.CRON_KEY` reads a Space variable, `request.headers` is a plain object, and `console.log` does not reach `npm run space:logs`. Run a cron once through a small tool that loads `.flight/env`, calls `sf crons run <path> --header "authorization: Bearer <key>"`, redacts the key, and prints only the status. `sf env set` once left a Space's runtime failed and is never run.
- **Schema builders.** `table({...}, { access: DENY })` with `DENY = { read: false, create: false, update: false, delete: false }`. `.optional()` reads back as `T | null`, and `.nullable()` is refused. Unique text needs `.max(191)`. A `select` write needs a value typed as the literal union. `db.system.<kind>` supports `list({ where, orderBy, limit, offset, columns })`, `get(id | filter)` (null when absent), `count({ where })`, `create`, `update(id, patch)`, `delete(id)` and `paginate`. `where` supports equality, `null`, `in`, `notIn`, `gt`, `gte`, `lt`, `ne`, `OR` and `NOT`, with no `contains`. `orderBy` is one object with its keys in priority order. There is no `upsert`, `updateMany` or `deleteMany`. Never read a deny-all table without `.system`. Extended by S3: `files({...})` buckets.
- **Mutation options.** `mutation({ access: "authenticated", rateLimit: config.rate.write }, async (ctx, input: In) => ...)`, with `rateLimit` a string. The second parameter's type is the form's fields, and every literal input `name` in a bound form must be one of its fields. Extended by S1 (abilities endpoint, 429 behavior).
- **Forms and lists.** Without JavaScript a bound form posts to `/wp-json/spacepress/v1/actions/<name>` and comes back to the same page with `?_flash=`. Bracketed names are refused. Variable-length lists use numbered fields, and every one is posted. `<textarea>` takes `defaultValue`.
- **Errors.** Domain errors are classes in `sp/lib/errors.ts`, and `instanceof` works across modules. The mapper throws `HttpError(403|404|422|409|500, ...)`. No code may follow an unconditional `throw`. Pages catch `Forbidden` and `NotFound` and call `notFound()`. Extended by S1 (`sp_` prefix).
- **Clock.** `Date.now()` works on the runtime in `sp/platform/clock.ts` (`nowMs()` and `nowSec()`), and the runtime is in UTC.
- **Language subset for `sp/lib`.** No `localeCompare` (byte order on the runtime), no generic functions, no class field without an initializer, no `Object.keys`/`entries`/`values` or `for ... in`, no `throw e`. A case-insensitive order is `a.toLowerCase() < b.toLowerCase()`, then the id. Also from the guide (S1, S2): no `Promise.all`, no async array callbacks, no spread arguments, a typed empty array literal, and nullable `get` results checked before use.
- **`sf check` scope.** It compiles only modules reachable from a page, layout, action or route. Core files that nothing imports yet are checked only by `tsc`, ESLint and Vitest. Confirmed by S6.
- **Schema changes.** Additive only from the first publish (v1): new tables, or new columns with `.optional()` or `.default(...)`. Never remove or rename a published table or column, spike tables included. **Replaced:** Sextant's "the Space refuses every schema" was a fault of Sextant's own Space. This Space accepted every schema publish so far (v1 to v13).
- **Emptying tables.** `node tools/sf.mjs db tables --json`, then `db rows list` and `db rows delete <table> --data '[{"id":1}]' --yes`, 50 at a time. Never touch `wp_sp__*` or the WordPress tables.
- **Film hosting.** `node tools/sf.mjs storage put <file> --content-type video/mp4 --json`, private, never `--public`.

## Spike tables

Left in `sp/schema.ts` for the operator to drop after the flight (SPEC 6.8). Each is deny-all and unused:

- `spike1Blobs` (table, S1)
- `spike2Texts` (table, S2)
- `spike2Atomic` (table, S2)
- `spike3Chunks` (table, S3)
- `spike3Images` (private file bucket, S3)
