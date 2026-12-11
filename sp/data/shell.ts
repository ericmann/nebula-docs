// What the library rail shows (docs/mock/Main.dc.html): the actor's folder tree, the shared and trash counts, and the
// number of unread notifications.
// Later phases fill the remaining counts here, so layout and pages do not change.
import { can, orgSubject } from "../lib/policy";
import type { Actor } from "../lib/types";
import { railCounts } from "./documents";
import { listOwned } from "./folders";
import { unreadCount } from "./notifications";
import { find } from "./org";

export type RailFolder = { id: number; name: string; depth: number };

export type RailData = {
  orgName: string;
  isAdmin: boolean;
  folders: RailFolder[];
  sharedCount: number;
  trashCount: number;
  unreadCount: number;
};

export async function railData(actor: Actor, nowMs: number): Promise<RailData> {
  const org = await find();
  let orgName = "";
  if (org) orgName = org.name;
  const folders: RailFolder[] = [];
  for (const f of await listOwned(actor)) folders.push({ id: f.id, name: f.name, depth: f.depth });
  const counts = await railCounts(actor, nowMs);
  return {
    orgName: orgName,
    isAdmin: can(actor, "org.manage", orgSubject()),
    folders: folders,
    sharedCount: counts.shared,
    trashCount: counts.trash,
    unreadCount: await unreadCount(actor),
  };
}
