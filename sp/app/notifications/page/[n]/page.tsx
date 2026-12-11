// /notifications/page/[n]/ (n >= 2): later pages of the notification list. Pages cannot read a query string, so the
// page number is a path segment (docs/SPEC.md 6.3).
import type { PageProps } from "spacepress/app";
import { notFound, redirect } from "spacepress/app";
import { visitor } from "../../../../platform/actor";
import { NotificationList } from "../../../../components/notificationList";
import { notificationsData } from "../../load";

export const access = "authenticated";
export const metadata = { title: "Notifications" };

export default async function NotificationsPaged(props: PageProps) {
  const v = await visitor(props);
  if (v.kind !== "ok") redirect("/");
  const n = Number(props.params.n);
  if (!Number.isInteger(n)) notFound();
  if (n < 2) notFound();
  const d = await notificationsData(props, n);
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
