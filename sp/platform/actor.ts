// The one door to identity (docs/SPEC.md rule 5): the only file under sp/ that reads the platform's user.
// Pages, layouts, actions and routes pass their whole props or ctx in.
import { Forbidden } from "../lib/errors";
import { can, demoSubject, isActive, isDeactivatedStatus, isPendingStatus } from "../lib/policy";
import type { Actor } from "../lib/types";
import { findByUserId, type AccountView, type MemberRow } from "../data/accounts";

export type HasUser = { user: { id: number; name: string } | null };

export type VisitorKind = "anonymous" | "unjoined" | "waiting" | "off" | "ok";

export type Visitor = {
  kind: VisitorKind;
  userId: number | null;
  name: string;
  actor: Actor | null;
  actingName: string | null;
};

function toActor(m: MemberRow): Actor {
  return { memberId: m.id, orgRole: m.orgRole, status: m.status };
}

async function account(ctx: HasUser): Promise<AccountView | null> {
  const u = ctx.user;
  if (!u) return null;
  return await findByUserId(u.id);
}

// The demo member being viewed, when "View as" is on and still allowed; otherwise null.
function actingMember(view: AccountView): MemberRow | null {
  const acting = view.acting;
  if (acting === null) return null;
  if (!acting.isDemo) return null;
  if (!can(toActor(view.home), "demo.act_as", demoSubject(true))) return null;
  return acting;
}

// The account's own member, ignoring "View as".
export async function homeActor(ctx: HasUser): Promise<Actor | null> {
  const view = await account(ctx);
  if (!view) return null;
  return toActor(view.home);
}

// The member everything is done as: the demo member while "View as" is on, else the home member.
export async function optionalActor(ctx: HasUser): Promise<Actor | null> {
  const view = await account(ctx);
  if (!view) return null;
  const acting = actingMember(view);
  if (acting !== null) return toActor(acting);
  return toActor(view.home);
}

export async function requireActor(ctx: HasUser): Promise<Actor> {
  const actor = await optionalActor(ctx);
  if (!actor) throw new Forbidden("sign_in");
  if (!isActive(actor)) throw new Forbidden("inactive");
  return actor;
}

export async function visitor(ctx: HasUser): Promise<Visitor> {
  const u = ctx.user;
  if (!u) return { kind: "anonymous", userId: null, name: "", actor: null, actingName: null };
  const view = await findByUserId(u.id);
  if (!view) return { kind: "unjoined", userId: u.id, name: u.name, actor: null, actingName: null };
  const home = view.home;
  if (isPendingStatus(home.status)) return { kind: "waiting", userId: u.id, name: u.name, actor: toActor(home), actingName: null };
  if (isDeactivatedStatus(home.status)) return { kind: "off", userId: u.id, name: u.name, actor: toActor(home), actingName: null };
  const acting = actingMember(view);
  if (acting !== null) return { kind: "ok", userId: u.id, name: u.name, actor: toActor(acting), actingName: acting.displayName };
  return { kind: "ok", userId: u.id, name: u.name, actor: toActor(home), actingName: null };
}
