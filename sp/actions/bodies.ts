// Editor operations on a document (CLAUDE.md "Editor transport"; docs/spikes/README.md "Transport recipe": the
// abilities endpoint). The client calls these only from client/platform/server.ts. Each handler: requireActor, the
// time from the one clock, one sp/data/ call, errors through guard. Nothing about the caller comes from the browser.
import { mutation, query } from "spacepress";
import { config } from "../lib/config";
import type { AnchorUpdate, DocSetup, FooterKind } from "../lib/types";
import { requireActor } from "../platform/actor";
import { nowMs } from "../platform/clock";
import * as bodies from "../data/bodies";
import * as documents from "../data/documents";
import { idFrom, toHttpError } from "./guard";

type AnchorIn = { threadId: number | string; start: number | string; end: number | string };

// Anchors arrive as JSON; each field is read with Number() and the data layer validates the result.
function anchorsFrom(value: AnchorIn[] | null | undefined): AnchorUpdate[] {
  const out: AnchorUpdate[] = [];
  const list: AnchorIn[] = value ?? [];
  if (!Array.isArray(list)) return out;
  for (const a of list) {
    out.push({ threadId: Number(a.threadId), start: Number(a.start), end: Number(a.end) });
  }
  return out;
}

// An optional folder: empty, null or 0 is the top level.
function folderFrom(value: number | string | null | undefined): number | null {
  if (value === null || value === undefined) return null;
  const text = String(value).trim();
  if (text === "") return null;
  if (text === "0") return null;
  return idFrom(text);
}

// doc.head
export const docHead = query({ access: "authenticated" }, async (ctx, input: { id: string }) => {
  try {
    const actor = await requireActor(ctx);
    return await bodies.readHead(actor, idFrom(input.id), nowMs());
  } catch (e) {
    return toHttpError(e);
  }
});

// doc.save
export const docSave = mutation({ access: "authenticated", rateLimit: config.rate.save }, async (ctx, input: { id: number; body: string; baseRev: number; wordCount: number; anchors: AnchorIn[] }) => {
  try {
    const actor = await requireActor(ctx);
    return await bodies.save(actor, idFrom(input.id), String(input.body), Number(input.baseRev), Number(input.wordCount), anchorsFrom(input.anchors), nowMs());
  } catch (e) {
    return toHttpError(e);
  }
});

// doc.importBody (save protocol "single": the whole body in one call, so no doc.appendPart)
export const docImportBody = mutation({ access: "authenticated", rateLimit: config.rate.save }, async (ctx, input: { id: number; body: string; wordCount: number; fileName: string }) => {
  try {
    const actor = await requireActor(ctx);
    return await bodies.importBody(actor, idFrom(input.id), String(input.body), Number(input.wordCount), String(input.fileName), nowMs());
  } catch (e) {
    return toHttpError(e);
  }
});

// doc.lockAcquire
export const docLockAcquire = mutation({ access: "authenticated", rateLimit: config.rate.write }, async (ctx, input: { id: number }) => {
  try {
    const actor = await requireActor(ctx);
    return await documents.acquireLock(actor, idFrom(input.id), nowMs());
  } catch (e) {
    return toHttpError(e);
  }
});

// doc.lockHeartbeat
export const docLockHeartbeat = mutation({ access: "authenticated", rateLimit: config.rate.write }, async (ctx, input: { id: number }) => {
  try {
    const actor = await requireActor(ctx);
    return await documents.heartbeat(actor, idFrom(input.id), nowMs());
  } catch (e) {
    return toHttpError(e);
  }
});

// doc.lockRelease
export const docLockRelease = mutation({ access: "authenticated", rateLimit: config.rate.write }, async (ctx, input: { id: number }) => {
  try {
    const actor = await requireActor(ctx);
    return await documents.releaseLock(actor, idFrom(input.id), nowMs());
  } catch (e) {
    return toHttpError(e);
  }
});

// doc.lockBreak
export const docLockBreak = mutation({ access: "authenticated", rateLimit: config.rate.write }, async (ctx, input: { id: number }) => {
  try {
    const actor = await requireActor(ctx);
    return await documents.breakLock(actor, idFrom(input.id), nowMs());
  } catch (e) {
    return toHttpError(e);
  }
});

// doc.rename
export const docRename = mutation({ access: "authenticated", rateLimit: config.rate.write }, async (ctx, input: { id: number; title: string }) => {
  try {
    const actor = await requireActor(ctx);
    return await documents.rename(actor, idFrom(input.id), String(input.title), nowMs());
  } catch (e) {
    return toHttpError(e);
  }
});

// doc.create
export const docCreate = mutation({ access: "authenticated", rateLimit: config.rate.write }, async (ctx, input: { title: string; folderId: number | null }) => {
  try {
    const actor = await requireActor(ctx);
    return await documents.create(actor, String(input.title), folderFrom(input.folderId), nowMs());
  } catch (e) {
    return toHttpError(e);
  }
});

type SetupIn = {
  page: {
    paper: string;
    orientation: string;
    marginTopMil: number | string;
    marginBottomMil: number | string;
    marginLeftMil: number | string;
    marginRightMil: number | string;
  };
  headerText: string;
  footerKind: string;
  firstPageDifferent: boolean | string;
};

// The setup as typed values; the data layer validates every field (an unknown paper, orientation or footer kind is
// refused there with its code).
function setupFrom(input: SetupIn): DocSetup {
  const page = input.page;
  return {
    page: {
      paper: String(page.paper) as "letter" | "a4",
      orientation: String(page.orientation) as "portrait" | "landscape",
      marginTopMil: Number(page.marginTopMil),
      marginBottomMil: Number(page.marginBottomMil),
      marginLeftMil: Number(page.marginLeftMil),
      marginRightMil: Number(page.marginRightMil),
    },
    headerText: String(input.headerText ?? ""),
    footerKind: String(input.footerKind) as FooterKind,
    firstPageDifferent: input.firstPageDifferent === true || input.firstPageDifferent === "true",
  };
}

// doc.saveSetup
export const docSaveSetup = mutation({ access: "authenticated", rateLimit: config.rate.write }, async (ctx, input: { id: number; setup: SetupIn }) => {
  try {
    const actor = await requireActor(ctx);
    return await documents.saveSetup(actor, idFrom(input.id), setupFrom(input.setup), nowMs());
  } catch (e) {
    return toHttpError(e);
  }
});
