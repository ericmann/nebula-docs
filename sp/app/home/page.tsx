import type { PageProps } from "spacepress/app";
import { redirect, useFormState } from "spacepress/app";
import { can, orgSubject } from "../../lib/policy";
import { optionalActor, visitor } from "../../platform/actor";
import { createFolder } from "../../actions/folders";
import { docRowMores, newFolderForm } from "../forms";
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
  // "Import .docx" only for an actor who can create documents (rule 7: the policy decides).
  const actor = await optionalActor(props);
  const canImport = actor !== null && can(actor, "doc.create", orgSubject());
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
      canImport={canImport}
      newFolder={newFolderForm(0, folder.error ? folder.error.message : "")}
    />
  );
}
