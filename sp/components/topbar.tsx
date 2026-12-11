// The 48 px document title bar (docs/mock/Editor.dc.html): back to the library, breadcrumb, the title as the page's h1,
// a slot for the save state, History and Share shown by capability. The save-state element (data-nebula-save-state,
// role="status") is left empty on the server; the editor bundle writes the save state into it.
import { Logo } from "./rail";

export type TopbarProps = {
  title: string;
  crumbs: string[];
  docId: number;
  showHistory: boolean;
  showShare: boolean;
  backHref?: string;
  backLabel?: string;
  saveSlot?: JSX.Element;
};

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
        {props.showShare ? (
          <a href={"/d/" + String(props.docId) + "/share/"} className="button primary">
            Share
          </a>
        ) : null}
      </div>
    </header>
  );
}
