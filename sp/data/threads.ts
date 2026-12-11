// Comment threads (docs/SPEC.md 6.2 "Threads", 6.6 "Comments"). A thread never changes documents.rev or the body.
// The booleans of ThreadView and CommentView are decided here for the actor (rule 7); the client only reads them.
import { db } from "spacepress/server";
import { config } from "../lib/config";
import { Invalid, NotFound } from "../lib/errors";
import { ancestors } from "../lib/folders";
import { authoredSubject, can, docSubject, roleRank } from "../lib/policy";
import type { Actor, Anchor, CommentView, DocFacts, GrantRole, ThreadView } from "../lib/types";
import { validateAnchor, validateComment } from "../lib/validate";
import { loadFor, type DocRow } from "./documents";
import { allFolders, nodesOf } from "./folders";
import { notify } from "./notifications";

type ThreadRecord = {
  id: number;
  documentId: number;
  blockId: string;
  startOffset: number;
  endOffset: number;
  quote: string;
  status: "open" | "resolved";
  authorId: number;
  createdAt: number;
};

type CommentRecord = {
  id: number;
  threadId: number;
  authorId: number;
  body: string;
  editedAt: number;
  removedAt: number | null;
  createdAt: number;
};

async function nameOf(memberId: number, cache: Map<number, string>): Promise<string> {
  const known = cache.get(memberId);
  if (known !== undefined) return known;
  const m = await db.system.members.get(memberId);
  let name = "Someone";
  if (m) name = m.displayName;
  cache.set(memberId, name);
  return name;
}

function checkComment(body: string): string {
  const codes = validateComment(body, config.limits.commentMax);
  if (codes.length > 0) throw new Invalid(codes);
  return body.trim();
}

// Members holding a named editor grant on the document, or on one of its folders: the `comment` recipients besides
// the owner (docs/SPEC.md 6.6). Ascending order and the actor's exclusion are the core's (recipients()).
async function namedEditors(row: DocRow): Promise<number[]> {
  const ids: number[] = [];
  const editor: GrantRole = "editor";
  const rank = roleRank(editor);
  const docGrants = await db.system.grants.list({ where: { targetKind: "doc", targetId: row.id } });
  for (const g of docGrants) {
    if (roleRank(g.role) >= rank) ids.push(g.memberId);
  }
  const folderId = row.folderId;
  if (folderId !== null) {
    const chain: number[] = [folderId];
    for (const a of ancestors(nodesOf(await allFolders()), folderId)) chain.push(a);
    const folderGrants = await db.system.grants.list({ where: { targetKind: "folder", targetId: { in: chain } } });
    for (const g of folderGrants) {
      if (roleRank(g.role) >= rank) ids.push(g.memberId);
    }
  }
  return ids;
}

// Starts a thread on a passage with its first comment (doc.comment), and tells the owner and the named editors.
export async function create(actor: Actor, documentId: number, anchor: Anchor, body: string, nowMs: number): Promise<{ threadId: number; commentId: number }> {
  const loaded = await loadFor(actor, documentId, "doc.comment", nowMs);
  const row = loaded.row;
  const codes: string[] = [];
  for (const c of validateAnchor(anchor, config.limits.quoteMax)) codes.push(c);
  for (const c of validateComment(body, config.limits.commentMax)) codes.push(c);
  if (codes.length > 0) throw new Invalid(codes);
  const nowSec = Math.floor(nowMs / 1000);
  const thread = await db.system.threads.create({
    documentId: row.id,
    blockId: anchor.blockId,
    startOffset: anchor.start,
    endOffset: anchor.end,
    quote: anchor.quote,
    status: "open",
    authorId: actor.memberId,
    revAtCreate: row.rev,
    createdAt: nowSec,
  });
  const comment = await db.system.comments.create({ threadId: thread.id, authorId: actor.memberId, body: body.trim(), createdAt: nowSec });
  await notify(
    actor,
    "comment",
    { documentId: row.id, folderId: null, threadId: thread.id },
    { actorId: actor.memberId, ownerId: row.ownerId, editorIds: await namedEditors(row), participantIds: [], threadAuthorId: actor.memberId, granteeId: 0, newOwnerId: 0 },
    nowMs,
  );
  return { threadId: thread.id, commentId: comment.id };
}

// Adds a reply (doc.comment) to a thread of this document, and tells the thread's earlier participants.
export async function reply(actor: Actor, documentId: number, threadId: number, body: string, nowMs: number): Promise<{ commentId: number }> {
  const loaded = await loadFor(actor, documentId, "doc.comment", nowMs);
  const row = loaded.row;
  const thread = await db.system.threads.get(threadId);
  if (!thread) throw new NotFound("thread");
  if (thread.documentId !== row.id) throw new NotFound("thread");
  const text = checkComment(body);
  const earlier = await db.system.comments.list({ where: { threadId: thread.id }, orderBy: { id: "asc" } });
  const participants: number[] = [thread.authorId];
  for (const c of earlier) participants.push(c.authorId);
  const comment = await db.system.comments.create({ threadId: thread.id, authorId: actor.memberId, body: text, createdAt: Math.floor(nowMs / 1000) });
  await notify(
    actor,
    "reply",
    { documentId: row.id, folderId: null, threadId: thread.id },
    { actorId: actor.memberId, ownerId: row.ownerId, editorIds: [], participantIds: participants, threadAuthorId: thread.authorId, granteeId: 0, newOwnerId: 0 },
    nowMs,
  );
  return { commentId: comment.id };
}

// Every thread of a document as the actor sees it, given facts already loaded and checked for doc.read. Threads in
// ascending id, comments in ascending id.
export async function viewsFor(actor: Actor, facts: DocFacts, documentId: number): Promise<ThreadView[]> {
  const threads: ThreadRecord[] = await db.system.threads.list({ where: { documentId: documentId }, orderBy: { id: "asc" } });
  const out: ThreadView[] = [];
  if (threads.length === 0) return out;
  const ids: number[] = [];
  for (const t of threads) ids.push(t.id);
  const comments: CommentRecord[] = await db.system.comments.list({ where: { threadId: { in: ids } }, orderBy: { id: "asc" } });
  const names = new Map<number, string>();
  const deleteAny = can(actor, "comment.delete_any", docSubject(facts));
  for (const t of threads) {
    const views: CommentView[] = [];
    for (const c of comments) {
      if (c.threadId !== t.id) continue;
      const deleted = c.removedAt !== null;
      let body = c.body;
      if (deleted) body = "";
      let canDelete = deleteAny;
      if (can(actor, "comment.edit_own", authoredSubject(facts, c.authorId))) canDelete = true;
      if (deleted) canDelete = false;
      views.push({
        id: c.id,
        authorName: await nameOf(c.authorId, names),
        body: body,
        createdAt: c.createdAt,
        edited: c.editedAt > 0,
        deleted: deleted,
        mine: c.authorId === actor.memberId,
        canDelete: canDelete,
      });
    }
    out.push({
      id: t.id,
      anchor: { blockId: t.blockId, start: t.startOffset, end: t.endOffset, quote: t.quote },
      open: t.status === "open",
      authorName: await nameOf(t.authorId, names),
      createdAt: t.createdAt,
      canResolve: can(actor, "thread.resolve", authoredSubject(facts, t.authorId)),
      comments: views,
    });
  }
  return out;
}

// The threads of a document (doc.read). A reader without access gets NotFound.
export async function list(actor: Actor, documentId: number, nowMs: number): Promise<ThreadView[]> {
  const loaded = await loadFor(actor, documentId, "doc.read", nowMs);
  return await viewsFor(actor, loaded.facts, loaded.row.id);
}
