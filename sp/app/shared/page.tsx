import type { PageProps } from "spacepress/app";
import { redirect } from "spacepress/app";
import { visitor } from "../../platform/actor";
import { docRowMores } from "../forms";
import { ListView } from "../../components/listView";
import { sharedData } from "./load";

export const access = "authenticated";
export const metadata = {
  title: "Shared with me",
  scripts: [{ src: "/nebula/nebula-editor.js", strategy: "defer" }],
  links: [{ rel: "stylesheet", href: "/nebula/nebula-editor.css" }],
};

export default async function Page(props: PageProps) {
  const v = await visitor(props);
  if (v.kind !== "ok") redirect("/");
  const d = await sharedData(props);
  if (d === null) redirect("/");
  const r = d.rail;
  return (
    <ListView
      rail={{ active: "shared", orgName: r.orgName, isAdmin: r.isAdmin, folders: r.folders, sharedCount: r.sharedCount, trashCount: r.trashCount, unreadCount: r.unreadCount }}
      title="Shared with me"
      rows={d.rows}
      mores={docRowMores(d.rows, d.folders)}
      total={d.total}
      empty="Nothing has been shared with you."
      pathBase="/shared/"
    />
  );
}
