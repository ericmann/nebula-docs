// The one-line notice of docs/mock/Main.dc.html (notice ground, line color, 6 px radius).
export function Notice(props: { text: string; strong?: string; children?: JSX.Element }) {
  return (
    <div role="status" className="notice">
      <span>
        {props.strong ? <strong>{props.strong} </strong> : null}
        {props.text}
      </span>
      {props.children ? <span className="notice-actions">{props.children}</span> : null}
    </div>
  );
}
