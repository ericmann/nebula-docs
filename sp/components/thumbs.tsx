// "Recently opened": placeholder sheets until real thumbnails (P4-19). 155 x 201 px with the page edge and shadow.
export type ThumbItem = { id: number; title: string; edited: string; byline: string };

export function RecentSheets(props: { items: ThumbItem[] }) {
  if (props.items.length === 0) return <span></span>;
  return (
    <section aria-label="Recently opened" className="section">
      <h2 className="section-title">Recently opened</h2>
      <div className="thumbs">
        {props.items.map((t) => (
          <a href={"/d/" + String(t.id) + "/"} className="thumb" data-doc-id={String(t.id)}>
            <div className="thumb-sheet" aria-hidden="true">
              <div className="thumb-page">
                <div className="thumb-title">{t.title}</div>
              </div>
            </div>
            <div>
              <div className="thumb-name">{t.title}</div>
              <div className="muted small">
                {t.edited}
                {t.byline ? " · " + t.byline : ""}
              </div>
            </div>
          </a>
        ))}
      </div>
    </section>
  );
}
