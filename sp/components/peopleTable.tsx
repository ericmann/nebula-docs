// The admin page's people table and organization settings (docs/mock/Admin.dc.html, content only; library shell look).
// The bound forms (member and org actions) come from the page (sp/app/forms.tsx): this fragment imports sp/lib/ only.
// Labels come from the policy label helpers (rule 7).
import { statusLabel } from "../lib/policy";
import type { MemberStatus, OrgRole } from "../lib/types";

export type PeopleRow = { id: number; displayName: string; orgRole: OrgRole; status: MemberStatus; ownedDocs: number; isDemo: boolean };

function owns(n: number): string {
  if (n === 0) return "None";
  if (n === 1) return "1 document";
  return String(n) + " documents";
}

// roleForms and actionForms: the bound forms of each row, in the order of people.
export function PeopleTable(props: { people: PeopleRow[]; meId: number; page: number; pages: number; error: string; roleForms: JSX.Element[]; actionForms: JSX.Element[] }) {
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
            {props.people.map((p, i) => (
              <tr data-member-id={String(p.id)}>
                <td>
                  {p.displayName}
                  {p.id === props.meId ? " (you)" : ""}
                  {p.isDemo ? <span className="muted"> (demo)</span> : null}
                </td>
                <td>
                  {props.roleForms[i]}
                </td>
                <td>
                  <span className="pill">{statusLabel(p.status)}</span>
                </td>
                <td>{owns(p.ownedDocs)}</td>
                <td>
                  {props.actionForms[i]}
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

// The two bound forms (join code, default access), built by the page.
export function OrgSettings(props: { joinCodeForm: JSX.Element; accessForm: JSX.Element }) {
  return (
    <section aria-label="Organization" className="section">
      <h2 className="section-title">Organization</h2>
      {props.joinCodeForm}
      {props.accessForm}
    </section>
  );
}
