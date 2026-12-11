// "Load demo data" (docs/SPEC.md 6.7).
import { mutation } from "spacepress";
import { config } from "../lib/config";
import { requireActor } from "../platform/actor";
import { nowMs } from "../platform/clock";
import * as demo from "../data/demo";
import { toHttpError } from "./guard";

export const loadDemo = mutation({ access: "authenticated", rateLimit: config.rate.write }, async (ctx) => {
  try {
    const actor = await requireActor(ctx);
    return await demo.load(actor, nowMs());
  } catch (e) {
    return toHttpError(e);
  }
});
