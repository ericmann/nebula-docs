// The two shells (docs/SPEC.md 6.6): the library shell (208 px rail beside the main column) and the document shell
// (48 px title bar over a full-height body). Each page renders exactly one h1.
import { Rail, type RailProps } from "./rail";
import { Topbar, type TopbarProps } from "./topbar";

export function LibraryShell(props: { rail: RailProps; title: string; actions?: JSX.Element; children?: JSX.Element }) {
  return (
    <div className="library">
      {/* Below 900 px the rail becomes a top bar with this menu (app.css); above, the menu is not shown. */}
      <details className="narrow-menu">
        <summary className="button">Menu</summary>
        <Rail
          active={props.rail.active}
          orgName={props.rail.orgName}
          isAdmin={props.rail.isAdmin}
          folders={props.rail.folders}
          sharedCount={props.rail.sharedCount}
          trashCount={props.rail.trashCount}
          unreadCount={props.rail.unreadCount}
        />
      </details>
      <Rail
        active={props.rail.active}
        orgName={props.rail.orgName}
        isAdmin={props.rail.isAdmin}
        folders={props.rail.folders}
        sharedCount={props.rail.sharedCount}
        trashCount={props.rail.trashCount}
        unreadCount={props.rail.unreadCount}
      />
      <section className="library-main">
        <div className="library-head">
          <h1 className="page-title">{props.title}</h1>
          {props.actions ? <div className="library-actions">{props.actions}</div> : null}
        </div>
        {props.children}
      </section>
    </div>
  );
}

export function DocumentShell(props: { bar: TopbarProps; children?: JSX.Element }) {
  return (
    <div className="document">
      <Topbar
        title={props.bar.title}
        crumbs={props.bar.crumbs}
        docId={props.bar.docId}
        showHistory={props.bar.showHistory}
        showShare={props.bar.showShare}
        backHref={props.bar.backHref}
        backLabel={props.bar.backLabel}
        saveSlot={props.bar.saveSlot}
        sharing={props.bar.sharing}
      />
      <div className="document-body">{props.children}</div>
    </div>
  );
}

// Share and History: the document shell with a centered column up to 760 px (docs/SPEC.md 6.6).
export function DocumentColumn(props: { children?: JSX.Element }) {
  return <div className="document-column">{props.children}</div>;
}
