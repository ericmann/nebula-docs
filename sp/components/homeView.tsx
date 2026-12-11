// The /home/ page body (docs/mock/Main.dc.html): header controls, recently opened sheets, all documents.
import type { RailProps } from "./rail";
import { LibraryShell } from "./shell";
import { RecentSheets, type ThumbItem } from "./thumbs";
import { DocTable } from "./docTable";
import type { DocRowItem } from "./docRow";

// "Import .docx" (docs/SPEC.md 6.6 "Import"): rendered only for an actor who can create documents; the bundle
// enables it. On a folder page it carries the folder id.
export function ImportButton(props: { folderId: number | null }) {
  return (
    <button type="button" id="import-docx" data-import-docx="" data-folder-id={props.folderId === null ? "" : String(props.folderId)} disabled>
      Import .docx
    </button>
  );
}

// newFolder: the bound "Create folder" form, built by the page (sp/app/forms.tsx).
export function LibraryControls(props: { canImport?: boolean; newFolder: JSX.Element }) {
  return (
    <div className="library-actions">
      <input type="text" id="title-filter" aria-label="Filter by title" placeholder="Filter by title" className="filter" />
      {props.canImport === true ? <ImportButton folderId={null} /> : null}
      <details className="new-folder">
        <summary className="button">New folder</summary>
        {props.newFolder}
      </details>
    </div>
  );
}

export function HomeView(props: {
  rail: RailProps;
  rows: DocRowItem[];
  mores: JSX.Element[];
  recent: ThumbItem[];
  total: number;
  page: number;
  pages: number;
  notice: string;
  canImport?: boolean;
  newFolder: JSX.Element;
}) {
  return (
    <LibraryShell rail={props.rail} title="Home" actions={<LibraryControls canImport={props.canImport} newFolder={props.newFolder} />}>
      <div className="library-body" data-nebula-mount="library">
        {props.notice ? <p role="status">{props.notice}</p> : null}
        <RecentSheets items={props.recent} />
        <DocTable
          label="All documents"
          rows={props.rows}
          mores={props.mores}
          total={props.total}
          page={props.page}
          pages={props.pages}
          pathBase="/home/"
          empty="No documents yet. Choose New document to start one."
        />
      </div>
    </LibraryShell>
  );
}
