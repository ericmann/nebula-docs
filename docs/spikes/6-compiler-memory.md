# Spike S6: compiler memory

## Question

With `can` written as specified (one function of plain `if` statements over the 25 actions of SPEC 6.1, taking the flat `Subject` of PLAN.md's Decisions), a `factsFor` stub, and one stub data module for each of the 14 aggregates (three functions each, all calling `can`), what does `node tools/compiler-mem.mjs` report? What does a module holding a 200,000-character string literal add? Which shape of `can` and `factsFor` should every later task follow?

## What was tried

Under `sp/app/spike/s6/` (throwaway, removed): `policy.ts` holding `effectiveRole`, `can`, `docSubject` and `capsFor`, written as below; `facts.ts` holding a `factsFor` stub that reads two `db.system` tables and builds `DocFacts`; and `data_<aggregate>.ts` for `org`, `accounts`, `members`, `folders`, `documents`, `bodies`, `snapshots`, `grants`, `threads`, `images`, `stars`, `notifications`, `audit` and `demo`. Each data module exports `<x>Read`, `<x>Edit` and `<x>Share`, and each of those calls `factsFor`, then `can(actor, ..., docSubject(facts))`, then one `db.system` call: 42 functions and 42 call sites of `can`. One spike page (`sp/app/spike/page.tsx`) imports and calls all 42, so `sf check` compiles them.

Measured with `node tools/compiler-mem.mjs` (Spacefast CLI 0.15.1). To confirm the tool really measures the compile, a copy of the script listed every wasm instance it created: there was exactly one, TypedPress, and its memory is what gets reported.

1. The tree as above.
2. The same, with Sextant's known-expensive line put back into `can`: `if (action === "demo.act_as") return isAdmin(actor) && (subject as Subject).targetIsDemo;`.
3. The good tree plus `bigtext.ts`, which exports one 200,000-character ASCII string constant, read by the page.
4. The same with a 2,000,000-character constant.
5. One publish (v12) of tree 3, to confirm the hosted build accepts it. The page rendered live (200) and printed the literal's length, 200000. v13 removed the spike.

## Result

| Tree | Peak MB | `sf check` | Hosted build |
|---|---|---|---|
| Starter tree after the spike was removed | 5 | ok | v13 ok |
| `can` + `factsFor` + 14 stub modules (42 functions) | **6** | ok | |
| the same with Sextant's expensive `demo.act_as` return | 7 | ok | |
| plus a 200,000-character literal module | **9** | ok | v12 ok, page renders |
| plus a 2,000,000-character literal module (instead) | 30 | ok | |

In Spacefast CLI 0.15.1 the TypedPress compiler costs a few MB for this shape, far from Sextant's 2,700 to 4,096 MB under CLI 0.15.0. Sextant's expensive line costs 1 MB here, not 1,250. Either the compiler improved, or the cost appears only at Sextant's code size. The memory is still whole-program and superlinear by Sextant's account, so the budget keeps being measured on every server change (`extraVerify` for `sp/` from P1-01), and the digest's statement rules stay in force.

## Decision

### Policy shape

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

### Large literals

Affordable. A 200,000-character string literal module costs about 3 MB of compiler memory (6 to 9 MB), passes `sf check`, and passes the hosted build (v12), where the page rendered it. A 2,000,000-character literal costs 30 MB. `sp/data/demoContent.ts` can hold every demo body as plain string literals, so no size cap below 2 MB is needed. Keep each body one literal (`export const PLAN_BODY = "..."`) rather than a large concatenation.

## Fallback taken

None. Nothing came near 3300 MB, so no restructuring was needed.
