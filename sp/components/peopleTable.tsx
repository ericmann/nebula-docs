// The admin page's people table and organization settings (docs/mock/Admin.dc.html, content only; library shell look).
// Bound forms post to the member and org actions; labels come from the policy label helpers (rule 7).
import { config } from "../lib/config";
import { isDeactivatedStatus, isPendingStatus, orgRoleLabel, statusLabel } from "../lib/policy";
import type { Access, MemberStatus, OrgRole } from "../lib/types";
import { approveMember, deactivateMember, reactivateMember, setMemberRole } from "../actions/members";
import { saveDefaultAccess, saveJoinCode } from "../actions/org";

export type PeopleRow = { id: number; displayName: string; orgRole: OrgRole; status: MemberStatus; ownedDocs: number; isDemo: boolean };

const ROLES: OrgRole[] = ["admin", "member", "guest"];

function owns(n: number): string {
  if (n === 0) return "None";
  if (n === 1) return "1 document";
  return String(n) + " documents";
}

function RowAction(props: { person: PeopleRow }) {
  const p = props.person;
  const id = String(p.id);
  if (isPendingStatus(p.status)) {
    return (
      <form action={approveMember} className="row-form">
        <input type="hidden" name="memberId" value={id} />
        <label className="inline">
          <span className="visually-hidden">Approve {p.displayName} as</span>
          <select name="orgRole" aria-label={"Approve " + p.displayName + " as"} defaultValue="member">
            <option value="member">Member</option>
            <option value="guest">Guest</option>
          </select>
        </label>
        <button type="submit" aria-label={"Approve " + p.displayName}>
          Approve
        </button>
      </form>
    );
  }
  if (isDeactivatedStatus(p.status)) {
    return (
      <form action={reactivateMember} className="row-form">
        <input type="hidden" name="memberId" value={id} />
        <button type="submit" aria-label={"Reactivate " + p.displayName}>
          Reactivate
        </button>
      </form>
    );
  }
  return (
    <form action={deactivateMember} className="row-form">
      <input type="hidden" name="memberId" value={id} />
      <button type="submit" aria-label={"Deactivate " + p.displayName}>
        Deactivate
      </button>
    </form>
  );
}

export function PeopleTable(props: { people: PeopleRow[]; meId: number; page: number; pages: number; error: string }) {
  return (
    <section aria-label="People" className="section">
      <h2 className="section-title">People</h2>
      <div className="table-scroll">
        <table className="dense">
          <thead>
            <tr>
              <th scope="col">Name</th>
              <th scope="col">Role</th>
              <th scope="col">Status</th>
              <th scope="col">Owns</th>
              <th scope="col">Action</th>
            </tr>
          </thead>
          <tbody>
            {props.people.map((p) => (
              <tr data-member-id={String(p.id)}>
                <td>
                  {p.displayName}
                  {p.id === props.meId ? " (you)" : ""}
                  {p.isDemo ? <span className="muted"> (demo)</span> : null}
                </td>
                <td>
                  <form action={setMemberRole} className="row-form">
                    <input type="hidden" name="memberId" value={String(p.id)} />
                    <select name="orgRole" aria-label={"Role for " + p.displayName} defaultValue={p.orgRole}>
                      {ROLES.map((r) => (
                        <option value={r}>{orgRoleLabel(r)}</option>
                      ))}
                    </select>
                    <button type="submit" className="ghost" aria-label={"Save role for " + p.displayName}>
                      Save
                    </button>
                  </form>
                </td>
                <td>
                  <span className="pill">{statusLabel(p.status)}</span>
                </td>
                <td>{owns(p.ownedDocs)}</td>
                <td>
                  <RowAction person={p} />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {props.error ? <p role="alert">{props.error}</p> : null}
      {props.pages > 1 ? (
        <nav aria-label="People pages" className="pager">
          {props.page > 1 ? <a href={"/admin/people/page/" + String(props.page - 1) + "/"}>Previous</a> : <span></span>}
          <span className="muted">
            Page {String(props.page)} of {String(props.pages)}
          </span>
          {props.page < props.pages ? <a href={"/admin/people/page/" + String(props.page + 1) + "/"}>Next</a> : <span></span>}
        </nav>
      ) : null}
      <p className="muted">
        A member sees documents shared with everyone. A guest sees only documents shared with them by name. Sign-in carries no email address, so people
        join with the code and you approve them here.
      </p>
    </section>
  );
}

export function OrgSettings(props: { joinCode: string; defaultAccess: Access; codeError: string; accessError: string }) {
  return (
    <section aria-label="Organization" className="section">
      <h2 className="section-title">Organization</h2>
      <form action={saveJoinCode} className="stack narrow-form">
        <label>
          Join code ({String(config.join.codeMinLength)} characters or more)
          <input id="joinCode" name="joinCode" type="text" required aria-describedby={props.codeError ? "joinCode-error" : undefined} aria-invalid={props.codeError ? "true" : undefined} defaultValue={props.joinCode} minLength={config.join.codeMinLength} maxLength={config.limits.titleMax} />
        </label>
        {props.codeError ? (
          <p role="alert" id="joinCode-error">
            {props.codeError}
          </p>
        ) : null}
        <div>
          <button type="submit">Save join code</button>
        </div>
      </form>
      <form action={saveDefaultAccess} className="stack narrow-form">
        <label>
          New documents start as
          <select id="defaultAccess" name="access" aria-describedby={props.accessError ? "defaultAccess-error" : undefined} defaultValue={props.defaultAccess}>
            <option value="none">Private to the owner</option>
            <option value="viewer">Everyone can view</option>
            <option value="commenter">Everyone can comment</option>
          </select>
        </label>
        {props.accessError ? (
          <p role="alert" id="defaultAccess-error">
            {props.accessError}
          </p>
        ) : null}
        <div>
          <button type="submit">Save default access</button>
        </div>
      </form>
    </section>
  );
}
