// What the library rail shows (docs/mock/Main.dc.html). Later phases fill the counts here, so layout and pages do not change.
import { can, orgSubject } from "../lib/policy";
import type { Actor } from "../lib/types";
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

// nowMs is taken now so later counts (unread notifications, trash due) need no signature change.
export async function railData(actor: Actor, nowMs: number): Promise<RailData> {
  void nowMs;
  const org = await find();
  let orgName = "";
  if (org) orgName = org.name;
  const folders: RailFolder[] = [];
  return {
    orgName: orgName,
    isAdmin: can(actor, "org.manage", orgSubject()),
    folders: folders,
    sharedCount: 0,
    trashCount: 0,
    unreadCount: 0,
  };
}
