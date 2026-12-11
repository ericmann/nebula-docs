// /notifications/[id]/ (docs/SPEC.md 6.3): opening a notification marks it read and redirects to its document or
// folder. The write happens during the render, which is allowed and idempotent here (docs/spikes/README.md, "Writes
// during render": open() sets readAt only while it is unset). An unknown or another member's id is the 404 page.
import type { PageProps } from "spacepress/app";
import { notFound, redirect } from "spacepress/app";
import { optionalActor } from "../../../platform/actor";
import { nowMs } from "../../../platform/clock";
import * as notifications from "../../../data/notifications";

export const access = "authenticated";
export const metadata = { title: "Notification" };

export default async function OpenNotification(props: PageProps) {
  const actor = await optionalActor(props);
  if (actor === null) redirect("/");
  const id = Number(props.params.id);
  if (!Number.isInteger(id)) notFound();
  if (id < 1) notFound();
  let href = "";
  try {
    const opened = await notifications.open(actor, id, nowMs());
    href = opened.href;
  } catch (e) {
    notFound();
  }
  if (href === "") notFound();
  redirect(href);
  return <p>Opening the notification.</p>;
}
