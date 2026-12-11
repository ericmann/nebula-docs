// The document body aggregate (docs/SPEC.md 6.2 "Reading", "Saving"). Bodies are stored in bodyChunks rows of
// config.body.chunkChars characters under the document's bodyKey (docs/spikes/README.md, spike 2). The chunk helpers
// are exported for the rest of sp/data/ only; nothing outside sp/data/ may import this file's helpers.
import { db } from "spacepress/server";
import { config } from "../lib/config";
import { Conflict, Forbidden, Invalid, NotFound } from "../lib/errors";
import { joinBody, splitBody, type Chunk } from "../lib/chunks";
import { bodyKeyFor } from "../lib/library";
import { lockState } from "../lib/locks";
import { can, capsFor, docSubject } from "../lib/policy";
import type { Actor, AnchorUpdate, DocSetup, Head, LockView } from "../lib/types";
import { validateBody, validateRev, validateTitle } from "../lib/validate";
import { pruneAuto, snapshotReason, type SnapRow } from "../lib/versions";
import * as audit from "./audit";
import { factsFor, loadFor, memberName, type DocRow } from "./documents";
import { applyAnchors, viewsFor } from "./threads";

// The body stored under bodyKey, joined in seq order. A missing seq throws Invalid (chunk_gap).
export async function readChunks(bodyKey: string): Promise<string> {
  const rows = await db.system.bodyChunks.list({ where: { bodyKey: bodyKey }, orderBy: { seq: "asc" } });
  const chunks: Chunk[] = [];
  for (const r of rows) chunks.push({ seq: r.seq, body: r.body });
  return joinBody(chunks);
}

// Deletes every chunk under bodyKey, one row at a time (rule 10).
export async function deleteChunks(bodyKey: string): Promise<void> {
  if (bodyKey === "") return;
  const rows = await db.system.bodyChunks.list({ where: { bodyKey: bodyKey } });
  for (const r of rows) await db.system.bodyChunks.delete(r.id);
}

// Replaces whatever is under bodyKey with body: one row per splitBody slice, written in seq order.
export async function writeChunks(bodyKey: string, body: string): Promise<void> {
  await deleteChunks(bodyKey);
  const parts = splitBody(body, config.body.chunkChars);
  let seq = 0;
  for (const part of parts) {
    await db.system.bodyChunks.create({ bodyKey: bodyKey, seq: seq, body: part });
    seq += 1;
  }
}

// Keeps the newest config.snapshot.keepAuto automatic snapshots of a document and deletes older ones with their
// chunks, one write at a time (docs/SPEC.md 6.2 "History"). Named, pre_restore and import snapshots are never
// deleted (pruneAuto returns only auto ones). Chunks still used by another snapshot, or by the head (headKey),
// stay.
export async function pruneAutoSnapshots(documentId: number, headKey: string): Promise<void> {
  const rows = await db.system.snapshots.list({ where: { documentId: documentId } });
  const snaps: SnapRow[] = [];
  for (const r of rows) snaps.push({ id: r.id, kind: r.kind, createdAt: r.createdAt });
  const doomed = pruneAuto(snaps, config.snapshot.keepAuto);
  for (const id of doomed) {
    let key = "";
    for (const r of rows) {
      if (r.id === id) key = r.bodyKey;
    }
    await db.system.snapshots.delete(id);
    let shared = key === headKey;
    for (const r of rows) {
      if (r.id !== id && r.bodyKey === key && doomed.indexOf(r.id) < 0) shared = true;
    }
    if (!shared && key !== "") await deleteChunks(key);
  }
}

export function setupOf(row: DocRow): DocSetup {
  return {
    page: {
      paper: row.paper,
      orientation: row.orientation,
      marginTopMil: row.marginTopMil,
      marginBottomMil: row.marginBottomMil,
      marginLeftMil: row.marginLeftMil,
      marginRightMil: row.marginRightMil,
    },
    headerText: row.headerText,
    footerKind: row.footerKind,
    firstPageDifferent: row.firstPageDifferent,
  };
}

