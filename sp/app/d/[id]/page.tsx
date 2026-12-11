// /d/[id]/ (docs/SPEC.md 6.3, 6.4; docs/spikes/README.md "Mount recipe"). The document shell over the editor's mount
// element. The body is not inlined: the bundle fetches it with doc.head. The mount element carries the server-decided
// capabilities as JSON booleans (rule 7); whether the editor is read-only follows from caps.edit and the lock the
// bundle reads with doc.head. An unknown id or a forbidden read renders the 404 page.
import type { PageProps } from "spacepress/app";
import { notFound, redirect } from "spacepress/app";
import { optionalActor } from "../../../platform/actor";
import { nowMs } from "../../../platform/clock";
import * as documents from "../../../data/documents";
import type { DocMeta } from "../../../data/documents";
import * as stars from "../../../data/stars";
import { docLockHeartbeat } from "../../../actions/bodies";
import { DocumentShell } from "../../../components/shell";

export const access = "authenticated";
export const metadata = {
  title: "Document",
  scripts: [{ src: "/nebula/nebula-editor.js", strategy: "defer" }],
  links: [{ rel: "stylesheet", href: "/nebula/nebula-editor.css" }],
};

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
  const crumbs: string[] = [];
  for (const c of meta.crumbs) crumbs.push(c.name);
  return (
    <DocumentShell bar={{ title: meta.title, crumbs: crumbs, docId: meta.id, showHistory: meta.caps.history, showShare: meta.caps.share }}>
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
