// /notifications/ and its later pages (docs/SPEC.md 6.3, 6.6 "Notifications"): the library shell with one list. Each
// row links to /notifications/<id>/, which marks it read and goes to its document or folder. Unread rows carry the
// word "New", never color alone. Text only, no HTML strings (rule 11).
import type { RailProps } from "./rail";
import { LibraryShell } from "./shell";
import { whenLabel } from "./versionList";

export type NotificationItem = { id: number; sentence: string; read: boolean; createdAt: number };

export function NotificationList(props: { rail: RailProps; rows: NotificationItem[]; page: number; pages: number; total: number; nowMs: number }) {
  const prev = props.page === 2 ? "/notifications/" : "/notifications/page/" + String(props.page - 1) + "/";
  return (
    <LibraryShell rail={props.rail} title="Notifications">
      <div className="library-body">
        {props.rows.length === 0 ? (
          <p className="muted empty-state">No notifications yet. You will see them here when someone shares with you, comments on your documents, or replies to you.</p>
        ) : (
          <ul className="notification-list" aria-label="Notifications">
            {props.rows.map((n) => (
              <li data-notification-id={String(n.id)} className={n.read ? "notification" : "notification unread"}>
                <a href={"/notifications/" + String(n.id) + "/"} className="notification-link">
                  {n.read ? null : <span className="notification-new">New</span>}
                  <span className="notification-sentence">{n.sentence}</span>
                  <span className="muted small notification-time">{whenLabel(n.createdAt, props.nowMs)}</span>
                </a>
              </li>
            ))}
          </ul>
        )}
        {props.pages > 1 ? (
          <nav aria-label="Pages" className="pager">
            {props.page > 1 ? <a href={prev}>Previous</a> : <span></span>}
            <span className="muted">
              Page {String(props.page)} of {String(props.pages)}
            </span>
            {props.page < props.pages ? <a href={"/notifications/page/" + String(props.page + 1) + "/"}>Next</a> : <span></span>}
          </nav>
        ) : null}
      </div>
    </LibraryShell>
  );
}
