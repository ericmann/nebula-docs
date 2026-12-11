// Thread operations for the editor (CLAUDE.md "Editor transport"; docs/spikes/README.md "Transport recipe": the
// abilities endpoint, so there are no /api/doc/ routes). The client calls these only from client/platform/server.ts.
// Each returns the document's fresh ThreadView[]: the operation's own sp/data/ call, then threads.list for the reply.
import { mutation, query } from "spacepress";
import { config } from "../lib/config";
import { requireActor } from "../platform/actor";
import { nowMs } from "../platform/clock";
import * as threads from "../data/threads";
import { idFrom, toHttpError } from "./guard";

// thread.list
export const threadList = query({ access: "authenticated" }, async (ctx, input: { documentId: string }) => {
  try {
    const actor = await requireActor(ctx);
    return await threads.list(actor, idFrom(input.documentId), nowMs());
  } catch (e) {
    return toHttpError(e);
  }
});

// thread.create
export const threadCreate = mutation({ access: "authenticated", rateLimit: config.rate.write }, async (ctx, input: { documentId: number; blockId: string; start: number; end: number; quote: string; body: string }) => {
  try {
    const actor = await requireActor(ctx);
    const documentId = idFrom(input.documentId);
    const anchor = { blockId: String(input.blockId), start: Number(input.start), end: Number(input.end), quote: String(input.quote) };
    await threads.create(actor, documentId, anchor, String(input.body), nowMs());
    return await threads.list(actor, documentId, nowMs());
  } catch (e) {
    return toHttpError(e);
  }
});

// thread.reply
export const threadReply = mutation({ access: "authenticated", rateLimit: config.rate.write }, async (ctx, input: { documentId: number; threadId: number; body: string }) => {
  try {
    const actor = await requireActor(ctx);
    const documentId = idFrom(input.documentId);
    await threads.reply(actor, documentId, idFrom(input.threadId), String(input.body), nowMs());
    return await threads.list(actor, documentId, nowMs());
  } catch (e) {
    return toHttpError(e);
  }
});

// comment.edit
export const commentEdit = mutation({ access: "authenticated", rateLimit: config.rate.write }, async (ctx, input: { documentId: number; commentId: number; body: string }) => {
  try {
    const actor = await requireActor(ctx);
    const documentId = idFrom(input.documentId);
    await threads.editComment(actor, documentId, idFrom(input.commentId), String(input.body), nowMs());
    return await threads.list(actor, documentId, nowMs());
  } catch (e) {
    return toHttpError(e);
  }
});

// comment.delete
export const commentDelete = mutation({ access: "authenticated", rateLimit: config.rate.write }, async (ctx, input: { documentId: number; commentId: number }) => {
  try {
    const actor = await requireActor(ctx);
    const documentId = idFrom(input.documentId);
    await threads.deleteComment(actor, documentId, idFrom(input.commentId), nowMs());
    return await threads.list(actor, documentId, nowMs());
  } catch (e) {
    return toHttpError(e);
  }
});

// thread.resolve
export const threadResolve = mutation({ access: "authenticated", rateLimit: config.rate.write }, async (ctx, input: { documentId: number; threadId: number }) => {
  try {
    const actor = await requireActor(ctx);
    const documentId = idFrom(input.documentId);
    await threads.resolve(actor, documentId, idFrom(input.threadId), nowMs());
    return await threads.list(actor, documentId, nowMs());
  } catch (e) {
    return toHttpError(e);
  }
});

// thread.reopen
export const threadReopen = mutation({ access: "authenticated", rateLimit: config.rate.write }, async (ctx, input: { documentId: number; threadId: number }) => {
  try {
    const actor = await requireActor(ctx);
    const documentId = idFrom(input.documentId);
    await threads.reopen(actor, documentId, idFrom(input.threadId), nowMs());
    return await threads.list(actor, documentId, nowMs());
  } catch (e) {
    return toHttpError(e);
  }
});
