// The versions of a document (docs/SPEC.md 6.2 "History"): the list (the head first, then snapshots newest first)
// and the body of one version. Both need doc.history; a reader without it gets NotFound (rule 6, SPEC 6.2).
// Pruning happens in bodies.save, right after a snapshot is taken (bodies.pruneAutoSnapshots).
import { db } from "spacepress/server";
import { config } from "../lib/config";
import { Conflict, Forbidden, Invalid, NotFound } from "../lib/errors";
import { bodyKeyFor } from "../lib/library";
import { lockState, mayAcquire } from "../lib/locks";
import { can, docSubject } from "../lib/policy";
import type { Actor, DocSetup, VersionRow } from "../lib/types";
import { validateTitle } from "../lib/validate";
import * as audit from "./audit";
import { deleteChunks, readChunks, setupOf, writeChunks } from "./bodies";
import { create, factsFor, loadFor, memberName, type Loaded } from "./documents";

// Total order: newest first by createdAt, then the higher rev, then the higher id.
function newestFirst(a: { createdAt: number; rev: number; id: number }, b: { createdAt: number; rev: number; id: number }): number {
  if (a.createdAt !== b.createdAt) return b.createdAt - a.createdAt;
  if (a.rev !== b.rev) return b.rev - a.rev;
  return b.id - a.id;
}

// One page (1-based) of config.limits.pageSize rows: the head (current: true) first, then the snapshots.
export async function list(actor: Actor, id: number, page: number, nowMs: number): Promise<VersionRow[]> {
  const loaded = await loadFor(actor, id, "doc.history", nowMs);
  const row = loaded.row;
  const names = new Map<number, string>();
  const nameOf = async (memberId: number): Promise<string> => {
    const known = names.get(memberId);
    if (known !== undefined) return known;
    const name = memberId > 0 ? await memberName(memberId) : "";
    names.set(memberId, name);
    return name;
  };
  const all: VersionRow[] = [];
  all.push({
    rev: row.rev,
    kind: "current",
    label: "",
    authorName: await nameOf(row.lastEditedBy),
    wordCount: row.wordCount,
    createdAt: row.updatedAt,
    current: true,
  });
  const snaps = await db.system.snapshots.list({ where: { documentId: row.id } });
  const sorted = snaps.slice().sort(newestFirst);
  for (const s of sorted) {
    all.push({
      rev: s.rev,
      kind: s.kind,
      label: s.label ?? "",
      authorName: await nameOf(s.authorId),
      wordCount: s.wordCount,
      createdAt: s.createdAt,
      current: false,
    });
  }
  const size = config.limits.pageSize;
  const at = Number.isInteger(page) && page > 1 ? page : 1;
  return all.slice((at - 1) * size, at * size);
}

// The body, title and setup of one version: the head's when rev is the head's, else that snapshot's.
export async function read(actor: Actor, id: number, rev: number, nowMs: number): Promise<{ body: string; rev: number; title: string; setup: DocSetup }> {
  const loaded = await loadFor(actor, id, "doc.history", nowMs);
  const row = loaded.row;
  if (rev === row.rev) return { body: await readChunks(row.bodyKey), rev: row.rev, title: row.title, setup: setupOf(row) };
  const snap = await db.system.snapshots.get({ documentId: row.id, rev: rev });
  if (!snap) throw new NotFound("version");
  return { body: await readChunks(snap.bodyKey), rev: snap.rev, title: row.title, setup: setupOf(row) };
}

// The label of the snapshot a restore takes of the head first.
const BEFORE_RESTORE = "Before restore";

// loadFor for doc.restore_version, which documents.loadFor does not list: a non-reader gets NotFound.
async function loadForRestore(actor: Actor, id: number, nowMs: number): Promise<Loaded> {
  const loaded = await factsFor(actor, id, nowMs);
  const subject = docSubject(loaded.facts);
  if (!can(actor, "doc.read", subject)) throw new NotFound("document");
  if (!can(actor, "doc.restore_version", subject)) throw new Forbidden("doc.restore_version");
  return loaded;
}

// The body and word count of a version of a loaded document (the head's own, or a snapshot's).
async function versionBody(loaded: Loaded, rev: number): Promise<{ body: string; wordCount: number }> {
  const row = loaded.row;
  if (rev === row.rev) return { body: await readChunks(row.bodyKey), wordCount: row.wordCount };
  const snap = await db.system.snapshots.get({ documentId: row.id, rev: rev });
  if (!snap) throw new NotFound("version");
  return { body: await readChunks(snap.bodyKey), wordCount: snap.wordCount };
}

