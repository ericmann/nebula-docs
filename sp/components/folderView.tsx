// The folder page body: breadcrumb, subfolders, its documents, and the owner's folder controls.
import { config } from "../lib/config";
import { createFolder, moveFolder, renameFolder, trashFolder } from "../actions/folders";
import type { RailProps } from "./rail";
import { LibraryShell } from "./shell";
import { DocTable } from "./docTable";
import type { DocRowItem, FolderChoice } from "./docRow";
import { ImportButton } from "./homeView";

export type Crumb = { id: number; name: string };
export type SubFolder = { id: number; name: string };

function FolderControls(props: { id: number; name: string; canManage: boolean; choices: FolderChoice[]; error: string; canImport?: boolean }) {
  const id = String(props.id);
  return (
    <div className="library-actions">
      <input type="text" id="title-filter" aria-label="Filter by title" placeholder="Filter by title" className="filter" />
      <a href={"/d/new/" + id + "/"} className="button primary">
        New document
      </a>
      {props.canImport === true ? <ImportButton folderId={props.id} /> : null}
      <details className="new-folder">
        <summary className="button">New folder</summary>
        <form action={createFolder} className="stack more-panel">
          <input type="hidden" name="parentId" value={id} />
          <label>
            Folder name
            <input type="text" name="name" required maxLength={config.limits.titleMax} />
          </label>
          <button type="submit">Create folder</button>
        </form>
      </details>
      {props.canManage ? (
        <details className="new-folder">
          <summary className="button">Folder</summary>
          <div className="more-panel">
            <form action={renameFolder} className="stack">
              <input type="hidden" name="folderId" value={id} />
              <label>
                Rename
                <input type="text" name="name" defaultValue={props.name} maxLength={config.limits.titleMax} />
              </label>
              <button type="submit">Rename</button>
            </form>
            <form action={moveFolder} className="stack">
              <input type="hidden" name="folderId" value={id} />
              <label>
                Move into
                <select name="parentId" defaultValue="0">
                  <option value="0">Top level</option>
                  {props.choices.map((c) => (
                    <option value={String(c.id)}>{c.label}</option>
                  ))}
                </select>
              </label>
              <button type="submit">Move</button>
            </form>
            <form action={trashFolder}>
              <input type="hidden" name="folderId" value={id} />
              <button type="submit" className="danger">
                Move to trash
              </button>
            </form>
          </div>
        </details>
      ) : null}
      {props.error ? <p role="alert">{props.error}</p> : null}
    </div>
  );
}

export function FolderView(props: {
  rail: RailProps;
  id: number;
  name: string;
  crumbs: Crumb[];
  canManage: boolean;
  subfolders: SubFolder[];
  rows: DocRowItem[];
  folders: FolderChoice[];
  total: number;
  error: string;
  sharing?: JSX.Element;
  canImport?: boolean;
}) {
  return (
    <LibraryShell
      rail={props.rail}
      title={props.name}
      actions={<FolderControls id={props.id} name={props.name} canManage={props.canManage} choices={props.folders} error={props.error} canImport={props.canImport} />}
    >
      <div className="library-body" data-nebula-mount="library">
        <nav aria-label="Breadcrumb" className="muted">
          <a href="/home/">Home</a>
          {props.crumbs.map((c) => (
            <span>
              {" / "}
              <a href={"/folder/" + String(c.id) + "/"}>{c.name}</a>
            </span>
          ))}
        </nav>
        {props.subfolders.length > 0 ? (
          <section aria-label="Folders" className="section">
            <h2 className="section-title">Folders</h2>
            <ul className="folder-list">
              {props.subfolders.map((f) => (
                <li>
                  <a href={"/folder/" + String(f.id) + "/"}>{f.name}</a>
                </li>
              ))}
            </ul>
          </section>
        ) : null}
        <DocTable label="Documents" rows={props.rows} folders={props.folders} total={props.total} page={1} pages={1} pathBase={"/folder/" + String(props.id) + "/"} empty={props.subfolders.length === 0 ? "This folder is empty." : "No documents in this folder yet."} />
        {props.sharing ? props.sharing : null}
      </div>
    </LibraryShell>
  );
}
