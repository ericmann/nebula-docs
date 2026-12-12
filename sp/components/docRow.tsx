// One row of the "All documents" table (docs/mock/Main.dc.html), with a script-free "More" disclosure. Its bound
// forms (the "More" panel) are built by the page (sp/app/forms.tsx): this fragment imports sp/lib/ only.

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
  canShare: boolean;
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

export function DocRow(props: { doc: DocRowItem; more?: JSX.Element }) {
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
          {props.more}
        </details>
      </td>
    </tr>
  );
}
