// Organization actions (docs/SPEC.md 6.2, 6.3): first-run setup, join code, default access.
import { mutation } from "spacepress";
import { config } from "../lib/config";
import { Forbidden } from "../lib/errors";
import { requireActor, visitor } from "../platform/actor";
import { nowMs } from "../platform/clock";
import * as org from "../data/org";
import { accessFrom, toHttpError } from "./guard";

export const setupOrg = mutation({ access: "authenticated", rateLimit: config.rate.write }, async (ctx, input: { orgName: string; displayName: string; joinCode: string }) => {
  try {
    const v = await visitor(ctx);
    if (v.userId === null) throw new Forbidden("sign_in");
    return await org.setup(v.userId, String(input.orgName), String(input.displayName), String(input.joinCode), nowMs());
  } catch (e) {
    return toHttpError(e);
  }
});

export const saveJoinCode = mutation({ access: "authenticated", rateLimit: config.rate.write }, async (ctx, input: { joinCode: string }) => {
  try {
    const actor = await requireActor(ctx);
    return await org.adminSetJoinCode(actor, String(input.joinCode), nowMs());
  } catch (e) {
    return toHttpError(e);
  }
});

export const saveDefaultAccess = mutation({ access: "authenticated", rateLimit: config.rate.write }, async (ctx, input: { access: string }) => {
  try {
    const actor = await requireActor(ctx);
    return await org.adminSetDefaultAccess(actor, accessFrom(String(input.access)), nowMs());
  } catch (e) {
    return toHttpError(e);
  }
});
