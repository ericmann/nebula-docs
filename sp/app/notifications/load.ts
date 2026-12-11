// Data for /notifications/ and /notifications/page/[n]/. null means the 404 page (signed out, or a page past the end).
import { optionalActor, type HasUser } from "../../platform/actor";
import { nowMs } from "../../platform/clock";
import * as notifications from "../../data/notifications";
import { railData, type RailData } from "../../data/shell";
import type { NotificationItem } from "../../components/notificationList";

export type NotificationsData = { rail: RailData; rows: NotificationItem[]; page: number; pages: number; total: number; nowMs: number };

export async function notificationsData(ctx: HasUser, page: number): Promise<NotificationsData | null> {
  const actor = await optionalActor(ctx);
  if (actor === null) return null;
  const now = nowMs();
  const list = await notifications.list(actor, page, now);
  if (page > list.pages) return null;
  const rows: NotificationItem[] = [];
  for (const r of list.rows) rows.push({ id: r.id, sentence: r.sentence, read: r.read, createdAt: r.createdAt });
  return { rail: await railData(actor, now), rows: rows, page: list.page, pages: list.pages, total: list.total, nowMs: now };
}
