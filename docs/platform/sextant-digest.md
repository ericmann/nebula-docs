# Spike digest

The eight notes in this folder, condensed. Where this page differs from a task's wording, this page wins on mechanics and the task wins on behavior (CLAUDE.md, "Platform recipes"). Spikes 1 to 5 ran live; spike 6 could not run (FALLBACK below); spike 7 read help and docs only.

## Differences from the plan

1. **Pages cannot read the query string** (spike 2). `props` is `{ params, user, db }` only. Every view SPEC 6.3 selects with `?view=`, `?scope=`, `?cycle=`, `?tab=`, `?period=`, `?member=` or a page number becomes a path segment ("Page params and query"). Affects P1-14, P2-19, P2-21, P2-24, P3-15, P3-18, P4-14, P4-15, P4-16, P4-18, P5-09, P6-09, P7-03, P7-04.
2. **A cron path cannot carry `CRON_KEY`** (spike 3): secrets are refused in templates, and cron paths must be literal. The secret travels in `authorization: Bearer`. Affects P5-10, P5-13, P5-14, P7-05.
3. **`redirect()` inside a mutation fails** with "Internal server error" (spike 5). A post always returns to its own page; navigation after a post is a link rendered from `useFormState(m).result`, or a GET page that calls `redirect()`. Affects P1-07, P1-09, P2-20, P5-08 (`openNotificationItem`), P5-09.
4. **The Space currently refuses every schema** (spikes 5 and 6): removing spike 2's table retired it and the internal `sp__revisions` without dropping them, and the hosted build now fails on any schema. A person must drop `wp_sp_spike_rows` and `wp_sp__revisions` once ("After a schema change"). Until then every publish of a schema fails. Affects P1-15, P2-24, P3-18, P4-18, P5-14, P6-09, P7-01 to P7-05. Schema changes from now on are additive only: P1-01, P2-01, P3-01, P4-01, P5-01.
5. **`sf check` compiles only modules reachable from a page, layout, action or route** (spike 4). A `sp/lib/` file nobody imports yet is checked only by `tsc`, ESLint and Vitest. Every core task (P1-02, P1-03, P2-02 to P2-08, P3-02 to P3-06, P4-02 to P4-05, P5-02, P5-03).
6. **One form per variable-length list works only with numbered fields, all of them posted** (spike 5). Affects P2-20 (inline key results), P3-12, P3-14.
7. **`localeCompare` differs on the runtime**; generic functions are refused (spike 1). Affects P2-07 and every sort by title.

## Clock

`sp/platform/clock.ts` keeps `Date.now()`; it works on the runtime and agrees with the local clock (spike 1). The runtime's own time zone is UTC. `Intl.DateTimeFormat` with `timeZone` works, but v1 stores only `utcOffsetMin` and no zone names.

```ts
export function nowMs(): number { return Date.now(); }
export function nowSec(): number { return Math.floor(nowMs() / 1000); }
```

## Language subset for sp/lib

Safe and identical to Node: arithmetic, `Math.floor`, `Math.trunc`, `%` (JS sign rules), `Number.isInteger`, `parseInt(s, 10)`, `Number(s)`, IEEE float sums, `for ... of`, arrays (`slice`, `includes`, `indexOf`, `push`), `sort` with an explicit comparator (stable), `Map`, `Set`, `JSON.stringify`, template literals, `??`, `||`, string `padStart`, `slice`, `split`, `join`, `trim`, `toLowerCase`, comparison with `<`.
Never: `localeCompare` (byte order on the runtime), generic functions (`function f<T>`; generic type aliases are fine), a class field without an initializer, `Object.keys`/`entries`/`values` and `for ... in` (constraint), `throw e` (only `throw new X(...)`).
Case-insensitive order: `a.toLowerCase() < b.toLowerCase()`, then the id.

## Actor door

Every handler's own object has a `user` field: page `props`, layout `props`, query or mutation `ctx`, route `ctx` (second argument). `user` is `{ id: number; name: string; role: string } | null`; `name` pre-fills `/join`; `role` is ignored.

```ts
// sp/platform/actor.ts
type HasUser = { user: { id: number; name: string } | null };
export async function requireActor(ctx: HasUser): Promise<Actor> { /* ... */ }
// page:     export default async function P(props: PageProps) { const actor = await requireActor(props); }
// layout:   export default async function L(props: LayoutProps) { const actor = await optionalActor(props); }
// action:   mutation({ access: "authenticated", rateLimit: config.rate.write }, async (ctx, input: In) => { const actor = await requireActor(ctx); });
// route:    export async function GET(request: RouteRequest, ctx: RouteCtx) { const actor = await optionalActor(ctx); }
```

Types: `PageProps`, `LayoutProps` from `spacepress/app`; `RouteCtx`, `RouteRequest`, `RouteResponse` from `spacepress/server`. Pages cannot call a `query` export.

## Page params and query

