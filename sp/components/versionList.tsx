// Version history (docs/SPEC.md 6.3, 6.6; docs/mock/History.dc.html for content): the document shell's bar with
// "Back to document", a centered column with the h1 "Version history", the list of versions (the selected one
// marked aria-current), the retention sentence, and the selected version's actions and read-only preview (the
// bundle's "preview" mount). Server-rendered; text only, no HTML strings (rule 11).
import { config } from "../lib/config";
import type { VersionRow } from "../lib/types";
import { copyVersion, nameVersion, restoreVersion } from "../actions/snapshots";
import { editedLabel } from "./when";

// The kind of a version as words (role and status are never shown by color alone).
const KINDS: Record<string, string> = {
  current: "Current",
  auto: "Automatic",
  named: "Named",
  pre_restore: "Before restore",
  import: "Import",
};

const NUMBER_WORDS = ["zero", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine", "ten", "eleven", "twelve"];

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

function words(n: number): string {
  return n === 1 ? "1 word" : grouped(n) + " words";
}

// "2:14 PM" in the runtime's zone (UTC), from epoch seconds, without Date (rule 3).
function clock(atSec: number): string {
  const minutesOfDay = Math.floor((atSec % 86400) / 60);
  const h24 = Math.floor(minutesOfDay / 60);
  const m = minutesOfDay % 60;
  const h12 = h24 % 12 === 0 ? 12 : h24 % 12;
  return String(h12) + ":" + String(m).padStart(2, "0") + (h24 < 12 ? " AM" : " PM");
}

export function whenLabel(atSec: number, nowMs: number): string {
  const day = editedLabel(atSec, nowMs);
  if (day === "") return "";
  return day + ", " + clock(atSec);
}

export function versionLabel(v: VersionRow): string {
  if (v.current) return "Current version (" + String(v.rev) + ")";
  if (v.label !== "") return v.label;
  return "Version " + String(v.rev);
}

export function kindLabel(v: VersionRow): string {
  return KINDS[v.kind] ?? "Automatic";
}

// "Automatic versions are saved at most every 10 minutes ..." with the numbers from config.
export function retentionSentence(): string {
  const minutes = Math.round(config.snapshot.minIntervalMs / 60000);
  const every = minutes === 1 ? "every minute" : "every " + (NUMBER_WORDS[minutes] ?? String(minutes)) + " minutes";
  const everyText = minutes > 12 ? "every " + String(minutes) + " minutes" : every;
  return (
    "Automatic versions are saved at most " +
    everyText +
    " while someone is editing, and whenever a different person saves. The newest " +
    String(config.snapshot.keepAuto) +
    " are kept. Named versions are kept until you delete them."
  );
}

export type HistoryProps = {
  docId: number;
  title: string;
  versions: VersionRow[];
  selected: VersionRow;
  nowMs: number;
  canRestore: boolean;
  lockedBy: string;
  message: string;
  error: string;
  copyHref: string;
};

export function HistoryPage(props: HistoryProps) {
  const id = String(props.docId);
  const sel = props.selected;
  const rev = String(sel.rev);
  const heading = sel.label !== "" && !sel.current ? "Version " + rev + ": “" + sel.label + "”" : versionLabel(sel);
  const named = sel.kind === "named" ? "named by " : "";
  return (
    <div className="document">
      <header className="topbar">
        <div className="topbar-left">
          <a href={"/d/" + id + "/"} className="button ghost">
            Back to document
          </a>
          <span className="muted nowrap">{props.title}</span>
        </div>
      </header>
      <div className="document-body">
        <div className="document-column history">
          <h1 className="page-title">Version history</h1>
          <section aria-label="Versions" className="history-list">
            <h2 className="section-title">Versions</h2>
            {props.versions.length <= 1 ? <p className="muted empty-state">No earlier versions yet. Versions are saved as you edit.</p> : null}
            <ul className="version-list">
              {props.versions.map((v) => (
                <li>
                  <a
                    href={"/d/" + id + "/history/" + String(v.rev) + "/"}
                    className="version-row"
                    aria-current={v.rev === sel.rev && v.current === sel.current ? "page" : undefined}
                    data-rev={String(v.rev)}
                  >
                    <span className="version-head">
                      <strong>{versionLabel(v)}</strong>
                      <span className="muted small">{kindLabel(v)}</span>
                    </span>
                    <span className="muted small">
                      {whenLabel(v.createdAt, props.nowMs)}
                      {v.authorName !== "" ? " · " + v.authorName : ""}
                      {" · " + words(v.wordCount)}
                    </span>
                  </a>
                </li>
              ))}
            </ul>
            <p className="muted small">{retentionSentence()}</p>
          </section>
          <section aria-label="Selected version" className="history-detail">
            <h2 className="section-title">{heading}</h2>
            <p className="muted small">
              {whenLabel(sel.createdAt, props.nowMs)}
              {sel.authorName !== "" ? " · " + named + sel.authorName : ""}
              {" · " + words(sel.wordCount)}
            </p>
            {props.message !== "" ? (
              <p role="status" className="notice">
                {props.message}
                {props.copyHref !== "" ? (
                  <span>
                    {" "}
                    <a href={props.copyHref}>Open the copy</a>
                  </span>
                ) : null}
              </p>
            ) : null}
            {props.error !== "" ? (
              <p role="alert" className="error-text">
                {props.error}
              </p>
            ) : null}
            <div className="history-actions">
              <form action={copyVersion}>
                <input type="hidden" name="documentId" value={id} />
                <input type="hidden" name="rev" value={rev} />
                <button type="submit" className="button">
                  Make a copy
                </button>
              </form>
              {props.canRestore && props.lockedBy === "" ? (
                <form action={restoreVersion}>
                  <input type="hidden" name="documentId" value={id} />
                  <input type="hidden" name="rev" value={rev} />
                  <button type="submit" className="button primary">
                    Restore this version
                  </button>
                </form>
              ) : null}
            </div>
            {props.canRestore && props.lockedBy !== "" ? (
              <p className="muted">{props.lockedBy + " is editing this document. Restore is available once they stop editing."}</p>
            ) : null}
            {props.canRestore ? (
              <p className="muted small">Restoring keeps everything. The current text is saved as its own version first, so you can come back to it.</p>
            ) : null}
            <form action={nameVersion} className="history-name">
              <input type="hidden" name="documentId" value={id} />
              <input type="hidden" name="rev" value={rev} />
              <label>
                Name
                <input type="text" name="label" defaultValue={sel.kind === "named" ? sel.label : ""} maxLength={config.limits.titleMax} />
              </label>
              <button type="submit" className="button">
                Rename
              </button>
            </form>
            <div className="history-preview" aria-label={"Read-only preview of version " + rev}>
              <form action={nameVersion} data-nebula-nonce="1" hidden>
                <button type="submit">Name</button>
              </form>
              <div data-nebula-mount="preview" data-doc-id={id} data-rev={rev}></div>
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}
