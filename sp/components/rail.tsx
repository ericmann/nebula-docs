// The 208 px library rail (docs/mock/Main.dc.html). Links carry the trailing slash.
import { config } from "../lib/config";

// active: "home", "shared", "starred", "trash", "notifications", "org" (the admin page) or "folder:<id>".
export type RailProps = {
  active: string;
  orgName: string;
  isAdmin: boolean;
  folders: { id: number; name: string; depth: number }[];
  sharedCount: number;
  trashCount: number;
  unreadCount: number;
};

function count(n: number): string {
  if (n > 0) return String(n);
  return "";
}

function RailLink(props: { href: string; label: string; badge: string; current: boolean; indent: number }) {
  const cls = props.current ? "rail-link current" : "rail-link";
  return (
    <a href={props.href} className={cls} aria-current={props.current ? "page" : undefined} style={{ paddingLeft: String(8 + props.indent * 14) + "px" }}>
      <span>{props.label}</span>
      <span className="rail-badge">{props.badge}</span>
    </a>
  );
}

export function Logo() {
  return (
    <svg aria-hidden="true" width="20" height="20" viewBox="0 0 20 20">
      <rect width="20" height="20" rx="5" fill="#3D4EE8" />
      <path d="M6.5 4.5h4.5l2.5 2.5v8.5h-7z" fill="#FFFFFF" />
    </svg>
  );
}

export function Rail(props: RailProps) {
  return (
    <nav aria-label="Main" className="rail">
      <div className="rail-brand">
        <Logo />
        <div>
          <div className="rail-product">{config.labels.product}</div>
          <div className="rail-org">{props.orgName}</div>
        </div>
      </div>
      <a href="/d/new/" className="button primary rail-new">
        New document
      </a>
      <RailLink href="/home/" label="Home" badge="" current={props.active === "home"} indent={0} />
      <RailLink href="/shared/" label="Shared with me" badge={count(props.sharedCount)} current={props.active === "shared"} indent={0} />
      <RailLink href="/starred/" label="Starred" badge="" current={props.active === "starred"} indent={0} />
      <RailLink href="/trash/" label="Trash" badge={count(props.trashCount)} current={props.active === "trash"} indent={0} />
      <div className="rail-heading">Folders</div>
      {props.folders.map((f) => (
        <RailLink href={"/folder/" + String(f.id) + "/"} label={f.name} badge="" current={props.active === "folder:" + String(f.id)} indent={f.depth} />
      ))}
      <div className="rail-spacer"></div>
      <RailLink href="/notifications/" label="Notifications" badge={count(props.unreadCount)} current={props.active === "notifications"} indent={0} />
      {props.isAdmin ? <RailLink href="/admin/" label="Admin" badge="" current={props.active === "org"} indent={0} /> : null}
    </nav>
  );
}
