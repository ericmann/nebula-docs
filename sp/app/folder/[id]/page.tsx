import type { PageProps } from "spacepress/app";
import { notFound, redirect, useFormState } from "spacepress/app";
import { visitor } from "../../../platform/actor";
import { optionalActor } from "../../../platform/actor";
import { nowMs } from "../../../platform/clock";
import * as grants from "../../../data/grants";
import type { AccessRow } from "../../../data/grants";
import * as members from "../../../data/members";
import type { Person } from "../../../data/members";
import { can, isGuest, orgSubject } from "../../../lib/policy";
import { moveFolder, renameFolder, trashFolder } from "../../../actions/folders";
import { shareFolderRemove, shareFolderSet } from "../../../actions/grants";
import { FolderSharing, type PersonChoice } from "../../../components/accessTable";
import { accessChanges, addPersonForm, docRowMores, folderCreateForm, folderManagePanel } from "../../forms";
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
  not_active: "That person is not an active member of the organization.",
  is_owner: "That person owns this folder.",
  bad_role: "Choose a role.",
  bad_id: "Choose a person.",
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
  const shareSet = useFormState(shareFolderSet);
  const shareRemove = useFormState(shareFolderRemove);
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
  // The folder owner's sharing section (folder.share is the owner's, like folder.manage).
  let sharing: JSX.Element | undefined = undefined;
  const actor = await optionalActor(props);
  if (actor !== null && d.folder.canManage) {
    let rows: AccessRow[] = [];
    try {
      rows = await grants.listFolderAccess(actor, id, nowMs());
    } catch (e) {
      rows = [];
    }
    let people: Person[] = [];
    try {
      people = await members.listActive(actor);
    } catch (e) {
      people = [];
    }
    const listed = new Set<number>();
    listed.add(d.folder.ownerId);
    for (const row of rows) listed.add(row.memberId);
    const choices: PersonChoice[] = [];
    for (const p of people) {
      if (listed.has(p.id)) continue;
      const guest = isGuest({ memberId: p.id, orgRole: p.orgRole, status: p.status });
      choices.push({ id: p.id, label: p.displayName + (guest ? " (guest)" : " (member)") });
    }
    let shareMessage = "";
    if (shareSet.result) shareMessage = "Access saved.";
    if (shareRemove.result) shareMessage = "Access removed.";
    let shareError = "";
    if (shareSet.error) shareError = text(shareSet.error.message);
    if (shareRemove.error) shareError = text(shareRemove.error.message);
    sharing = <FolderSharing rows={rows} meId={actor.memberId} message={shareMessage} error={shareError} changes={accessChanges("folder", id, rows)} addForm={addPersonForm("folder", id, choices)} />;
  }
  const r = d.rail;
  // "Import .docx" into this folder only for an actor who can create documents (rule 7: the policy decides).
  const canImport = actor !== null && can(actor, "doc.create", orgSubject());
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
      mores={docRowMores(d.rows, d.folders)}
      total={d.total}
      error={error}
      sharing={sharing}
      canImport={canImport}
      create={folderCreateForm(id)}
      manage={d.folder.canManage ? folderManagePanel(id, d.folder.name, d.folders) : null}
    />
  );
}
