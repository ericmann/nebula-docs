// The folder page body: breadcrumb, subfolders, its documents, and the owner's folder controls. The bound forms come
// from the page (sp/app/forms.tsx): this fragment imports sp/lib/ only.
import type { RailProps } from "./rail";
import { LibraryShell } from "./shell";
import { DocTable } from "./docTable";
import type { DocRowItem } from "./docRow";
import { ImportButton } from "./homeView";

export type Crumb = { id: number; name: string };
export type SubFolder = { id: number; name: string };

// create and manage: the bound "New folder" form and the owner's rename, move and trash panel.
function FolderControls(props: { id: number; canManage: boolean; error: string; canImport?: boolean; create: JSX.Element; manage: JSX.Element | null }) {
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
        {props.create}
      </details>
      {props.canManage ? (
        <details className="new-folder">
          <summary className="button">Folder</summary>
          {props.manage}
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
  mores: JSX.Element[];
  total: number;
  error: string;
  sharing?: JSX.Element;
  canImport?: boolean;
  create: JSX.Element;
  manage: JSX.Element | null;
}) {
  return (
    <LibraryShell
      rail={props.rail}
      title={props.name}
      actions={<FolderControls id={props.id} canManage={props.canManage} error={props.error} canImport={props.canImport} create={props.create} manage={props.manage} />}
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
        <DocTable label="Documents" rows={props.rows} mores={props.mores} total={props.total} page={1} pages={1} pathBase={"/folder/" + String(props.id) + "/"} empty={props.subfolders.length === 0 ? "This folder is empty." : "No documents in this folder yet."} />
        {props.sharing ? props.sharing : null}
      </div>
    </LibraryShell>
  );
}
