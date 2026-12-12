// The 48 px document title bar (docs/mock/Editor.dc.html): back to the library, breadcrumb, the title as the page's h1,
// a slot for the save state, History and Share shown by capability. With `sharing`, Share is a script-free disclosure
// that says who can open the document; every reader gets it, and only the owner gets the link that changes access. The save-state element (data-nebula-save-state,
// role="status") is left empty on the server; the editor bundle writes the save state into it.
import { Logo } from "./rail";

// Who can open the document, in words the page has already decided (the page asks the data layer; rule 7).
export type SharingPanel = {
  summary: string;
  canShare: boolean;
  general: string;
  generalLabel: string;
  people: { name: string; role: string }[];
  note: string;
};

export type TopbarProps = {
  title: string;
  crumbs: string[];
  docId: number;
  showHistory: boolean;
  showShare: boolean;
  backHref?: string;
  backLabel?: string;
  saveSlot?: JSX.Element;
  sharing?: SharingPanel;
};

function ShareMenu(props: { docId: number; sharing: SharingPanel }) {
  const s = props.sharing;
  return (
    <div className="share-menu">
      <span className="muted nowrap share-summary">{s.summary}</span>
      <details>
        <summary className={s.canShare ? "button primary" : "button"}>Share</summary>
        <div className="share-panel">
          <h2 className="section-title">Who can open this document</h2>
          {s.general !== "" ? (
            <div className="share-line">
              <span>{s.general}</span>
              <span className="muted nowrap">{s.generalLabel}</span>
            </div>
          ) : null}
          {s.people.length > 0 ? (
            <ul className="share-people">
              {s.people.map((p) => (
                <li className="share-line">
                  <span>{p.name}</span>
                  <span className="muted nowrap">{p.role}</span>
                </li>
              ))}
            </ul>
          ) : null}
          {s.note !== "" ? <p className="muted share-note">{s.note}</p> : null}
          {s.canShare ? (
            <a href={"/d/" + String(props.docId) + "/share/"} className="button primary">
              Add people or change access
            </a>
          ) : null}
        </div>
      </details>
    </div>
  );
}

export function Topbar(props: TopbarProps) {
  const crumb = props.crumbs.length > 0 ? props.crumbs.join(" / ") + " /" : "";
  return (
    <header className="topbar">
      <div className="topbar-left">
        <a href="/home/" aria-label="Back to the library" className="topbar-home">
          <Logo />
        </a>
        {crumb ? <span className="muted nowrap">{crumb}</span> : null}
        <h1 className="topbar-title">{props.title}</h1>
        <span className="muted nowrap topbar-save" id="save-state" data-nebula-save-state="" role="status">
          {props.saveSlot}
        </span>
      </div>
      <div className="topbar-right">
        {props.backHref ? (
          <a href={props.backHref} className="button ghost">
            {props.backLabel ? props.backLabel : "Back to document"}
          </a>
        ) : null}
        {props.showHistory ? (
          <a href={"/d/" + String(props.docId) + "/history/"} className="button ghost">
            History
          </a>
        ) : null}
        {props.sharing ? <ShareMenu docId={props.docId} sharing={props.sharing} /> : null}
        {props.showShare && !props.sharing ? (
          <a href={"/d/" + String(props.docId) + "/share/"} className="button primary">
            Share
          </a>
        ) : null}
      </div>
    </header>
  );
}
