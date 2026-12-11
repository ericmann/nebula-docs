// Version history actions (docs/SPEC.md 6.2 "History"): naming, restoring and copying a version are form posts
// from /d/[id]/history/; reading a version (doc.snapshot) is a query on the abilities endpoint (the digest's
// transport) for the editor's preview. Each: requireActor, the one clock, one sp/data/ call, errors through guard.
// After a post the page links to the result (redirect() fails inside a mutation; digest "Navigation").
import { mutation, query } from "spacepress";
import { config } from "../lib/config";
import { requireActor } from "../platform/actor";
import { nowMs } from "../platform/clock";
import * as snapshots from "../data/snapshots";
import { idFrom, toHttpError } from "./guard";

// A revision number from a form or query field: a whole number of at least 1.
function revFrom(value: number | string): number {
  return idFrom(value);
}

// doc.snapshot
export const docSnapshot = query({ access: "authenticated" }, async (ctx, input: { id: string; rev: string }) => {
  try {
    const actor = await requireActor(ctx);
    return await snapshots.read(actor, idFrom(input.id), revFrom(input.rev), nowMs());
  } catch (e) {
    return toHttpError(e);
  }
});

export const nameVersion = mutation({ access: "authenticated", rateLimit: config.rate.write }, async (ctx, input: { documentId: string; rev: string; label: string }) => {
  try {
    const actor = await requireActor(ctx);
    return await snapshots.name(actor, idFrom(input.documentId), revFrom(input.rev), String(input.label), nowMs());
  } catch (e) {
    return toHttpError(e);
  }
});

export const restoreVersion = mutation({ access: "authenticated", rateLimit: config.rate.write }, async (ctx, input: { documentId: string; rev: string }) => {
  try {
    const actor = await requireActor(ctx);
    return await snapshots.restore(actor, idFrom(input.documentId), revFrom(input.rev), nowMs());
  } catch (e) {
    return toHttpError(e);
  }
});

export const copyVersion = mutation({ access: "authenticated", rateLimit: config.rate.write }, async (ctx, input: { documentId: string; rev: string }) => {
  try {
    const actor = await requireActor(ctx);
    return await snapshots.copyToNew(actor, idFrom(input.documentId), revFrom(input.rev), nowMs());
  } catch (e) {
    return toHttpError(e);
  }
});
