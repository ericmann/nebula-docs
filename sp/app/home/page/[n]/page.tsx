import type { PageProps } from "spacepress/app";
import { notFound, redirect, useFormState } from "spacepress/app";
import { visitor } from "../../../../platform/actor";
import { createFolder } from "../../../../actions/folders";
import { docRowMores, newFolderForm } from "../../../forms";
import { HomeView } from "../../../../components/homeView";
import { homeData } from "../../load";

export const access = "authenticated";
export const metadata = {
  title: "Home",
  scripts: [{ src: "/nebula/nebula-editor.js", strategy: "defer" }],
  links: [{ rel: "stylesheet", href: "/nebula/nebula-editor.css" }],
};

export default async function HomePaged(props: PageProps) {
  const folder = useFormState(createFolder);
  const v = await visitor(props);
  if (v.kind !== "ok") redirect("/");
  const n = Number(props.params.n);
  if (!Number.isInteger(n)) notFound();
  if (n < 2) notFound();
  const d = await homeData(props, n);
  if (d === null) notFound();
  const r = d.rail;
  return (
    <HomeView
      rail={{ active: "home", orgName: r.orgName, isAdmin: r.isAdmin, folders: r.folders, sharedCount: r.sharedCount, trashCount: r.trashCount, unreadCount: r.unreadCount }}
      rows={d.rows}
      mores={docRowMores(d.rows, d.folders)}
      recent={d.recent}
      total={d.total}
      page={d.page}
      pages={d.pages}
      notice={folder.result ? "Folder created." : ""}
      newFolder={newFolderForm(0, folder.error ? folder.error.message : "")}
    />
  );
}
