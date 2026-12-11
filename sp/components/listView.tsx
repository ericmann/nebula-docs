import { config } from "../lib/config";
// Shared with me, Starred and Trash: the library shell with one list (docs/SPEC.md 6.3).
import { deleteDocumentForever, restoreDocument } from "../actions/documents";
import type { RailProps } from "./rail";
import { LibraryShell } from "./shell";
import { DocTable } from "./docTable";
import type { DocRowItem, FolderChoice } from "./docRow";

export function ListView(props: { rail: RailProps; title: string; rows: DocRowItem[]; folders: FolderChoice[]; total: number; empty: string; pathBase: string }) {
  return (
    <LibraryShell rail={props.rail} title={props.title} actions={<input type="text" id="title-filter" aria-label="Filter by title" placeholder="Filter by title" className="filter" />}>
      <div className="library-body" data-nebula-mount="library">
        <DocTable label={props.title} rows={props.rows} folders={props.folders} total={props.total} page={1} pages={1} pathBase={props.pathBase} empty={props.empty} />
      </div>
    </LibraryShell>
  );
}

export type TrashItem = { id: number; title: string; location: string; daysLeft: number; editedLabel: string };

function daysText(n: number): string {
  if (n === 1) return "1 day left";
  return String(n) + " days left";
}

export function TrashView(props: { rail: RailProps; rows: TrashItem[]; error: string }) {
  return (
    <LibraryShell rail={props.rail} title="Trash">
      <div className="library-body" data-nebula-mount="library">
        <p className="muted">Documents in the trash are deleted for good after the number of days shown.</p>
        {props.error ? <p role="alert">{props.error}</p> : null}
        {props.rows.length === 0 ? (
          <p className="muted empty-state">{"The trash is empty. Documents stay here for " + String(config.trash.keepDays) + " days."}</p>
        ) : (
          <div className="table-scroll">
            <table className="dense docs">
              <thead>
                <tr>
                  <th scope="col">Name</th>
                  <th scope="col">Was in</th>
                  <th scope="col">Edited</th>
                  <th scope="col">Left</th>
                  <th scope="col">
                    <span className="visually-hidden">Actions</span>
                  </th>
                </tr>
              </thead>
              <tbody>
                {props.rows.map((r) => (
                  <tr data-doc-id={String(r.id)} data-title={r.title}>
                    <td>{r.title}</td>
                    <td className="muted">{r.location}</td>
                    <td className="muted">{r.editedLabel}</td>
                    <td>{daysText(r.daysLeft)}</td>
                    <td className="row-actions">
                      <form action={restoreDocument} className="row-form">
                        <input type="hidden" name="documentId" value={String(r.id)} />
                        <button type="submit" aria-label={"Restore " + r.title}>
                          Restore
                        </button>
                      </form>
                      <details className="row-more inline">
                        <summary className="button danger" aria-label={"Delete " + r.title + " forever"}>
                          Delete forever
                        </summary>
                        <form action={deleteDocumentForever} className="stack more-panel">
                          <input type="hidden" name="documentId" value={String(r.id)} />
                          <p>Delete "{r.title}" forever? This cannot be undone.</p>
                          <button type="submit" className="danger">
                            Yes, delete forever
                          </button>
                        </form>
                      </details>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </LibraryShell>
  );
}
