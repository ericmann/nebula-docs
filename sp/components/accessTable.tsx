// Who has access, and the controls to change it (docs/SPEC.md 6.6; docs/mock/Share.dc.html for content): the
// "People with access" table, the "Add a person" form, and the folder page's "Share this folder" section. Access is
// written exactly "Owner", "Can edit", "Can comment", "Can view" (roleLabel). Rows and choices come from sp/data; the
// client decides nothing (rule 7). Text only, no HTML strings (rule 11). The bound forms come from the page
// (sp/app/forms.tsx, one set for a document and one for a folder): this fragment imports sp/lib/ only.
import { roleLabel } from "../lib/policy";
import type { GrantRole } from "../lib/types";

export type AccessKind = "doc" | "folder";

export type AccessItem = {
  memberId: number;
  name: string;
  orgRoleLabel: string;
  roleLabel: string;
  grantRole: GrantRole | null;
  source: "owner" | "direct" | "folder";
  from: string;
  editable: boolean;
};

export type PersonChoice = { id: number; label: string };

const GRANT_ROLES: GrantRole[] = ["viewer", "commenter", "editor"];


function noteFor(row: AccessItem): string {
  // A row that is not editable is either access through a folder or the owner's own row.
  if (row.source === "folder") return "Change it on the folder";
  return row.roleLabel;
}

// changes: the bound Change cell of each row, in the order of rows (shown for an editable row).
export function AccessTable(props: { kind: AccessKind; rows: AccessItem[]; meId: number; empty: string; changes: JSX.Element[] }) {
  const roleHead = props.kind === "folder" ? "Role on this folder" : "Role on this document";
  if (props.rows.length === 0) return <p className="muted">{props.empty}</p>;
  return (
    <div className="table-scroll">
      <table className="dense access-table">
        <thead>
          <tr>
            <th scope="col">Person</th>
            <th scope="col">{roleHead}</th>
            <th scope="col">Comes from</th>
            <th scope="col">Change</th>
          </tr>
        </thead>
        <tbody>
          {props.rows.map((r, i) => (
            <tr data-member-id={String(r.memberId)} data-source={r.source}>
              <td>
                <strong>{r.memberId === props.meId ? "You (" + r.name + ")" : r.name}</strong>
                <div className="muted small">{r.orgRoleLabel}</div>
              </td>
              <td>
                <span className="role-text">{r.roleLabel}</span>
              </td>
              <td className="muted">{r.from}</td>
              <td>{r.editable ? props.changes[i] : <span className="muted">{noteFor(r)}</span>}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

// "Add a person": active members and guests not listed yet, a role, Add; and how someone new gets in.
export function AddFields(props: { choices: PersonChoice[] }) {
  return (
    <div className="form-line">
      <label className="share-field">
        Add a person
        <select name="memberId" required defaultValue="">
          <option value="">Choose a member or guest</option>
          {props.choices.map((c) => (
            <option value={String(c.id)}>{c.label}</option>
          ))}
        </select>
      </label>
      <label className="share-field">
        Role
        <select name="role" defaultValue="commenter">
          {GRANT_ROLES.map((g) => (
            <option value={g}>{roleLabel(g)}</option>
          ))}
        </select>
      </label>
      <button type="submit" className="button primary">
        Add
      </button>
    </div>
  );
}

// form: the bound "Add a person" form around AddFields.
export function AddPerson(props: { form: JSX.Element }) {
  return (
    <div className="share-add">
      {props.form}
      <p className="muted small">Someone not in the list has to join first. Send them the join link from Admin; an admin approves them as a member or a guest.</p>
    </div>
  );
}

// The folder owner's "Share this folder" section on /folder/[id]/.
export function FolderSharing(props: { rows: AccessItem[]; meId: number; message: string; error: string; changes: JSX.Element[]; addForm: JSX.Element }) {
  return (
    <section aria-label="Share this folder" className="section share-section">
      <h2 className="section-title">Share this folder</h2>
      <p className="muted">Documents in this folder, and in the folders inside it, inherit this access.</p>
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
      <AccessTable kind="folder" rows={props.rows} meId={props.meId} empty="Only you can see this folder." changes={props.changes} />
      <AddPerson form={props.addForm} />
    </section>
  );
}
