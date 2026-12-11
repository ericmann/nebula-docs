// Role, access and status as text, never color alone (docs/SPEC.md 6.6).
import { accessLabel, orgRoleLabel, roleLabel, statusLabel } from "../lib/policy";
import type { Access, DocRole, MemberStatus, OrgRole } from "../lib/types";

export function RoleText(props: { role: DocRole }) {
  return <span className="role-text">{roleLabel(props.role)}</span>;
}

export function AccessText(props: { access: Access }) {
  return <span className="role-text">{accessLabel(props.access)}</span>;
}

export function OrgRoleText(props: { orgRole: OrgRole }) {
  return <span className="role-text">{orgRoleLabel(props.orgRole)}</span>;
}

export function StatusPill(props: { status: MemberStatus }) {
  return <span className="pill">{statusLabel(props.status)}</span>;
}
