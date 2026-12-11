// Data for the filtered lists: /shared/, /starred/, /trash/. null means "not an active member" (the page redirects).
import { optionalActor, type HasUser } from "../../platform/actor";
import { nowMs } from "../../platform/clock";
import * as documents from "../../data/documents";
import { railData, type RailData } from "../../data/shell";
import type { DocRowItem, FolderChoice } from "../../components/docRow";
import type { TrashItem } from "../../components/listView";
import { editedLabel } from "../../components/when";
import { folderChoices, rowItems } from "../home/load";

export type ListData = { rail: RailData; rows: DocRowItem[]; folders: FolderChoice[]; total: number };
export type TrashData = { rail: RailData; rows: TrashItem[] };

export async function sharedData(ctx: HasUser): Promise<ListData | null> {
  const actor = await optionalActor(ctx);
  if (actor === null) return null;
  const now = nowMs();
  const list = await documents.listShared(actor, 1, now);
  return { rail: await railData(actor, now), rows: await rowItems(actor, list.rows, now), folders: await folderChoices(actor), total: list.total };
}

export async function starredData(ctx: HasUser): Promise<ListData | null> {
  const actor = await optionalActor(ctx);
  if (actor === null) return null;
  const now = nowMs();
  const list = await documents.listStarred(actor, 1, now);
  return { rail: await railData(actor, now), rows: await rowItems(actor, list.rows, now), folders: await folderChoices(actor), total: list.total };
}

export async function trashData(ctx: HasUser): Promise<TrashData | null> {
  const actor = await optionalActor(ctx);
  if (actor === null) return null;
  const now = nowMs();
  const list = await documents.listTrash(actor, 1, now);
  const rows: TrashItem[] = [];
  for (const r of list.rows) rows.push({ id: r.id, title: r.title, location: r.location, daysLeft: r.daysLeft, editedLabel: editedLabel(r.updatedAt, now) });
  return { rail: await railData(actor, now), rows: rows };
}
