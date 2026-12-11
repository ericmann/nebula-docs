// The admin page's counts and document recovery (docs/SPEC.md 6.3; docs/TDD.md AD-9 "admins recover, they do not
// read"; docs/mock/Admin.dc.html for content, the library shell look). Nothing here links to a document or shows text
// from one. Text only, no HTML strings (rule 11).
import { adminRestoreDocument, adminTransferDocument } from "../actions/documents";
import { editedLabel } from "./when";

export type CountsData = {
  people: { total: number; members: number; guests: number; pending: number };
  documents: { total: number; trashed: number };
  storage: { totalBytes: number; textBytes: number; imageBytes: number };
  activity: { days: number; saves: number; conflicts: number };
};

export type RecoveryItem = { id: number; title: string; ownerName: string; updatedAt: number; trashedAt: number | null; daysLeft: number };

export type OwnerChoice = { id: number; name: string };

const DOT = " · ";

// 1204 -> "1,204".
function grouped(n: number): string {
  const digits = String(Math.floor(n));
  let out = "";
  for (let i = 0; i < digits.length; i++) {
    const fromEnd = digits.length - i;
    out = out + digits.slice(i, i + 1);
    if (fromEnd > 1 && fromEnd % 3 === 1) out = out + ",";
  }
  return out;
}

function plural(n: number, one: string, many: string): string {
  if (n === 1) return "1 " + one;
  return grouped(n) + " " + many;
}

// Decimal megabytes: "38 MB", "6.2 MB", "0.4 MB"; zero is "0 MB".
export function megabytes(bytes: number): string {
  const mb = bytes / 1000000;
  if (mb === 0) return "0 MB";
  if (mb >= 10) return grouped(Math.round(mb)) + " MB";
  const tenths = Math.round(mb * 10) / 10;
  if (tenths === 0) return "0.1 MB";
  return String(tenths) + " MB";
}

function CountBlock(props: { label: string; value: string; note: string }) {
  return (
    <div className="count-block">
      <div className="muted small">{props.label}</div>
      <div className="count-value">{props.value}</div>
      <div className="muted small">{props.note}</div>
    </div>
  );
}

export function Counts(props: { counts: CountsData }) {
  const c = props.counts;
  const days = c.activity.days === 1 ? "Saves, last day" : "Saves, last " + String(c.activity.days) + " days";
  return (
    <section aria-label="Counts" className="counts">
      <CountBlock
        label="People"
        value={grouped(c.people.total)}
        note={plural(c.people.members, "member", "members") + ", " + plural(c.people.guests, "guest", "guests") + ", " + grouped(c.people.pending) + " pending"}
      />
      <CountBlock label="Documents" value={grouped(c.documents.total)} note={grouped(c.documents.trashed) + " in the trash"} />
      <CountBlock label="Storage" value={megabytes(c.storage.totalBytes)} note={"Text " + megabytes(c.storage.textBytes) + ", images " + megabytes(c.storage.imageBytes)} />
      <CountBlock label={days} value={grouped(c.activity.saves)} note={plural(c.activity.conflicts, "conflict", "conflicts")} />
    </section>
  );
}

// "on Dec 5", "today", "yesterday".
function onDay(atSec: number, nowMs: number): string {
  const label = editedLabel(atSec, nowMs);
  if (label === "Today") return "today";
  if (label === "Yesterday") return "yesterday";
  if (label === "") return "";
  return "on " + label;
}

function lastEdited(atSec: number, nowMs: number): string {
  const label = editedLabel(atSec, nowMs);
  if (label === "Today") return "last edited today";
  if (label === "Yesterday") return "last edited yesterday";
  if (label === "") return "never edited";
  return "last edited " + label;
}

function daysLeftText(n: number): string {
  if (n === 1) return "1 day left";
  return String(n) + " days left";
}

function detailOf(item: RecoveryItem, nowMs: number): string {
  if (item.trashedAt !== null) {
    const when = onDay(item.trashedAt, nowMs);
    return "In the trash, deleted by " + item.ownerName + (when === "" ? "" : " " + when) + DOT + daysLeftText(item.daysLeft);
  }
  return "Owner: " + item.ownerName + " (deactivated)" + DOT + lastEdited(item.updatedAt, nowMs);
}

export function Recovery(props: { orphaned: RecoveryItem[]; trashed: RecoveryItem[]; owners: OwnerChoice[]; nowMs: number; message: string; error: string }) {
  const empty = props.orphaned.length === 0 && props.trashed.length === 0;
  return (
    <section aria-label="Document recovery" className="section recovery">
      <h2 className="section-title">Document recovery</h2>
      <p className="muted">Admins see titles and owners, never the text. Transferring or restoring a document is recorded in the audit log.</p>
      {props.message !== "" ? (
        <p role="status" className="notice">
          {props.message}
        </p>
      ) : null}
      {props.error !== "" ? (
        <p role="alert" className="error-text">
          {props.error}
        </p>
      ) : null}
      {empty ? <p className="muted empty-state">No document needs recovery: no deactivated person owns one, and the trash is empty.</p> : null}
      <ul className="recovery-list">
        {props.orphaned.map((d) => (
          <li className="recovery-row" data-doc-id={String(d.id)}>
            <div>
              <strong>{d.title}</strong>
              <div className="muted small">{detailOf(d, props.nowMs)}</div>
            </div>
            <form action={adminTransferDocument} className="row-form">
              <input type="hidden" name="documentId" value={String(d.id)} />
              <select name="memberId" required defaultValue="" aria-label={"New owner of " + d.title}>
                <option value="">Choose a member</option>
                {props.owners.map((o) => (
                  <option value={String(o.id)}>{o.name}</option>
                ))}
              </select>
              <button type="submit" aria-label={"Transfer ownership of " + d.title}>
                Transfer ownership
              </button>
            </form>
          </li>
        ))}
        {props.trashed.map((d) => (
          <li className="recovery-row" data-doc-id={String(d.id)}>
            <div>
              <strong>{d.title}</strong>
              <div className="muted small">{detailOf(d, props.nowMs)}</div>
            </div>
            <form action={adminRestoreDocument} className="row-form">
              <input type="hidden" name="documentId" value={String(d.id)} />
              <button type="submit" aria-label={"Restore " + d.title}>
                Restore
              </button>
            </form>
          </li>
        ))}
      </ul>
    </section>
  );
}