// The lock as the actor sees it. An expired lock reads as expired with no holder name, whether or not the
// maintenance tick has cleared it yet.
export async function lockViewOf(actor: Actor, row: DocRow, nowMs: number): Promise<LockView> {
  const state = lockState(nowMs, row.lockMemberId, row.lockAt, actor.memberId, config.lock.ttlMs);
  let holderName = "";
  if (row.lockMemberId !== null) {
    if (state === "mine" || state === "held") holderName = await memberName(row.lockMemberId);
  }
  return { state: state, holderName: holderName };
}

// Shape checks for the refreshed anchor offsets the client sends with a save; threads.applyAnchors applies them.
function anchorCodes(anchors: AnchorUpdate[]): string[] {
  const codes: string[] = [];
  for (const a of anchors) {
    let ok = true;
    if (!Number.isInteger(a.threadId)) ok = false;
    if (!Number.isInteger(a.start)) ok = false;
    if (!Number.isInteger(a.end)) ok = false;
    if (a.threadId <= 0) ok = false;
    if (a.start < 0) ok = false;
    if (a.end < a.start) ok = false;
    if (!ok) {
      codes.push("bad_anchor");
      return codes;
    }
  }
  return codes;
}

function wordCountCodes(wordCount: number): string[] {
  const codes: string[] = [];
  let ok = true;
  if (!Number.isInteger(wordCount)) ok = false;
  if (wordCount < 0) ok = false;
  if (!ok) codes.push("bad_word_count");
  return codes;
}

// Saves a body with optimistic concurrency, in the order of docs/SPEC.md 6.2 "Saving". New chunks are written under
// a fresh key, then the snapshot row (or the old chunks go), and the documents row flips last, so a torn write
// leaves the old body intact (docs/spikes/README.md "Atomicity": the mutation is atomic anyway).
export async function save(
  actor: Actor,
  id: number,
  body: string,
  baseRev: number,
  wordCount: number,
  anchors: AnchorUpdate[],
  nowMs: number,
): Promise<{ rev: number }> {
  // (1) doc.edit; a reader who cannot read gets NotFound.
  const loaded = await loadFor(actor, id, "doc.edit", nowMs);
  const row = loaded.row;
  // (2) validation.
  const codes: string[] = [];
  for (const c of validateBody(body, config.body.maxBytes, config.body.schemaVersion)) codes.push(c);
  for (const c of validateRev(baseRev)) codes.push(c);
  for (const c of wordCountCodes(wordCount)) codes.push(c);
  for (const c of anchorCodes(anchors)) codes.push(c);
  if (codes.length > 0) throw new Invalid(codes);
  // (3) the lock must be the actor's and live.
  const state = lockState(nowMs, row.lockMemberId, row.lockAt, actor.memberId, config.lock.ttlMs);
  if (state !== "mine") throw new Conflict("no_lock", null);
  // (4) optimistic concurrency.
  if (baseRev !== row.rev) {
    const editorName = await memberName(row.lastEditedBy);
    await audit.record(actor.memberId, "doc.conflict", "doc", row.id, "base " + String(baseRev) + " head " + String(row.rev), nowMs);
    throw new Conflict("stale", { headRev: row.rev, editorName: editorName });
  }
  const nowSec = Math.floor(nowMs / 1000);
  const newRev = row.rev + 1;
  const newKey = bodyKeyFor(row.id, newRev);
  // (5) the new body under its own key.
  await writeChunks(newKey, body);
  // (6) keep the old body as an automatic snapshot, or drop it.
  const reason = snapshotReason(nowMs, row.lastSnapshotAt, row.lastEditedBy, actor.memberId, config.snapshot.minIntervalMs);
  let snapped = false;
  // "none" is also an access literal (rule 7's check), so the two snapshot reasons are named instead.
  if (reason === "interval" || reason === "author_change") {
    await db.system.snapshots.create({
      documentId: row.id,
      rev: row.rev,
      bodyKey: row.bodyKey,
      kind: "auto",
      authorId: row.lastEditedBy,
      sizeBytes: row.sizeBytes,
      wordCount: row.wordCount,
      createdAt: nowSec,
    });
    snapped = true;
    await pruneAutoSnapshots(row.id, newKey);
  } else if (row.bodyKey !== newKey) {
    // A body another snapshot still points at (a named version of the head) is kept.
    const shared = await db.system.snapshots.get({ documentId: row.id, bodyKey: row.bodyKey });
    if (!shared) await deleteChunks(row.bodyKey);
  }
  // (7) flip the documents row last.
  let lastSnapshotAt = row.lastSnapshotAt;
  if (snapped) lastSnapshotAt = nowSec;
  await db.system.documents.update(row.id, {
    bodyKey: newKey,
    rev: newRev,
    sizeBytes: body.length,
    wordCount: wordCount,
    lastEditedBy: actor.memberId,
    updatedAt: nowSec,
    lastSnapshotAt: lastSnapshotAt,
    lockAt: nowSec,
  });
  // (8) the audit row.
  await audit.record(actor.memberId, "doc.save", "doc", row.id, "rev " + String(newRev), nowMs);
  // (9) refreshed anchors, for this document's open threads only.
  await applyAnchors(row.id, anchors);
  return { rev: newRev };
}

