// /notifications/ (docs/SPEC.md 6.3: active members): the actor's own notifications, newest first.
import type { PageProps } from "spacepress/app";
import { notFound, redirect } from "spacepress/app";
import { visitor } from "../../platform/actor";
import { NotificationList } from "../../components/notificationList";
import { notificationsData } from "./load";

export const access = "authenticated";
export const metadata = { title: "Notifications" };

export default async function NotificationsPage(props: PageProps) {
  const v = await visitor(props);
  if (v.kind !== "ok") redirect("/");
  const d = await notificationsData(props, 1);
  if (d === null) notFound();
  const r = d.rail;
  return (
    <NotificationList
      rail={{ active: "notifications", orgName: r.orgName, isAdmin: r.isAdmin, folders: r.folders, sharedCount: r.sharedCount, trashCount: r.trashCount, unreadCount: r.unreadCount }}
      rows={d.rows}
      page={d.page}
      pages={d.pages}
      total={d.total}
      nowMs={d.nowMs}
    />
  );
}
