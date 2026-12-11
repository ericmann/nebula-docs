// /api/cron/daily/scheduled (docs/SPEC.md 6.3): the daily maintenance tick. Public to the platform (rule 8 allows
// "anyone" here), but every request without the right bearer header gets the same 404 as an unknown path. The secret
// travels only in `authorization: Bearer <key>` (docs/spikes/README.md "Cron") and is never logged, echoed or returned.
import type { RouteCtx, RouteRequest, RouteResponse } from "spacepress/server";
import { tick } from "../../../../../data/maintenance";
import { nowMs } from "../../../../../platform/clock";

export const access = "anyone";

function notFound(): RouteResponse {
  return { status: 404, headers: { "content-type": "text/plain", "cache-control": "no-store" }, body: "Not found" };
}

// True when the header is exactly "Bearer <secret>" for a secret that is set and not empty.
function matches(header: string, secret: string | undefined): boolean {
  if (secret === undefined) return false;
  if (secret === "") return false;
  return header === "Bearer " + secret;
}

export async function GET(request: RouteRequest, ctx: RouteCtx): Promise<RouteResponse> {
  let header = "";
  const raw = request.headers["authorization"];
  if (typeof raw === "string") header = raw;
  let allowed = false;
  if (matches(header, process.env.CRON_KEY)) allowed = true;
  if (matches(header, process.env.CRON_SECRET)) allowed = true;
  if (!allowed) return notFound();
  await tick(nowMs());
  return { status: 204, headers: { "cache-control": "no-store" }, body: "" };
}
