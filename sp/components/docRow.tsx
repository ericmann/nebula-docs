// One row of the "All documents" table (docs/mock/Main.dc.html), with a script-free "More" disclosure.
import { config } from "../lib/config";
import { moveDocument, renameDocument, starDocument, trashDocument, unstarDocument } from "../actions/documents";

export type DocRowItem = {
  id: number;
  title: string;
  location: string;
  ownerName: string;
  access: string;
  openThreads: number;
  edited: string;
  starred: boolean;
  canEdit: boolean;
  canTrash: boolean;
};

export type FolderChoice = { id: number; label: string };

function DocIcon() {
  return (
    <svg aria-hidden="true" width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5">
      <path d="M4 1.5h5l3 3v10H4z" />
      <path d="M9 1.5v3h3" />
    </svg>
  );
}

export function DocRow(props: { doc: DocRowItem; folders: FolderChoice[] }) {
  const d = props.doc;
  const id = String(d.id);
  return (
    <tr data-doc-id={id} data-title={d.title}>
      <td className="nowrap">
        <a href={"/d/" + id + "/"} className="doc-link">
          <span className="muted icon">
            <DocIcon />
          </span>
          {d.title}
          {d.starred ? <span className="muted"> (starred)</span> : null}
        </a>
      </td>
      <td className="muted">{d.location}</td>
      <td>{d.ownerName}</td>
      <td>{d.access}</td>
      <td className="muted">{d.openThreads > 0 ? String(d.openThreads) + " open" : ""}</td>
      <td className="muted nowrap">{d.edited}</td>
      <td className="row-more">
        <details>
          <summary aria-label={"More actions for " + d.title}>More</summary>
          <div className="more-panel">
            {d.canEdit ? (
              <form action={renameDocument} className="stack">
                <input type="hidden" name="documentId" value={id} />
                <label>
                  Rename
                  <input type="text" name="title" defaultValue={d.title} maxLength={config.limits.titleMax} />
                </label>
                <button type="submit" aria-label={"Rename " + d.title}>
                  Rename
                </button>
              </form>
            ) : null}
            {d.canTrash ? (
              <form action={moveDocument} className="stack">
                <input type="hidden" name="documentId" value={id} />
                <label>
                  Move to folder
                  <select name="folderId" defaultValue="0">
                    <option value="0">Home (no folder)</option>
                    {props.folders.map((f) => (
                      <option value={String(f.id)}>{f.label}</option>
                    ))}
                  </select>
                </label>
                <button type="submit" aria-label={"Move " + d.title}>
                  Move
                </button>
              </form>
            ) : null}
            {d.starred ? (
              <form action={unstarDocument}>
                <input type="hidden" name="documentId" value={id} />
                <button type="submit" aria-label={"Unstar " + d.title}>
                  Unstar
                </button>
              </form>
            ) : (
              <form action={starDocument}>
                <input type="hidden" name="documentId" value={id} />
                <button type="submit" aria-label={"Star " + d.title}>
                  Star
                </button>
              </form>
            )}
            {d.canTrash ? (
              <form action={trashDocument}>
                <input type="hidden" name="documentId" value={id} />
                <button type="submit" className="danger" aria-label={"Move " + d.title + " to trash"}>
                  Move to trash
                </button>
              </form>
            ) : null}
          </div>
        </details>
      </td>
    </tr>
  );
}
