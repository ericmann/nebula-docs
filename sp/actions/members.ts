// People actions (docs/SPEC.md 6.2 "Admin", 6.7): joining, approval, roles, deactivation, "View as".
import { mutation } from "spacepress";
import { config } from "../lib/config";
import { Forbidden } from "../lib/errors";
import { homeActor, requireActor, visitor } from "../platform/actor";
import { nowMs } from "../platform/clock";
import * as members from "../data/members";
import { idFrom, orgRoleFrom, toHttpError } from "./guard";

export const join = mutation({ access: "authenticated", rateLimit: config.rate.write }, async (ctx, input: { displayName: string; joinCode: string }) => {
  try {
    const v = await visitor(ctx);
    if (v.userId === null) throw new Forbidden("sign_in");
    return await members.createPending(v.userId, String(input.displayName), String(input.joinCode), nowMs());
  } catch (e) {
    return toHttpError(e);
  }
});

export const approveMember = mutation({ access: "authenticated", rateLimit: config.rate.write }, async (ctx, input: { memberId: string; orgRole: string }) => {
  try {
    const actor = await requireActor(ctx);
    return await members.adminApprove(actor, idFrom(input.memberId), orgRoleFrom(String(input.orgRole)), nowMs());
  } catch (e) {
    return toHttpError(e);
  }
});

export const setMemberRole = mutation({ access: "authenticated", rateLimit: config.rate.write }, async (ctx, input: { memberId: string; orgRole: string }) => {
  try {
    const actor = await requireActor(ctx);
    return await members.adminSetRole(actor, idFrom(input.memberId), orgRoleFrom(String(input.orgRole)), nowMs());
  } catch (e) {
    return toHttpError(e);
  }
});

export const deactivateMember = mutation({ access: "authenticated", rateLimit: config.rate.write }, async (ctx, input: { memberId: string }) => {
  try {
    const actor = await requireActor(ctx);
    return await members.adminDeactivate(actor, idFrom(input.memberId), nowMs());
  } catch (e) {
    return toHttpError(e);
  }
});

export const reactivateMember = mutation({ access: "authenticated", rateLimit: config.rate.write }, async (ctx, input: { memberId: string }) => {
  try {
    const actor = await requireActor(ctx);
    return await members.adminReactivate(actor, idFrom(input.memberId), nowMs());
  } catch (e) {
    return toHttpError(e);
  }
});

export const startViewAs = mutation({ access: "authenticated", rateLimit: config.rate.write }, async (ctx, input: { memberId: string }) => {
  try {
    const home = await homeActor(ctx);
    if (!home) throw new Forbidden("sign_in");
    return await members.startActingAs(home, idFrom(input.memberId), nowMs());
  } catch (e) {
    return toHttpError(e);
  }
});

export const stopViewAs = mutation({ access: "authenticated", rateLimit: config.rate.write }, async (ctx) => {
  try {
    const home = await homeActor(ctx);
    if (!home) throw new Forbidden("sign_in");
    return await members.stopActingAs(home, nowMs());
  } catch (e) {
    return toHttpError(e);
  }
});
