// /api/img/[id]/ (docs/SPEC.md 6.3; docs/spikes/README.md "Image recipe"). A route cannot return raw bytes, so a
// readable image answers 302 to the bucket's short-lived signed url; any refusal is 404, never 403.
import type { RouteCtx, RouteRequest, RouteResponse } from "spacepress/server";
import * as images from "../../../../data/images";
import { requireActor } from "../../../../platform/actor";
import { nowMs } from "../../../../platform/clock";

export const access = "authenticated";

function notFound(): RouteResponse {
  return { status: 404, headers: { "content-type": "text/plain", "cache-control": "private, no-store" }, body: "Not found" };
}

export async function GET(request: RouteRequest, ctx: RouteCtx): Promise<RouteResponse> {
  let url = "";
  try {
    const actor = await requireActor(ctx);
    const found = await images.get(actor, Number(request.params.id), nowMs());
    const meta = await ctx.files.imageFiles.get(Number(found.storageRef));
    if (meta) url = meta.url;
  } catch (err) {
    return notFound();
  }
  if (url === "") return notFound();
  return { status: 302, headers: { location: url, "cache-control": "private, no-store" }, body: "" };
}
