import type { PageProps } from "spacepress/app";
import { notFound, redirect } from "spacepress/app";
import { NotFound } from "../../../lib/errors";
import { optionalActor } from "../../../platform/actor";
import { nowMs } from "../../../platform/clock";
import * as documents from "../../../data/documents";
import type { DocMeta } from "../../../data/documents";
import * as stars from "../../../data/stars";
import { DocumentShell } from "../../../components/shell";

export const access = "authenticated";
export const metadata = { title: "Document" };

export default async function DocumentPage(props: PageProps) {
  const actor = await optionalActor(props);
  if (actor === null) redirect("/");
  const id = Number(props.params.id);
  if (!Number.isInteger(id)) notFound();
  const now = nowMs();
  let meta: DocMeta | null = null;
  try {
    meta = await documents.meta(actor, id, now);
  } catch (e) {
    if (e instanceof NotFound) notFound();
    notFound();
  }
  if (meta === null) notFound();
  if (meta.trashed) notFound();
  await stars.recordOpen(actor, id, now);
  const crumbs: string[] = [];
  for (const c of meta.crumbs) crumbs.push(c.name);
  return (
    <DocumentShell bar={{ title: meta.title, crumbs: crumbs, docId: meta.id, showHistory: meta.caps.history, showShare: meta.caps.share }}>
      <div className="document-column">
        <p className="muted">The editor arrives in the next phase.</p>
      </div>
    </DocumentShell>
  );
}
