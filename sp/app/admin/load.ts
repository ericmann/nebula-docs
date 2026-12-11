// Data for /admin/ and /admin/people/page/[n]/. Returns null when the actor may not manage the organization (404).
import { config } from "../../lib/config";
import { Forbidden, NotFound } from "../../lib/errors";
import type { Access } from "../../lib/types";
import { optionalActor, type HasUser } from "../../platform/actor";
import { nowMs } from "../../platform/clock";
import * as members from "../../data/members";
import type { Person } from "../../data/members";
import * as org from "../../data/org";
import { railData, type RailData } from "../../data/shell";

export type AdminData = {
  rail: RailData;
  people: Person[];
  meId: number;
  page: number;
  pages: number;
  joinCode: string;
  defaultAccess: Access;
};

const MESSAGES: Record<string, string> = {
  last_admin: "The organization must keep at least one active admin.",
  not_pending: "That person is no longer waiting for approval.",
  bad_role: "Choose a role.",
  already_deactivated: "That person is already deactivated.",
  not_deactivated: "That person is not deactivated.",
  too_short: "The join code is too short.",
  too_long: "The join code is too long.",
  bad_access: "Choose a default access level.",
};

export function errorText(message: string): string {
  const out: string[] = [];
  for (const code of message.split(",")) {
    const text = MESSAGES[code.trim()];
    if (text) out.push(text);
  }
  if (out.length === 0) return message;
  return out.join(" ");
}

export async function adminData(ctx: HasUser, page: number): Promise<AdminData | null> {
  const actor = await optionalActor(ctx);
  if (actor === null) return null;
  let listed: { people: Person[]; total: number } = { people: [], total: 0 };
  try {
    listed = await members.listPeople(actor, page);
  } catch (e) {
    if (e instanceof Forbidden) return null;
    if (e instanceof NotFound) return null;
    throw new Forbidden("admin");
  }
  const pages = Math.max(1, Math.ceil(listed.total / config.limits.pageSize));
  if (page > pages) return null;
  const o = await org.find();
  const rail = await railData(actor, nowMs());
  let joinCode = "";
  let defaultAccess: Access = "none";
  if (o) {
    joinCode = o.joinCode;
    defaultAccess = o.defaultGeneralAccess;
  }
  return { rail: rail, people: listed.people, meId: actor.memberId, page: page, pages: pages, joinCode: joinCode, defaultAccess: defaultAccess };
}
