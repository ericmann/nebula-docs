// The versions of a document (docs/SPEC.md 6.2 "History"): the list (the head first, then snapshots newest first)
// and the body of one version. Both need doc.history; a reader without it gets NotFound (rule 6, SPEC 6.2).
// Pruning happens in bodies.save, right after a snapshot is taken (bodies.pruneAutoSnapshots).
import { db } from "spacepress/server";
import { config } from "../lib/config";
import { NotFound } from "../lib/errors";
import type { Actor, DocSetup, VersionRow } from "../lib/types";
import { readChunks, setupOf } from "./bodies";
import { loadFor, memberName } from "./documents";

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
