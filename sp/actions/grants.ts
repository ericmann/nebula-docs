// Sharing form actions for /d/[id]/share/ and the folder's sharing (docs/SPEC.md 6.2 "Sharing"). Each: requireActor,
// the time from the one clock, one sp/data/ call, errors through guard. Nothing about the caller comes from the form.
import { mutation } from "spacepress";
import { config } from "../lib/config";
import { Invalid } from "../lib/errors";
import type { GrantRole } from "../lib/types";
import { requireActor } from "../platform/actor";
import { nowMs } from "../platform/clock";
import * as grants from "../data/grants";
import { accessFrom, idFrom, toHttpError } from "./guard";

const GRANT_ROLES: GrantRole[] = ["viewer", "commenter", "editor"];

function grantRoleFrom(value: string): GrantRole {
  for (const role of GRANT_ROLES) {
    if (role === value) return role;
  }
  throw new Invalid(["bad_role"]);
}

export const shareSetGrant = mutation({ access: "authenticated", rateLimit: config.rate.write }, async (ctx, input: { documentId: string; memberId: string; role: string }) => {
  try {
    const actor = await requireActor(ctx);
    return await grants.shareSet(actor, "doc", idFrom(input.documentId), idFrom(input.memberId), grantRoleFrom(String(input.role)), nowMs());
  } catch (e) {
    return toHttpError(e);
  }
});

export const shareRemoveGrant = mutation({ access: "authenticated", rateLimit: config.rate.write }, async (ctx, input: { documentId: string; memberId: string }) => {
  try {
    const actor = await requireActor(ctx);
    return await grants.shareRemove(actor, "doc", idFrom(input.documentId), idFrom(input.memberId), nowMs());
  } catch (e) {
    return toHttpError(e);
  }
});

export const shareSetGeneralAccess = mutation({ access: "authenticated", rateLimit: config.rate.write }, async (ctx, input: { documentId: string; access: string }) => {
  try {
    const actor = await requireActor(ctx);
    return await grants.shareGeneralAccess(actor, idFrom(input.documentId), accessFrom(String(input.access)), nowMs());
  } catch (e) {
    return toHttpError(e);
  }
});

export const transferDocument = mutation({ access: "authenticated", rateLimit: config.rate.write }, async (ctx, input: { documentId: string; memberId: string }) => {
  try {
    const actor = await requireActor(ctx);
    return await grants.transferOwnership(actor, idFrom(input.documentId), idFrom(input.memberId), nowMs());
  } catch (e) {
    return toHttpError(e);
  }
});

export const shareFolderSet = mutation({ access: "authenticated", rateLimit: config.rate.write }, async (ctx, input: { folderId: string; memberId: string; role: string }) => {
  try {
    const actor = await requireActor(ctx);
    return await grants.shareSet(actor, "folder", idFrom(input.folderId), idFrom(input.memberId), grantRoleFrom(String(input.role)), nowMs());
  } catch (e) {
    return toHttpError(e);
  }
});

export const shareFolderRemove = mutation({ access: "authenticated", rateLimit: config.rate.write }, async (ctx, input: { folderId: string; memberId: string }) => {
  try {
    const actor = await requireActor(ctx);
    return await grants.shareRemove(actor, "folder", idFrom(input.folderId), idFrom(input.memberId), nowMs());
  } catch (e) {
    return toHttpError(e);
  }
});
