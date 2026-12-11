import type { PageProps } from "spacepress/app";
import { notFound, redirect, useFormState } from "spacepress/app";
import { visitor } from "../../../platform/actor";
import { moveFolder, renameFolder, trashFolder } from "../../../actions/folders";
import { FolderView } from "../../../components/folderView";
import { folderData } from "./load";

export const access = "authenticated";
export const metadata = {
  title: "Folder",
  scripts: [{ src: "/nebula/nebula-editor.js", strategy: "defer" }],
  links: [{ rel: "stylesheet", href: "/nebula/nebula-editor.css" }],
};

const MESSAGES: Record<string, string> = {
  loop: "A folder cannot move into itself or one of its own folders.",
  too_deep: "Folders can be nested only so deep.",
  missing_parent: "That folder no longer exists.",
  empty: "Enter a name.",
  too_long: "That name is too long.",
};

function text(message: string): string {
  const out: string[] = [];
  for (const code of message.split(",")) {
    const t = MESSAGES[code.trim()];
    if (t) out.push(t);
  }
  if (out.length === 0) return message;
  return out.join(" ");
}

export default async function FolderPage(props: PageProps) {
  const rename = useFormState(renameFolder);
  const move = useFormState(moveFolder);
  const trash = useFormState(trashFolder);
  if (trash.result) redirect("/home/");
  const v = await visitor(props);
  if (v.kind !== "ok") redirect("/");
  const id = Number(props.params.id);
  if (!Number.isInteger(id)) notFound();
  const d = await folderData(props, id);
  if (d === null) notFound();
  let error = "";
  if (rename.error) error = text(rename.error.message);
  if (move.error) error = text(move.error.message);
  const r = d.rail;
  const children: { id: number; name: string }[] = [];
  for (const c of d.children) children.push({ id: c.id, name: c.name });
  return (
    <FolderView
      rail={{ active: "folder:" + String(id), orgName: r.orgName, isAdmin: r.isAdmin, folders: r.folders, sharedCount: r.sharedCount, trashCount: r.trashCount, unreadCount: r.unreadCount }}
      id={id}
      name={d.folder.name}
      crumbs={d.folder.crumbs.slice(0, d.folder.crumbs.length - 1)}
      canManage={d.folder.canManage}
      subfolders={children}
      rows={d.rows}
      folders={d.folders}
      total={d.total}
      error={error}
    />
  );
}
