// /d/[id]/ (docs/SPEC.md 6.3, 6.4; docs/spikes/README.md "Mount recipe"). The document shell over the editor's mount
// element. The body is not inlined: the bundle fetches it with doc.head. The mount element carries the server-decided
// capabilities as JSON booleans (rule 7); whether the editor is read-only follows from caps.edit and the lock the
// bundle reads with doc.head. An unknown id or a forbidden read renders the 404 page.
import type { PageProps } from "spacepress/app";
import { notFound, redirect } from "spacepress/app";
import { accessLabel, grantsAccess } from "../../../lib/policy";
import { optionalActor } from "../../../platform/actor";
import { nowMs } from "../../../platform/clock";
import * as documents from "../../../data/documents";
import type { DocMeta } from "../../../data/documents";
import type { Access } from "../../../lib/types";
import * as grants from "../../../data/grants";
import type { AccessRow } from "../../../data/grants";
import * as org from "../../../data/org";
import * as stars from "../../../data/stars";
import { docLockHeartbeat } from "../../../actions/bodies";
import { DocumentShell } from "../../../components/shell";
import type { SharingPanel } from "../../../components/topbar";

export const access = "authenticated";
export const metadata = {
  title: "Document",
  scripts: [{ src: "/nebula/nebula-editor.js", strategy: "defer" }],
  links: [{ rel: "stylesheet", href: "/nebula/nebula-editor.css" }],
};

// What the bar's Share panel says. The owner sees everyone with access; anyone else sees the owner and what they
// themselves may do, because who else can open a document is the owner's to know (doc.share).
async function sharingFor(meta: DocMeta, actorId: number, canShare: boolean, rows: AccessRow[], generalAccess: Access): Promise<SharingPanel> {
  if (!canShare) {
    let may = "You can view it.";
    if (meta.caps.comment) may = "You can comment on it.";
    if (meta.caps.edit) may = "You can edit it.";
    return {
      summary: "Owned by " + meta.ownerName,
      canShare: false,
      general: "",
      generalLabel: "",
      people: [],
      note: meta.ownerName + " owns this document. " + may + " Only the owner can change who has access.",
    };
  }
  const o = await org.find();
  const orgName = o ? o.name : "your organization";
  const people: { name: string; role: string }[] = [];
  let others = 0;
  for (const r of rows) {
    if (r.memberId === actorId) {
      people.push({ name: r.name + " (you)", role: r.roleLabel });
    } else {
      people.push({ name: r.name, role: r.roleLabel });
      others = others + 1;
    }
  }
  const everyone = grantsAccess(generalAccess);
  let summary = "Only you";
  if (others === 1) summary = "You and 1 other person";
  if (others > 1) summary = "You and " + String(others) + " other people";
  if (everyone) summary = "Everyone at " + orgName;
  let note = "";
  if (others === 0) note = "Nobody else has been added yet.";
  return {
    summary: summary,
    canShare: true,
    general: "Everyone at " + orgName,
    generalLabel: accessLabel(generalAccess),
    people: people,
    note: note,
  };
}

export default async function DocumentPage(props: PageProps) {
  const actor = await optionalActor(props);
  if (actor === null) redirect("/");
  const id = Number(props.params.id);
  if (!Number.isInteger(id)) notFound();
  if (id < 1) notFound();
  const now = nowMs();
  let meta: DocMeta | null = null;
  try {
    meta = await documents.meta(actor, id, now);
  } catch (e) {
    notFound();
  }
  if (meta === null) notFound();
  if (meta.trashed) notFound();
  await stars.recordOpen(actor, id, now);
  let rows: AccessRow[] = [];
  let generalAccess: Access = "none";
  let canShare = meta.caps.share;
  if (canShare) {
    try {
      rows = await grants.listAccess(actor, id, now);
      const row = await documents.getRow(id);
      if (row !== null) generalAccess = row.generalAccess;
    } catch (e) {
      canShare = false;
    }
  }
  const sharing = await sharingFor(meta, actor.memberId, canShare, rows, generalAccess);
  const crumbs: string[] = [];
  for (const c of meta.crumbs) crumbs.push(c.name);
  return (
    <DocumentShell bar={{ title: meta.title, crumbs: crumbs, docId: meta.id, showHistory: meta.caps.history, showShare: meta.caps.share, sharing: sharing }}>
      <div className="editor-host">
        <form action={docLockHeartbeat} data-nebula-nonce="1" hidden>
          <button type="submit">Keep editing</button>
        </form>
        <div
          id="nebula-root"
          className="editor-root"
          data-nebula-mount="editor"
          data-doc-id={String(meta.id)}
          data-caps={JSON.stringify(meta.caps)}
          data-title={meta.title}
        ></div>
      </div>
    </DocumentShell>
  );
}
