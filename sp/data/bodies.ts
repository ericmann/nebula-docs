// The document body aggregate (docs/SPEC.md 6.2 "Reading", "Saving"). Bodies are stored in bodyChunks rows of
// config.body.chunkChars characters under the document's bodyKey (docs/spikes/README.md, spike 2). The chunk helpers
// are exported for the rest of sp/data/ only; nothing outside sp/data/ may import this file's helpers.
import { db } from "spacepress/server";
import { config } from "../lib/config";
import { NotFound } from "../lib/errors";
import { joinBody, splitBody, type Chunk } from "../lib/chunks";
import { lockState } from "../lib/locks";
import { can, capsFor, docSubject } from "../lib/policy";
import type { Actor, DocSetup, Head, LockView, ThreadView } from "../lib/types";
import { factsFor, memberName, type DocRow } from "./documents";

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

// Body, rev, title, capabilities, page setup, lock and threads in one call. A reader without access gets NotFound.
export async function readHead(actor: Actor, id: number, nowMs: number): Promise<Head> {
  const loaded = await factsFor(actor, id, nowMs);
  if (!can(actor, "doc.read", docSubject(loaded.facts))) throw new NotFound("document");
  const row = loaded.row;
  const body = await readChunks(row.bodyKey);
  const threads: ThreadView[] = [];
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
