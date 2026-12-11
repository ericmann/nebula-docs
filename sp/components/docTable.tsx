// "All documents": a dense table with 36 px rows (docs/mock/Main.dc.html), with paging links.
import { DocRow, type DocRowItem, type FolderChoice } from "./docRow";

export function DocTable(props: {
  label: string;
  rows: DocRowItem[];
  folders: FolderChoice[];
  total: number;
  page: number;
  pages: number;
  pathBase: string;
  empty: string;
}) {
  if (props.total === 0) {
    return (
      <section aria-label={props.label} className="section">
        <h2 className="section-title">{props.label}</h2>
        <p className="muted empty-state">{props.empty}</p>
      </section>
    );
  }
  const prev = props.page === 2 ? props.pathBase : props.pathBase + "page/" + String(props.page - 1) + "/";
  return (
    <section aria-label={props.label} className="section">
      <h2 className="section-title">{props.label}</h2>
      <div className="table-scroll">
        <table className="dense docs">
          <thead>
            <tr>
              <th scope="col">Name</th>
              <th scope="col">Location</th>
              <th scope="col">Owner</th>
              <th scope="col">Your access</th>
              <th scope="col">Comments</th>
              <th scope="col">Edited</th>
              <th scope="col">
                <span className="visually-hidden">Actions</span>
              </th>
            </tr>
          </thead>
          <tbody>
            {props.rows.map((r) => (
              <DocRow doc={r} folders={props.folders} />
            ))}
          </tbody>
        </table>
      </div>
      <div className="list-foot">
        <span className="muted small" id="list-count">
          {String(props.rows.length)} of {String(props.total)}. The filter matches titles; full-text search is not in this version.
        </span>
        {props.pages > 1 ? (
          <nav aria-label="Pages" className="pager">
            {props.page > 1 ? <a href={prev}>Previous</a> : <span></span>}
            <span className="muted">
              Page {String(props.page)} of {String(props.pages)}
            </span>
            {props.page < props.pages ? <a href={props.pathBase + "page/" + String(props.page + 1) + "/"}>Next</a> : <span></span>}
          </nav>
        ) : null}
      </div>
    </section>
  );
}
