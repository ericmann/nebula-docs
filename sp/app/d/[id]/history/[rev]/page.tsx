// /d/[id]/history/[rev]/ (docs/SPEC.md 6.3: doc.history, otherwise the 404 page). The version list with this
// version selected: its name, Rename, Make a copy, Restore this version, and its read-only preview.
import type { PageProps } from "spacepress/app";
import { notFound, redirect, useFormState } from "spacepress/app";
import { copyVersion, nameVersion, restoreVersion } from "../../../../../actions/snapshots";
import { optionalActor } from "../../../../../platform/actor";
import { nowMs } from "../../../../../platform/clock";
import * as bodies from "../../../../../data/bodies";
import type { DocMeta } from "../../../../../data/documents";
import * as documents from "../../../../../data/documents";
import * as snapshots from "../../../../../data/snapshots";
import type { VersionRow } from "../../../../../lib/types";
import { versionCopyForm, versionNameForm, versionNonceForm, versionRestoreForm } from "../../../../forms";
import { HistoryPage } from "../../../../../components/versionList";

export const access = "authenticated";
export const metadata = {
  title: "Version history",
  scripts: [{ src: "/nebula/nebula-editor.js", strategy: "defer" }],
  links: [{ rel: "stylesheet", href: "/nebula/nebula-editor.css" }],
};

const ERRORS: Record<string, string> = {
  locked: "Someone else is editing this document, so it cannot be restored right now.",
  forbidden: "You cannot do that with this document.",
  not_found: "That version no longer exists.",
};

function errorText(message: string, code: string): string {
  return ERRORS[code] ?? (message !== "" ? message : "That did not work. Try again.");
}

export default async function HistoryVersion(props: PageProps) {
  const name = useFormState(nameVersion);
  const restore = useFormState(restoreVersion);
  const copy = useFormState(copyVersion);
  const actor = await optionalActor(props);
  if (actor === null) redirect("/");
  const id = Number(props.params.id);
  if (!Number.isInteger(id) || id < 1) notFound();
  const now = nowMs();
  let meta: DocMeta | null = null;
  try {
    meta = await documents.meta(actor, id, now);
  } catch (e) {
    notFound();
  }
  if (meta === null || meta.trashed || !meta.caps.history) notFound();
  const rev = Number(props.params.rev);
  if (!Number.isInteger(rev) || rev < 1) notFound();
  const versions: VersionRow[] = await snapshots.list(actor, id, 1, now);
  // The selected version may sit on a later page of the list: look further until it is found.
  let selected: VersionRow | undefined = undefined;
  let page = 1;
  let rows: VersionRow[] = versions;
  while (selected === undefined && rows.length > 0) {
    for (const v of rows) {
      if (selected === undefined && v.rev === rev) selected = v;
    }
    if (selected !== undefined) break;
    page = page + 1;
    rows = await snapshots.list(actor, id, page, now);
  }
  if (selected === undefined) notFound();
  const row = await documents.getRow(id);
  let lockedBy = "";
  if (row !== null) {
    const lock = await bodies.lockViewOf(actor, row, now);
    if (lock.state === "held") lockedBy = lock.holderName !== "" ? lock.holderName : "Someone";
  }
  let message = "";
  let copyHref = "";
  if (name.result) message = "The version was named.";
  if (restore.result) message = "The version was restored as the current version.";
  if (copy.result) {
    message = "A copy was made.";
    copyHref = "/d/" + String(copy.result.id) + "/";
  }
  let error = "";
  if (name.error) error = errorText(name.error.message, "");
  if (restore.error) error = errorText(restore.error.message, restore.error.message === "locked" ? "locked" : "");
  if (copy.error) error = errorText(copy.error.message, "");
  return (
    <HistoryPage
      docId={id}
      title={meta.title}
      versions={versions}
      selected={selected}
      nowMs={now}
      canRestore={meta.caps.edit}
      lockedBy={lockedBy}
      message={message}
      error={error}
      copyHref={copyHref}
      copyForm={versionCopyForm(id, selected)}
      restoreForm={versionRestoreForm(id, selected)}
      nameForm={versionNameForm(id, selected)}
      nonceForm={versionNonceForm()}
    />
  );
}
