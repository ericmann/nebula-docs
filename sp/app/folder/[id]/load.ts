// Data for /folder/[id]/. null means the 404 page (unknown, trashed or unreadable folder).
import { Forbidden, NotFound } from "../../../lib/errors";
import { optionalActor, type HasUser } from "../../../platform/actor";
import { nowMs } from "../../../platform/clock";
import * as documents from "../../../data/documents";
import * as folders from "../../../data/folders";
import type { FolderRow, FolderView } from "../../../data/folders";
import { railData, type RailData } from "../../../data/shell";
import type { DocRowItem, FolderChoice } from "../../../components/docRow";
import { folderChoices, rowItems } from "../../home/load";

export type FolderData = {
  rail: RailData;
  folder: FolderView;
  children: FolderRow[];
  rows: DocRowItem[];
  folders: FolderChoice[];
  total: number;
};

export async function folderData(ctx: HasUser, id: number): Promise<FolderData | null> {
  const actor = await optionalActor(ctx);
  if (actor === null) return null;
  const now = nowMs();
  try {
    const folder = await folders.get(actor, id);
    const children = await folders.listChildren(actor, id);
    const list = await documents.listFolder(actor, id, 1, now);
    return {
      rail: await railData(actor, now),
      folder: folder,
      children: children,
      rows: await rowItems(actor, list.rows, now),
      folders: await folderChoices(actor),
      total: list.total,
    };
  } catch (e) {
    if (e instanceof NotFound) return null;
    if (e instanceof Forbidden) return null;
    throw new NotFound("folder");
  }
}
