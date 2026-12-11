// Images (docs/SPEC.md 6.2 "Images"; docs/spikes/README.md "Image recipe": storage). The browser uploads the bytes
// straight to the private imageFiles bucket; server code can only read the bucket. put() attaches an uploaded file to a
// document, get() checks access and hands back the bucket id for the route to redirect to. ctx.files exists only in
// handler contexts, and the compiler refuses a bucket passed as an argument (F4001), so the caller makes the one
// bucket.get call and hands the metadata in (put) or takes the storageRef out (get).
import { db } from "spacepress/server";
import { config } from "../lib/config";
import { Forbidden, Invalid, NotFound } from "../lib/errors";
import { can, docSubject } from "../lib/policy";
import type { Actor } from "../lib/types";
import { factsFor, loadFor } from "./documents";

// The part of the bucket's get(id) answer used here (spike 3).
export type ImageFileMeta = { id: number; mime: string; size: number; ownerId: number; url: string };

function typeAllowed(mime: string): boolean {
  for (const t of config.image.types) {
    if (t === mime) return true;
  }
  return false;
}

// Attaches an uploaded file to the document. The caller reads `file` with ctx.files.imageFiles.get(fileId) (null when
// missing) and uploaderUserId, the signed-in platform user's id, through the actor door (visitor(ctx).userId): the
// file must be that user's own upload.
export async function put(
  actor: Actor,
  documentId: number,
  file: ImageFileMeta | null,
  uploaderUserId: number,
  nowMs: number,
): Promise<{ imageId: number }> {
  const loaded = await loadFor(actor, documentId, "doc.edit", nowMs);
  if (!file) throw new NotFound("image_file");
  const meta = file;
  if (meta.ownerId !== uploaderUserId) throw new Forbidden("image_file");
  const codes: string[] = [];
  if (!typeAllowed(meta.mime)) codes.push("bad_type");
  if (meta.size > config.image.maxBytes) codes.push("too_large");
  if (codes.length > 0) throw new Invalid(codes);
  const row = await db.system.images.create({
    documentId: loaded.row.id,
    mime: meta.mime,
    sizeBytes: meta.size,
    storageRef: String(meta.id),
    uploadedBy: actor.memberId,
    createdAt: Math.floor(nowMs / 1000),
  });
  return { imageId: row.id };
}

// The bucket id and type of an image the actor may read (image.read on its document). Anything else is NotFound.
export async function get(actor: Actor, imageId: number, nowMs: number): Promise<{ storageRef: string; mime: string }> {
  if (!Number.isInteger(imageId)) throw new NotFound("image");
  if (imageId <= 0) throw new NotFound("image");
  const image = await db.system.images.get(imageId);
  if (!image) throw new NotFound("image");
  const loaded = await factsFor(actor, image.documentId, nowMs);
  if (!can(actor, "image.read", docSubject(loaded.facts))) throw new NotFound("image");
  return { storageRef: image.storageRef, mime: image.mime };
}
