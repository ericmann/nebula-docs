import type { PageProps } from "spacepress/app";
import { redirect, useFormState } from "spacepress/app";
import { visitor } from "../../platform/actor";
import { createFolder } from "../../actions/folders";
import { HomeView } from "../../components/homeView";
import { homeData } from "./load";

export const access = "authenticated";
export const metadata = {
  title: "Home",
  scripts: [{ src: "/nebula/nebula-editor.js", strategy: "defer" }],
  links: [{ rel: "stylesheet", href: "/nebula/nebula-editor.css" }],
};

export default async function HomePage(props: PageProps) {
  const folder = useFormState(createFolder);
  const v = await visitor(props);
  if (v.kind !== "ok") redirect("/");
  const d = await homeData(props, 1);
  if (d === null) redirect("/");
  const r = d.rail;
  return (
    <HomeView
      rail={{ active: "home", orgName: r.orgName, isAdmin: r.isAdmin, folders: r.folders, sharedCount: r.sharedCount, trashCount: r.trashCount, unreadCount: r.unreadCount }}
      rows={d.rows}
      folders={d.folders}
      recent={d.recent}
      total={d.total}
      page={d.page}
      pages={d.pages}
      folderError={folder.error ? folder.error.message : ""}
      notice={folder.result ? "Folder created." : ""}
    />
  );
}
