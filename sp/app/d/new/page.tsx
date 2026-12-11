import type { PageProps } from "spacepress/app";
import { notFound, redirect } from "spacepress/app";
import { Forbidden, NotFound } from "../../../lib/errors";
import { optionalActor } from "../../../platform/actor";
import { nowMs } from "../../../platform/clock";
import * as documents from "../../../data/documents";

export const access = "authenticated";
export const metadata = { title: "New document" };

// Creates an untitled document in no folder and redirects to it (a redirect works from a page, not a mutation).
export default async function NewDocument(props: PageProps) {
  const actor = await optionalActor(props);
  if (actor === null) redirect("/");
  let id = 0;
  try {
    const made = await documents.create(actor, "", null, nowMs());
    id = made.id;
  } catch (e) {
    if (e instanceof Forbidden) notFound();
    if (e instanceof NotFound) notFound();
    throw new NotFound("document");
  }
  redirect("/d/" + String(id) + "/");
  return <h1>New document</h1>;
}
