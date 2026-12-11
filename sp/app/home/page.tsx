import type { PageProps } from "spacepress/app";
import { redirect } from "spacepress/app";
import { optionalActor, visitor } from "../../platform/actor";
import { nowMs } from "../../platform/clock";
import { railData } from "../../data/shell";
import { LibraryShell } from "../../components/shell";

export const access = "authenticated";
export const metadata = { title: "Home" };

export default async function HomePage(props: PageProps) {
  const v = await visitor(props);
  if (v.kind !== "ok") redirect("/");
  const actor = await optionalActor(props);
  if (actor === null) redirect("/");
  const rail = await railData(actor, nowMs());
  return (
    <LibraryShell
      rail={{ active: "home", orgName: rail.orgName, isAdmin: rail.isAdmin, folders: rail.folders, sharedCount: rail.sharedCount, trashCount: rail.trashCount, unreadCount: rail.unreadCount }}
      title="Home"
    >
      <p className="muted">No documents yet.</p>
    </LibraryShell>
  );
}
