// Document library actions (docs/SPEC.md 6.2 "Library").
import { mutation } from "spacepress";
import { config } from "../lib/config";
import { requireActor } from "../platform/actor";
import { nowMs } from "../platform/clock";
import * as documents from "../data/documents";
import * as grants from "../data/grants";
import * as stars from "../data/stars";
import { idFrom, toHttpError } from "./guard";

// An optional folder: an empty field or "0" is the top level.
function folderFrom(value: number | string): number | null {
  const text = String(value).trim();
  if (text === "") return null;
  if (text === "0") return null;
  return idFrom(text);
}

export const renameDocument = mutation({ access: "authenticated", rateLimit: config.rate.write }, async (ctx, input: { documentId: string; title: string }) => {
  try {
    const actor = await requireActor(ctx);
    return await documents.rename(actor, idFrom(input.documentId), String(input.title), nowMs());
  } catch (e) {
    return toHttpError(e);
  }
});

export const moveDocument = mutation({ access: "authenticated", rateLimit: config.rate.write }, async (ctx, input: { documentId: string; folderId: string }) => {
  try {
    const actor = await requireActor(ctx);
    return await documents.move(actor, idFrom(input.documentId), folderFrom(input.folderId), nowMs());
  } catch (e) {
    return toHttpError(e);
  }
});

export const trashDocument = mutation({ access: "authenticated", rateLimit: config.rate.write }, async (ctx, input: { documentId: string }) => {
  try {
    const actor = await requireActor(ctx);
    return await documents.trash(actor, idFrom(input.documentId), nowMs());
  } catch (e) {
    return toHttpError(e);
  }
});

export const restoreDocument = mutation({ access: "authenticated", rateLimit: config.rate.write }, async (ctx, input: { documentId: string }) => {
  try {
    const actor = await requireActor(ctx);
    return await documents.restoreFromTrash(actor, idFrom(input.documentId), nowMs());
  } catch (e) {
    return toHttpError(e);
  }
});

export const deleteDocumentForever = mutation({ access: "authenticated", rateLimit: config.rate.write }, async (ctx, input: { documentId: string }) => {
  try {
    const actor = await requireActor(ctx);
    return await documents.deleteForever(actor, idFrom(input.documentId), nowMs());
  } catch (e) {
    return toHttpError(e);
  }
});

export const starDocument = mutation({ access: "authenticated", rateLimit: config.rate.write }, async (ctx, input: { documentId: string }) => {
  try {
    const actor = await requireActor(ctx);
    return await stars.star(actor, idFrom(input.documentId), nowMs());
  } catch (e) {
    return toHttpError(e);
  }
});

export const unstarDocument = mutation({ access: "authenticated", rateLimit: config.rate.write }, async (ctx, input: { documentId: string }) => {
  try {
    const actor = await requireActor(ctx);
    return await stars.unstar(actor, idFrom(input.documentId), nowMs());
  } catch (e) {
    return toHttpError(e);
  }
});

// Document recovery on /admin/ (docs/SPEC.md 6.2 "Admin"): the same data calls, with the admin as the actor. The data
// layer allows an organization admin without any role on the document, and records the audit row.
export const adminRestoreDocument = mutation({ access: "authenticated", rateLimit: config.rate.write }, async (ctx, input: { documentId: string }) => {
  try {
    const actor = await requireActor(ctx);
    return await documents.restoreFromTrash(actor, idFrom(input.documentId), nowMs());
  } catch (e) {
    return toHttpError(e);
  }
});

export const adminTransferDocument = mutation({ access: "authenticated", rateLimit: config.rate.write }, async (ctx, input: { documentId: string; memberId: string }) => {
  try {
    const actor = await requireActor(ctx);
    return await grants.transferOwnership(actor, idFrom(input.documentId), idFrom(input.memberId), nowMs());
  } catch (e) {
    return toHttpError(e);
  }
});
