import type { PageProps } from "spacepress/app";
import { redirect, useFormState } from "spacepress/app";
import { visitor } from "../../platform/actor";
import { deleteDocumentForever, restoreDocument } from "../../actions/documents";
import { trashDeleteForms, trashRestoreForms } from "../forms";
import { TrashView } from "../../components/listView";
import { trashData } from "../shared/load";

export const access = "authenticated";
export const metadata = {
  title: "Trash",
  scripts: [{ src: "/nebula/nebula-editor.js", strategy: "defer" }],
  links: [{ rel: "stylesheet", href: "/nebula/nebula-editor.css" }],
};

export default async function TrashPage(props: PageProps) {
  const restore = useFormState(restoreDocument);
  const remove = useFormState(deleteDocumentForever);
  const v = await visitor(props);
  if (v.kind !== "ok") redirect("/");
  const d = await trashData(props);
  if (d === null) redirect("/");
  let error = "";
  if (restore.error) error = restore.error.message;
  if (remove.error) error = remove.error.message;
  const r = d.rail;
  return (
    <TrashView
      rail={{ active: "trash", orgName: r.orgName, isAdmin: r.isAdmin, folders: r.folders, sharedCount: r.sharedCount, trashCount: r.trashCount, unreadCount: r.unreadCount }}
      rows={d.rows}
      error={error}
      restores={trashRestoreForms(d.rows)}
      deletes={trashDeleteForms(d.rows)}
    />
  );
}