`props.params.<name>` is a string, typed from the folder names (`sp/app/teams/[id]/page.tsx` gives `params.id`). There is no query string. Map SPEC 6.3's query views to path segments, always written with a trailing slash in links:

| SPEC 6.3 | Path |
|---|---|
| `/goals?view=&scope=&cycle=` | `/goals/` (tree, all, current); `/goals/view/[view]/[scope]/[cycle]/` with `view` tree or table, `scope` all, company, units or mine, `cycle` an id or `current` |
| `/key-results/[id]?tab=` | `/key-results/[id]/` (discussion); `/key-results/[id]/[tab]/` |
| `/teams/[id]?period=` | `/teams/[id]/period/[periodKey]/` |
| `/reflection/[unitId]/[periodKey]?member=` | `/reflection/[unitId]/[periodKey]/[memberId]/` |
| a page number | `.../page/[n]/` |

Unknown segment values render the 404 page (`notFound()`), like unknown ids.

## Space variables and cron

`process.env.CRON_KEY` reads a Space variable in server code (`env("X")` is a config reference, not a value). `request.headers` is a plain object; `request.params.key` is the segment. `console.log` does not reach `npm run space:logs`.

```ts
// spacefast.config.ts
crons: [{ path: "/api/cron/tick/scheduled", schedule: "hourly" }],
// route check: allow when params.key === CRON_KEY, or authorization === "Bearer " + CRON_KEY,
// or authorization === "Bearer " + CRON_SECRET (when that variable exists),
// or the x-spacefast-cron header is present (FALLBACK, weaker, unobserved). Else 404.
```

Run once (P5-14, P7-05) with a small `tools/cron.mjs` that loads `.flight/env`, runs `sf crons run /api/cron/tick/scheduled --json --header "authorization: Bearer <key>"`, redacts the key from all output, and prints only the status. Scheduled runs authenticate only once an operator adds a `CRON_SECRET` variable (human).

## Writes from a page render

`db.system.<kind>.create/update` from `import { db } from "spacepress/server"` works during a render (spike 2). A request to a path without a trailing slash rendered twice, so every write during a render is idempotent: read first, write only when missing, and let a unique key be the last guard (a unique violation would fail the page). Links carry the trailing slash.
Use it for `reflectionReads` (read view, team page) and for "opening a notification marks it read": a GET page `/notifications/[id]/` marks it read and calls `redirect(href)`, which works from a page.

## Schema builders

```ts
import { f, table } from "spacepress";
const DENY = { read: false, create: false, update: false, delete: false };
export const cycles = table(
  {
    name: f.text().max(191), kind: f.select(["year", "quarter"]), parentCycleId: f.integer().optional(),
    startsOn: f.text().max(10), status: f.select(["planning", "active", "closed"]).default("planning"),
    note: f.text().optional(), isDemo: f.boolean().default(false), createdAt: f.integer().default(0),
  },
  { access: DENY },
).index(["kind", "startsOn"], { unique: true });
```

`.optional()` reads back as `T | null`; `.nullable()` is refused. Unique text needs `.max(191)`. A `select` write needs a value typed as the literal union. `db.system.<kind>`: `list({ where, orderBy, limit, offset, columns })`, `get(id | filter)` (null when absent), `count({ where })`, `create`, `update(id, patch)`, `delete(id)`, `paginate`. `where`: equality, `null`, `in`, `notIn`, `gt`, `gte`, `lt`, `ne`, `OR`, `NOT`; no `contains`. `orderBy` is one object with keys in priority order. No `upsert`, `updateMany`, `deleteMany`. Never read a deny-all table without `.system` (the page becomes a 404).

## Mutation options

```ts
export const saveThing = mutation({ access: "authenticated", rateLimit: config.rate.write }, async (ctx, input: { title: string }) => { /* ... */ });
```

`rateLimit` is a string like "30/min" (`config.rate.write`); numbers and objects are refused, as is any unknown option. Twelve quick posts passed at "30/min". The handler's second parameter type is the form's fields; every literal input `name` in a bound form must be a field of it. Mutations get `ctx.db` with writes; `import { db } from "spacepress/server"` also writes.

## Errors

Domain errors are classes in `sp/lib/errors.ts` (`class Forbidden extends Error { code: string = "forbidden"; constructor(m: string) { super(m); this.name = "Forbidden"; } }`); `instanceof` works across modules and inside a mutation's `catch`. `HttpError` is not a type, so the mapper throws:

```ts
export function toHttpError(e: unknown): never {
  if (e instanceof Forbidden) throw new HttpError(403, "forbidden", e.message);
  if (e instanceof NotFound) throw new HttpError(404, "not_found", e.message);
  if (e instanceof Invalid) throw new HttpError(422, "invalid_input", e.message);
  if (e instanceof Conflict) throw new HttpError(409, "conflict", e.message);
  throw new HttpError(500, "error", String(e));
}
```

