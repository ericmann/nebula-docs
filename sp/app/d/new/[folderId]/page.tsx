import type { PageProps } from "spacepress/app";
import { notFound, redirect } from "spacepress/app";
import { Forbidden, NotFound } from "../../../../lib/errors";
import { optionalActor } from "../../../../platform/actor";
import { nowMs } from "../../../../platform/clock";
import * as documents from "../../../../data/documents";

export const access = "authenticated";
export const metadata = { title: "New document" };

// Creates an untitled document in the folder and redirects to it.
export default async function NewDocumentInFolder(props: PageProps) {
  const actor = await optionalActor(props);
  if (actor === null) redirect("/");
  const folderId = Number(props.params.folderId);
  if (!Number.isInteger(folderId)) notFound();
  let id = 0;
  try {
    const made = await documents.create(actor, "", folderId, nowMs());
    id = made.id;
  } catch (e) {
    if (e instanceof Forbidden) notFound();
    if (e instanceof NotFound) notFound();
    throw new NotFound("document");
  }
  redirect("/d/" + String(id) + "/");
  return <h1>New document</h1>;
}
