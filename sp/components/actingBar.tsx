// "View as" bar (docs/SPEC.md 6.7). The layout passes the bound "Return to your account" form as children,
// because sp/ui/ imports only sp/lib/.
export function ActingBar(props: { name: string; children?: JSX.Element }) {
  return (
    <div className="acting-bar" role="status">
      <span>Viewing as {props.name} (demo)</span>
      {props.children}
    </div>
  );
}
