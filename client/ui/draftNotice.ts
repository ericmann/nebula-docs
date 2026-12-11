// The library notice for buffered drafts (docs/mock/Main.dc.html; docs/SPEC.md 6.4 "Draft buffer"): when any
// draft exists, "Unsaved text on this device." with the newest draft's title, word count and time, Review (the
// document) and Discard. createElement and textContent only (rule 11).
import { clearDraft, listDrafts, type StoredDraft } from "../platform/draftBuffer";

const TIME = new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" });

// "Dec 8, 4:52 PM"
export function formatDraftTime(atMs: number): string {
  return TIME.format(atMs);
}

function words(n: number): string {
  return n === 1 ? "1 word" : String(n) + " words";
}

function render(root: HTMLElement, draft: StoredDraft): HTMLElement {
  const box = document.createElement("div");
  box.className = "nebula-draft-notice";
  box.setAttribute("role", "status");
  // The mock's notice look, set here because this file owns the element (tokens: notice #FFF8DB, line #EAD48A).
  Object.assign(box.style, {
    display: "flex",
    flexWrap: "wrap",
    alignItems: "center",
    justifyContent: "space-between",
    gap: "8px 16px",
    padding: "8px 12px",
    border: "1px solid #EAD48A",
    borderRadius: "6px",
    background: "#FFF8DB",
  });

  const text = document.createElement("span");
  const strong = document.createElement("strong");
  strong.textContent = "Unsaved text on this device.";
  text.appendChild(strong);
  const title = draft.title.trim() === "" ? "Untitled document" : draft.title;
  text.appendChild(
    document.createTextNode(
      ` "${title}" has ${words(draft.wordCount)} that never reached the server (${formatDraftTime(draft.atMs)}).`,
    ),
  );

  const actions = document.createElement("span");
  actions.className = "nebula-draft-actions";
  Object.assign(actions.style, { display: "flex", gap: "14px", alignItems: "center" });
  const review = document.createElement("a");
  review.className = "nebula-draft-review";
  review.href = `/d/${draft.docId}/`;
  review.textContent = "Review";
  Object.assign(review.style, { fontWeight: "600", textDecoration: "none", color: "#16181D" });
  const discard = document.createElement("button");
  discard.type = "button";
  discard.className = "nebula-draft-discard";
  discard.textContent = "Discard";
  Object.assign(discard.style, { border: "0", padding: "0", background: "transparent", color: "#5F646D", font: "inherit", cursor: "pointer" });
  discard.addEventListener("click", () => {
    void clearDraft(draft.docId).then(() => {
      box.remove();
      void showDraftNotice(root);
    });
  });
  actions.appendChild(review);
  actions.appendChild(discard);

  box.appendChild(text);
  box.appendChild(actions);
  return box;
}

// Shows the notice for the newest draft at the top of `root` (or in its [data-nebula-draft-notice] slot), or
// nothing when the buffer is empty.
export function showDraftNotice(root: HTMLElement): Promise<void> {
  return listDrafts().then((drafts) => {
    const newest = drafts[0];
    if (!newest) return;
    const slot = root.querySelector<HTMLElement>("[data-nebula-draft-notice]");
    const box = render(root, newest);
    if (slot) slot.appendChild(box);
    else root.insertBefore(box, root.firstChild);
  });
}
