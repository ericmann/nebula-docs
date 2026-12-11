// The admin page's "Demo data" section (docs/SPEC.md 6.7). Walks rely on the control names
// "Load demo data" and "View as <display name>".
import { isActive, orgRoleLabel, statusLabel } from "../lib/policy";
import type { Actor, MemberStatus, OrgRole } from "../lib/types";

export type DemoMemberRow = { id: number; displayName: string; orgRole: OrgRole; status: MemberStatus };


function canView(m: DemoMemberRow): boolean {
  const a: Actor = { memberId: m.id, orgRole: m.orgRole, status: m.status };
  return isActive(a);
}

// loadForm and viewAsForms (one per member, in order): the bound forms, built by the page (sp/app/forms.tsx); this
// fragment imports sp/lib/ only.
export function DemoSection(props: { stateText: string; members: DemoMemberRow[]; error: string; loadForm: JSX.Element; viewAsForms: JSX.Element[] }) {
  return (
    <section aria-label="Demo data" className="section">
      <h2 className="section-title">Demo data</h2>
      <p id="demo-status">{props.stateText}</p>
      {props.loadForm}
      {props.error ? <p role="alert">{props.error}</p> : null}
      {props.members.length > 0 ? (
        <ul className="demo-list">
          {props.members.map((m, i) => (
            <li>
              <span>
                {m.displayName} <span className="muted">({orgRoleLabel(m.orgRole)}, {statusLabel(m.status)})</span>
              </span>
              {canView(m) ? props.viewAsForms[i] : null}
            </li>
          ))}
        </ul>
      ) : (
        <p className="muted empty-state">Demo data is not loaded.</p>
      )}
    </section>
  );
}
