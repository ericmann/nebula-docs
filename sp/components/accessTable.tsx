// Who has access, and the controls to change it (docs/SPEC.md 6.6; docs/mock/Share.dc.html for content): the
// "People with access" table, the "Add a person" form, and the folder page's "Share this folder" section. Access is
// written exactly "Owner", "Can edit", "Can comment", "Can view" (roleLabel). Rows and choices come from sp/data; the
// client decides nothing (rule 7). Text only, no HTML strings (rule 11).
import { roleLabel } from "../lib/policy";
import type { GrantRole } from "../lib/types";
import { shareFolderRemove, shareFolderSet, shareRemoveGrant, shareSetGrant } from "../actions/grants";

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


// The Change cell of a direct grant: a role select with Save, and Remove.
function ChangeGrant(props: { kind: AccessKind; targetId: string; row: AccessItem }) {
  const r = props.row;
  const memberId = String(r.memberId);
  const role = r.grantRole === null ? "viewer" : r.grantRole;
  if (props.kind === "folder") {
    return (
      <div className="access-change">
        <form action={shareFolderSet} className="row-form">
          <input type="hidden" name="folderId" value={props.targetId} />
          <input type="hidden" name="memberId" value={memberId} />
          <select name="role" aria-label={"Role for " + r.name} defaultValue={role}>
            {GRANT_ROLES.map((g) => (
              <option value={g}>{roleLabel(g)}</option>
            ))}
          </select>
          <button type="submit" aria-label={"Save the role for " + r.name}>
            Save
          </button>
        </form>
        <form action={shareFolderRemove} className="row-form">
          <input type="hidden" name="folderId" value={props.targetId} />
          <input type="hidden" name="memberId" value={memberId} />
          <button type="submit" className="danger" aria-label={"Remove " + r.name}>
            Remove
          </button>
        </form>
      </div>
    );
  }
  return (
    <div className="access-change">
      <form action={shareSetGrant} className="row-form">
        <input type="hidden" name="documentId" value={props.targetId} />
        <input type="hidden" name="memberId" value={memberId} />
        <select name="role" aria-label={"Role for " + r.name} defaultValue={role}>
          {GRANT_ROLES.map((g) => (
            <option value={g}>{roleLabel(g)}</option>
          ))}
        </select>
        <button type="submit" aria-label={"Save the role for " + r.name}>
          Save
        </button>
      </form>
      <form action={shareRemoveGrant} className="row-form">
        <input type="hidden" name="documentId" value={props.targetId} />
        <input type="hidden" name="memberId" value={memberId} />
        <button type="submit" className="danger" aria-label={"Remove " + r.name}>
          Remove
        </button>
      </form>
    </div>
  );
}

function noteFor(row: AccessItem): string {
  // A row that is not editable is either access through a folder or the owner's own row.
  if (row.source === "folder") return "Change it on the folder";
  return row.roleLabel;
}

export function AccessTable(props: { kind: AccessKind; targetId: number; rows: AccessItem[]; meId: number; empty: string }) {
  const targetId = String(props.targetId);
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
          {props.rows.map((r) => (
            <tr data-member-id={String(r.memberId)} data-source={r.source}>
              <td>
                <strong>{r.memberId === props.meId ? "You (" + r.name + ")" : r.name}</strong>
                <div className="muted small">{r.orgRoleLabel}</div>
              </td>
              <td>
                <span className="role-text">{r.roleLabel}</span>
              </td>
              <td className="muted">{r.from}</td>
              <td>{r.editable ? <ChangeGrant kind={props.kind} targetId={targetId} row={r} /> : <span className="muted">{noteFor(r)}</span>}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

// "Add a person": active members and guests not listed yet, a role, Add; and how someone new gets in.
function AddFields(props: { choices: PersonChoice[] }) {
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

export function AddPerson(props: { kind: AccessKind; targetId: number; choices: PersonChoice[] }) {
  const targetId = String(props.targetId);
  return (
    <div className="share-add">
      {props.kind === "folder" ? (
        <form action={shareFolderSet}>
          <input type="hidden" name="folderId" value={targetId} />
          <AddFields choices={props.choices} />
        </form>
      ) : (
        <form action={shareSetGrant}>
          <input type="hidden" name="documentId" value={targetId} />
          <AddFields choices={props.choices} />
        </form>
      )}
      <p className="muted small">Someone not in the list has to join first. Send them the join link from Admin; an admin approves them as a member or a guest.</p>
    </div>
  );
}

// The folder owner's "Share this folder" section on /folder/[id]/.
export function FolderSharing(props: { folderId: number; rows: AccessItem[]; choices: PersonChoice[]; meId: number; message: string; error: string }) {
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
      <AccessTable kind="folder" targetId={props.folderId} rows={props.rows} meId={props.meId} empty="Only you can see this folder." />
      <AddPerson kind="folder" targetId={props.folderId} choices={props.choices} />
    </section>
  );
}