// The version label of an import (docs/SPEC.md 6.6 "Import"), within the label column's length.
function importLabel(fileName: string): string {
  const label = "Imported from " + fileName.trim();
  if (label.length > config.limits.titleMax) return label.slice(0, config.limits.titleMax);
  return label;
}

// Fills a freshly created document with an imported body (docs/SPEC.md 6.6 "Import"): doc.edit, the owner only, and
// only while the document is still at rev 1 (Conflict not_new otherwise). The body goes under the rev 2 key; a second
// copy under that key plus "i" backs the import snapshot, so a later save that drops the head's chunks cannot take the
// import version with it. The empty first body goes, the documents row flips last, and one audit row is written.
export async function importBody(
  actor: Actor,
  id: number,
  body: string,
  wordCount: number,
  fileName: string,
  nowMs: number,
): Promise<{ rev: number }> {
  const loaded = await loadFor(actor, id, "doc.edit", nowMs);
  const row = loaded.row;
  if (row.ownerId !== actor.memberId) throw new Forbidden("doc.import");
  const codes: string[] = [];
  for (const c of validateBody(body, config.body.maxBytes, config.body.schemaVersion)) codes.push(c);
  for (const c of wordCountCodes(wordCount)) codes.push(c);
  for (const c of validateTitle(fileName, config.limits.titleMax)) codes.push(c);
  if (codes.length > 0) throw new Invalid(codes);
  if (row.rev !== 1) throw new Conflict("not_new", null);
  const nowSec = Math.floor(nowMs / 1000);
  const newRev = row.rev + 1;
  const newKey = bodyKeyFor(row.id, newRev);
  const importKey = newKey + "i";
  await writeChunks(newKey, body);
  await writeChunks(importKey, body);
  await db.system.snapshots.create({
    documentId: row.id,
    rev: newRev,
    bodyKey: importKey,
    kind: "import",
    label: importLabel(fileName),
    authorId: actor.memberId,
    sizeBytes: body.length,
    wordCount: wordCount,
    createdAt: nowSec,
  });
  if (row.bodyKey !== newKey) await deleteChunks(row.bodyKey);
  await db.system.documents.update(row.id, {
    bodyKey: newKey,
    rev: newRev,
    sizeBytes: body.length,
    wordCount: wordCount,
    lastEditedBy: actor.memberId,
    updatedAt: nowSec,
    lastSnapshotAt: nowSec,
  });
  await audit.record(actor.memberId, "doc.import", "doc", row.id, "rev " + String(newRev), nowMs);
  return { rev: newRev };
}

// Body, rev, title, capabilities, page setup, lock and threads in one call. A reader without access gets NotFound.
export async function readHead(actor: Actor, id: number, nowMs: number): Promise<Head> {
  const loaded = await factsFor(actor, id, nowMs);
  if (!can(actor, "doc.read", docSubject(loaded.facts))) throw new NotFound("document");
  const row = loaded.row;
  const body = await readChunks(row.bodyKey);
  const threads = await viewsFor(actor, loaded.facts, row.id);
  return {
    body: body,
    rev: row.rev,
    title: row.title,
    caps: capsFor(actor, loaded.facts),
    setup: setupOf(row),
    lock: await lockViewOf(actor, row, nowMs),
    threads: threads,
  };
}
