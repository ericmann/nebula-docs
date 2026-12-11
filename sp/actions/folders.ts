// Folder actions (docs/SPEC.md 6.2 "Library").
import { mutation } from "spacepress";
import { config } from "../lib/config";
import { requireActor } from "../platform/actor";
import { nowMs } from "../platform/clock";
import * as folders from "../data/folders";
import { idFrom, toHttpError } from "./guard";

// An optional parent: an empty field or "0" is the top level.
function parentFrom(value: number | string): number | null {
  const text = String(value).trim();
  if (text === "") return null;
  if (text === "0") return null;
  return idFrom(text);
}

export const createFolder = mutation({ access: "authenticated", rateLimit: config.rate.write }, async (ctx, input: { name: string; parentId: string }) => {
  try {
    const actor = await requireActor(ctx);
    return await folders.create(actor, String(input.name), parentFrom(input.parentId), nowMs());
  } catch (e) {
    return toHttpError(e);
  }
});

export const renameFolder = mutation({ access: "authenticated", rateLimit: config.rate.write }, async (ctx, input: { folderId: string; name: string }) => {
  try {
    const actor = await requireActor(ctx);
    return await folders.rename(actor, idFrom(input.folderId), String(input.name));
  } catch (e) {
    return toHttpError(e);
  }
});

export const moveFolder = mutation({ access: "authenticated", rateLimit: config.rate.write }, async (ctx, input: { folderId: string; parentId: string }) => {
  try {
    const actor = await requireActor(ctx);
    return await folders.move(actor, idFrom(input.folderId), parentFrom(input.parentId));
  } catch (e) {
    return toHttpError(e);
  }
});

export const trashFolder = mutation({ access: "authenticated", rateLimit: config.rate.write }, async (ctx, input: { folderId: string }) => {
  try {
    const actor = await requireActor(ctx);
    return await folders.trash(actor, idFrom(input.folderId), nowMs());
  } catch (e) {
    return toHttpError(e);
  }
});
