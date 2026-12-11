// The /home/ page body (docs/mock/Main.dc.html): header controls, recently opened sheets, all documents.
import { config } from "../lib/config";
import { createFolder } from "../actions/folders";
import type { RailProps } from "./rail";
import { LibraryShell } from "./shell";
import { RecentSheets, type ThumbItem } from "./thumbs";
import { DocTable } from "./docTable";
import type { DocRowItem, FolderChoice } from "./docRow";

// "Import .docx" (docs/SPEC.md 6.6 "Import"): rendered only for an actor who can create documents; the bundle
// enables it. On a folder page it carries the folder id.
export function ImportButton(props: { folderId: number | null }) {
  return (
    <button type="button" id="import-docx" data-import-docx="" data-folder-id={props.folderId === null ? "" : String(props.folderId)} disabled>
      Import .docx
    </button>
  );
}

export function LibraryControls(props: { folderError: string; parentId: number; canImport?: boolean }) {
  return (
    <div className="library-actions">
      <input type="text" id="title-filter" aria-label="Filter by title" placeholder="Filter by title" className="filter" />
      {props.canImport === true ? <ImportButton folderId={null} /> : null}
      <details className="new-folder">
        <summary className="button">New folder</summary>
        <form action={createFolder} className="stack more-panel">
          <input type="hidden" name="parentId" value={String(props.parentId)} />
          <label>
            Folder name
            <input type="text" name="name" required maxLength={config.limits.titleMax} />
          </label>
          <button type="submit">Create folder</button>
          {props.folderError ? <p role="alert">{props.folderError}</p> : null}
        </form>
      </details>
    </div>
  );
}

export function HomeView(props: {
  rail: RailProps;
  rows: DocRowItem[];
  folders: FolderChoice[];
  recent: ThumbItem[];
  total: number;
  page: number;
  pages: number;
  folderError: string;
  notice: string;
  canImport?: boolean;
}) {
  return (
    <LibraryShell rail={props.rail} title="Home" actions={<LibraryControls folderError={props.folderError} parentId={0} canImport={props.canImport} />}>
      <div className="library-body" data-nebula-mount="library">
        {props.notice ? <p role="status">{props.notice}</p> : null}
        <RecentSheets items={props.recent} />
        <DocTable
          label="All documents"
          rows={props.rows}
          folders={props.folders}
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
