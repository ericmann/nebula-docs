// The stale-save notice (docs/SPEC.md 6.4 "Saving"): "A newer version was saved by <name>" with Reload and
// "Save as a copy". It sits above the sheet; createElement and textContent only (rule 11).
export type NoticeHandle = { remove: () => void; element: HTMLElement };

export type ConflictActions = { reload: () => void; saveCopy: () => void };

// A notice line above the sheet, at the sheet's width, in the mock's notice colors.
export function noticeBox(desk: HTMLElement, sheet: HTMLElement, className: string): HTMLElement {
  const box = document.createElement("div");
  box.className = className;
  box.setAttribute("role", "alert");
  Object.assign(box.style, {
    boxSizing: "border-box",
    display: "flex",
    flexWrap: "wrap",
    alignItems: "center",
    justifyContent: "space-between",
    gap: "8px 16px",
    width: sheet.style.width,
    margin: "0 auto 12px",
    padding: "8px 12px",
    border: "1px solid #EAD48A",
    borderRadius: "6px",
    background: "#FFF8DB",
    color: "#16181D",
    fontFamily: '"Geist", sans-serif',
    fontSize: "13px",
  });
  desk.insertBefore(box, sheet);
  return box;
}

export function noticeButton(label: string, onPress: () => void): HTMLButtonElement {
  const b = document.createElement("button");
  b.type = "button";
  b.textContent = label;
  Object.assign(b.style, {
    height: "28px",
    padding: "0 10px",
    border: "1px solid #E4E6EA",
    borderRadius: "6px",
    background: "#FFFFFF",
    color: "#16181D",
    font: "inherit",
    cursor: "pointer",
  });
  b.addEventListener("click", onPress);
  return b;
}

export function showConflictNotice(desk: HTMLElement, sheet: HTMLElement, editorName: string, actions: ConflictActions): NoticeHandle {
  const box = noticeBox(desk, sheet, "nebula-conflict-notice");
  const text = document.createElement("span");
  const name = editorName.trim() === "" ? "someone else" : editorName;
  text.textContent = `A newer version was saved by ${name}`;
  const buttons = document.createElement("span");
  Object.assign(buttons.style, { display: "flex", gap: "8px" });
  buttons.appendChild(noticeButton("Reload", actions.reload));
  buttons.appendChild(noticeButton("Save as a copy", actions.saveCopy));
  box.appendChild(text);
  box.appendChild(buttons);
  return { element: box, remove: () => box.remove() };
}