No code after an unconditional `throw` ("this code can never run"). An `HttpError` pointer (`"/title"`) fills `useFormState(m).error.fields.title`. Pages: `try { ... } catch (e) { if (e instanceof Forbidden || e instanceof NotFound) { notFound(); } }`; `notFound()` and `redirect()` also work from helper files.

## Forms and lists

Without JavaScript, a bound form posts to `/wp-json/spacepress/v1/actions/<name>` and returns to the same page with `?_flash=`; `useFormState(m).result` and `.error` (`message`, `code`, `fields`) show the outcome. A post cannot redirect.
Variable-length lists: indexed names (`rating[11]`, `items[0][kr]`) are refused. Numbered fields declared in the input type work, and every declared field must be posted:

```tsx
<input type="hidden" name="kr1" value={String(id || 0)} />
<label><input type="radio" name="rating1" value="at_risk" defaultChecked={prev === "at_risk"} />At risk</label>
<label><input type="radio" name="rating1" value="none" defaultChecked={!prev} />Not rated</label>
<textarea id="reason1" name="reason1" defaultValue="" />
```

Unused slots post `kr<i>` "0" and `rating<i>` "none"; the handler skips them. `<textarea>` takes `defaultValue`, never children. Whether an empty textarea counts as posted is untested: confirm on the first publish that uses it, else take spike 5's fallback (one small form per key result).

## After a schema change

FALLBACK (spike 6 not run). Rules: changes to `sp/schema.ts` are additive only, new tables or new columns with `.optional()` or `.default(...)`; never remove or rename a published table or column. Data is disposable until Phase 7, and Phase 7 seeds after the last schema change.
After a publish that changed the schema: `npm run space:status`; if the version failed with "was retired in an earlier migration and still exists in the database", record `Publish: FAILED <message>` and block; never remove more from the schema.
Operator repair (human, once, needed now): in `sf db console`, `DROP TABLE wp_sp_spike_rows; DROP TABLE wp_sp__revisions;` (spike 2's leftovers). The flight's attempt was denied by the permission classifier.

## Emptying tables

`node tools/sf.mjs db tables --json` lists `wp_sp_<kind>` tables (the app's; never touch `wp_sp__*` or WordPress tables). Empty one with `node tools/sf.mjs db rows list <table> --limit 100 --json`, then `node tools/sf.mjs db rows delete <table> --data '[{"id":1},{"id":2}]' --yes`, 50 rows per call, until empty. `sf db migrate` is for Zero apps only.

## Film hosting

```
node tools/sf.mjs storage put video/out/sextant-walkthrough.mp4 --content-type video/mp4 --json
```

Private (never `--public`; the Space stays private). Record the object id; the team retrieves it with `sf storage download <id>`. No object size limit is documented; if refused, `Upload: NOT DONE (human)`.

## Compiler memory budget

Spike 8 (`compiler-memory.md`). `sf check` and the hosted build run the TypedPress compiler as wasm32. Above 4096 MB it fails with one bare diagnostic, `{"message":"unreachable"}`, and names no file. Memory is whole-program and superlinear. One shape in a function called from many places can cost more than a whole module.

Measure: `node tools/compiler-mem.mjs` prints `compiler-mem: peak <MB> MB of 4096, <s> s, ok` in about a minute. It exits 1 when the compile fails. It reads no secret.

Rules for every task that adds or changes code under `sp/` outside `sp/components/`:
- Run `node tools/compiler-mem.mjs` before the commit. Stay at **3300 MB or less**, and quote the number in the log. After P4-17 the tree peaks at 2852 MB with both wirings in.
- In `can` and any other function called from many places (policy helpers, `readable*`, `*Subject`, `loadPolicy`, `writeAudit`), never `return` a `&&`, `||` or `?:` that mixes a user-function call with a property read. Write separate statements:
  - Do: `const m = subject as MemberSubject; if (!isOrgAdmin(actor)) return false; return m.isDemo;` (2703 MB)
  - Don't: `return isOrgAdmin(actor) && (subject as MemberSubject).isDemo;` (3958 MB, +1250). And don't: `const m = ...; return isOrgAdmin(actor) && m.isDemo;` (out of memory).
- Don't split `can` into one helper per action. It was measured at 4096 MB (out of memory).
- Each new function that makes about 4 calls to user functions with bare identifiers adds about 3.4 MB. A phase of ordinary data code fits, but measure anyway.
- Calls to builtins and `db.system.*` with bare identifiers are cheap. So are user calls with computed arguments (`f(a + 1)`). Don't obfuscate call sites for memory.

Over budget or "unreachable": copy the tree to the scratchpad, stub function bodies (`throw new Error("stub")`), and run the tool on each copy. Stub whole `sp/data/` modules first, then callee bodies (start with `can`), then single branches. Run copies in parallel. Rewrite the expensive statement into plain `if` statements and keep the change only if the tool shows a drop. Behavior must not change: the core tests must still pass.
