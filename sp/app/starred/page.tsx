import type { PageProps } from "spacepress/app";
import { redirect } from "spacepress/app";
import { visitor } from "../../platform/actor";
import { docRowMores } from "../forms";
import { ListView } from "../../components/listView";
import { starredData } from "../shared/load";

export const access = "authenticated";
export const metadata = {
  title: "Starred",
  scripts: [{ src: "/nebula/nebula-editor.js", strategy: "defer" }],
  links: [{ rel: "stylesheet", href: "/nebula/nebula-editor.css" }],
};

export default async function Page(props: PageProps) {
  const v = await visitor(props);
  if (v.kind !== "ok") redirect("/");
  const d = await starredData(props);
  if (d === null) redirect("/");
  const r = d.rail;
  return (
    <ListView
      rail={{ active: "starred", orgName: r.orgName, isAdmin: r.isAdmin, folders: r.folders, sharedCount: r.sharedCount, trashCount: r.trashCount, unreadCount: r.unreadCount }}
      title="Starred"
      rows={d.rows}
      mores={docRowMores(d.rows, d.folders)}
      total={d.total}
      empty="You have not starred any documents."
      pathBase="/starred/"
    />
  );
}