// Names a version: its snapshot becomes `named` with the label. Naming the head adds a named snapshot that points
// at the head's body (so later saves keep those chunks).
export async function name(actor: Actor, id: number, rev: number, label: string, nowMs: number): Promise<{ ok: boolean }> {
  const loaded = await loadFor(actor, id, "doc.history", nowMs);
  const row = loaded.row;
  const clean = label.trim();
  const codes = validateTitle(clean, config.limits.titleMax);
  if (codes.length > 0) throw new Invalid(codes);
  const snap = await db.system.snapshots.get({ documentId: row.id, rev: rev });
  if (snap) {
    await db.system.snapshots.update(snap.id, { kind: "named", label: clean });
    return { ok: true };
  }
  if (rev !== row.rev) throw new NotFound("version");
  await db.system.snapshots.create({
    documentId: row.id,
    rev: row.rev,
    bodyKey: row.bodyKey,
    kind: "named",
    label: clean,
    authorId: row.lastEditedBy,
    sizeBytes: row.sizeBytes,
    wordCount: row.wordCount,
    createdAt: Math.floor(nowMs / 1000),
  });
  return { ok: true };
}

// Restores a version as a new head revision. The current head is kept first as a pre_restore snapshot ("Before
// restore"), the chosen body is written under the next rev's key, and the documents row is updated last.
export async function restore(actor: Actor, id: number, rev: number, nowMs: number): Promise<{ rev: number }> {
  const loaded = await loadForRestore(actor, id, nowMs);
  const row = loaded.row;
  const state = lockState(nowMs, row.lockMemberId, row.lockAt, actor.memberId, config.lock.ttlMs);
  if (!mayAcquire(state, false)) throw new Conflict("locked", null);
  const chosen = await versionBody(loaded, rev);
  const nowSec = Math.floor(nowMs / 1000);
  await db.system.snapshots.create({
    documentId: row.id,
    rev: row.rev,
    bodyKey: row.bodyKey,
    kind: "pre_restore",
    label: BEFORE_RESTORE,
    authorId: row.lastEditedBy,
    sizeBytes: row.sizeBytes,
    wordCount: row.wordCount,
    createdAt: nowSec,
  });
  const newRev = row.rev + 1;
  const newKey = bodyKeyFor(row.id, newRev);
  await writeChunks(newKey, chosen.body);
  await db.system.documents.update(row.id, {
    bodyKey: newKey,
    rev: newRev,
    sizeBytes: chosen.body.length,
    wordCount: chosen.wordCount,
    lastEditedBy: actor.memberId,
    updatedAt: nowSec,
    lastSnapshotAt: nowSec,
  });
  await audit.record(actor.memberId, "doc.restore", "doc", row.id, "rev " + String(rev) + " as rev " + String(newRev), nowMs);
  return { rev: newRev };
}

// A new private document of the actor's, in no folder, titled "<title> (copy)", holding the version's body under
// its own key and the source's page setup. Needs doc.history on the source; documents.create checks doc.create.
export async function copyToNew(actor: Actor, id: number, rev: number, nowMs: number): Promise<{ id: number }> {
  const loaded = await loadFor(actor, id, "doc.history", nowMs);
  const row = loaded.row;
  const chosen = await versionBody(loaded, rev);
  const made = await create(actor, row.title + " (copy)", null, nowMs);
  const fresh = await db.system.documents.get(made.id);
  if (!fresh) throw new NotFound("document");
  const newKey = bodyKeyFor(made.id, fresh.rev + 1);
  await writeChunks(newKey, chosen.body);
  await deleteChunks(fresh.bodyKey);
  const setup = setupOf(row);
  await db.system.documents.update(made.id, {
    bodyKey: newKey,
    rev: fresh.rev + 1,
    sizeBytes: chosen.body.length,
    wordCount: chosen.wordCount,
    generalAccess: "none",
    paper: setup.page.paper,
    orientation: setup.page.orientation,
    marginTopMil: setup.page.marginTopMil,
    marginBottomMil: setup.page.marginBottomMil,
    marginLeftMil: setup.page.marginLeftMil,
    marginRightMil: setup.page.marginRightMil,
    headerText: setup.headerText,
    footerKind: setup.footerKind,
    firstPageDifferent: setup.firstPageDifferent,
  });
  return { id: made.id };
}
