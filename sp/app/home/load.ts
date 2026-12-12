// Data for /home/ and /home/page/[n]/. Returns null when the visitor is not an active member (the page redirects).
import { can, docSubject } from "../../lib/policy";
import type { Actor } from "../../lib/types";
import { optionalActor, type HasUser } from "../../platform/actor";
import { nowMs } from "../../platform/clock";
import * as documents from "../../data/documents";
import type { ListRow } from "../../data/documents";
import * as folders from "../../data/folders";
import { railData, type RailData } from "../../data/shell";
import { editedLabel } from "../../components/when";
import type { DocRowItem, FolderChoice } from "../../components/docRow";
import type { ThumbItem } from "../../components/thumbs";

export type HomeData = {
  rail: RailData;
  rows: DocRowItem[];
  folders: FolderChoice[];
  recent: ThumbItem[];
  total: number;
  page: number;
  pages: number;
};

export async function rowItems(actor: Actor, rows: ListRow[], now: number): Promise<DocRowItem[]> {
  const out: DocRowItem[] = [];
  for (const r of rows) {
    const loaded = await documents.factsFor(actor, r.id, now);
    const subject = docSubject(loaded.facts);
    out.push({
      id: r.id,
      title: r.title,
      location: r.location,
      ownerName: r.ownerName,
      access: r.access,
      openThreads: r.openThreads,
      edited: editedLabel(r.updatedAt, now),
      starred: r.starred,
      canEdit: can(actor, "doc.edit", subject),
      canTrash: can(actor, "doc.trash", subject),
      canShare: can(actor, "doc.share", subject),
    });
  }
  return out;
}

export async function folderChoices(actor: Actor): Promise<FolderChoice[]> {
  const out: FolderChoice[] = [];
  for (const f of await folders.listOwned(actor)) {
    let indent = "";
    for (let i = 0; i < f.depth; i++) indent = indent + "  ";
    out.push({ id: f.id, label: indent + f.name });
  }
  return out;
}

export async function homeData(ctx: HasUser, page: number): Promise<HomeData | null> {
  const actor = await optionalActor(ctx);
  if (actor === null) return null;
  const now = nowMs();
  const list = await documents.listHome(actor, page, now);
  if (page > list.pages) return null;
  const recentRows = await documents.listRecent(actor, now);
  const recent: ThumbItem[] = [];
  for (const r of recentRows) {
    let byline = "";
    if (r.ownerName !== "You") byline = r.ownerName;
    recent.push({ id: r.id, title: r.title, edited: editedLabel(r.updatedAt, now), byline: byline });
  }
  return {
    rail: await railData(actor, now),
    rows: await rowItems(actor, list.rows, now),
    folders: await folderChoices(actor),
    recent: recent,
    total: list.total,
    page: list.page,
    pages: list.pages,
  };
}
