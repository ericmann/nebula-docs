// img.put (docs/spikes/README.md "Image recipe": storage). The browser has already uploaded the bytes to the private
// imageFiles bucket and sends the file id; this attaches it to the document. The bucket is read here, in the handler,
// because ctx.files exists only in handler contexts and cannot be passed to sp/data/ (F4001).
import { mutation } from "spacepress";
import { config } from "../lib/config";
import { requireActor, visitor } from "../platform/actor";
import { nowMs } from "../platform/clock";
import * as images from "../data/images";
import type { ImageFileMeta } from "../data/images";
import { idFrom, toHttpError } from "./guard";

export const imgPut = mutation({ access: "authenticated", rateLimit: config.rate.write }, async (ctx, input: { documentId: number; fileId: number }) => {
  try {
    const actor = await requireActor(ctx);
    const who = await visitor(ctx);
    const fileId = idFrom(input.fileId);
    let file: ImageFileMeta | null = null;
    try {
      const meta = await ctx.files.imageFiles.get(fileId);
      if (meta) file = { id: Number(meta.id), mime: String(meta.mime), size: Number(meta.size), ownerId: Number(meta.ownerId), url: String(meta.url) };
    } catch (missing) {
      file = null;
    }
    let userId = 0;
    if (who.userId !== null) userId = who.userId;
    return await images.put(actor, idFrom(input.documentId), file, userId, nowMs());
  } catch (e) {
    return toHttpError(e);
  }
});
