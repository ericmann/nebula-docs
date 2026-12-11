// The find and replace panel (docs/SPEC.md 2): Mod+F opens it at the top right of the desk with Find, Match case,
// Previous, Next, a count ("3 of 12", a polite live region) and Close; Mod+Shift+H opens it with Replace with,
// Replace and Replace all, which are unavailable while the editor is read-only. Escape closes it and returns
// focus to the editor. createElement and textContent only (rule 11); styled inline from the mock's tokens.
import type { Editor } from "@tiptap/core";
import { findPlugin, findState, moveMatch, replaceAll, replaceCurrent, setNeedle } from "../editor/findDecorations";

export type FindPanel = { open: (withReplace: boolean) => void; close: () => void };

function control(el: HTMLElement): void {
  Object.assign(el.style, {
    height: "28px",
    boxSizing: "border-box",
    border: "1px solid #E4E6EA",
    borderRadius: "6px",
    background: "#FFFFFF",
    color: "#16181D",
    font: "inherit",
  });
}

function textField(label: string): HTMLInputElement {
  const input = document.createElement("input");
  input.type = "text";
  input.setAttribute("aria-label", label);
  input.placeholder = label;
  input.spellcheck = false;
  input.autocomplete = "off";
  control(input);
  Object.assign(input.style, { flex: "1", minWidth: "0", padding: "0 8px" });
  return input;
}

function textButton(label: string, onPress: () => void): HTMLButtonElement {
  const b = document.createElement("button");
  b.type = "button";
  b.textContent = label;
  control(b);
  Object.assign(b.style, { padding: "0 8px", cursor: "pointer" });
  b.addEventListener("click", onPress);
  return b;
}

function row(): HTMLElement {
  const r = document.createElement("div");
  Object.assign(r.style, { display: "flex", alignItems: "center", gap: "6px" });
  return r;
}

export function buildFindPanel(desk: HTMLElement, editor: Editor): FindPanel {
  editor.registerPlugin(findPlugin());

  // A zero-height sticky strip at the top of the desk holds the panel at its right edge.
  const strip = document.createElement("div");
  Object.assign(strip.style, { position: "sticky", top: "0", height: "0", zIndex: "30", display: "flex", justifyContent: "flex-end" });
  const panel = document.createElement("div");
  panel.className = "nebula-find-panel";
  panel.setAttribute("role", "search");
  panel.setAttribute("aria-label", "Find and replace");
  panel.hidden = true;
  Object.assign(panel.style, {
    display: "none",
    flexDirection: "column",
    gap: "6px",
    width: "340px",
    margin: "8px 12px 0 0",
    padding: "8px",
    background: "#FFFFFF",
    border: "1px solid #E4E6EA",
    borderRadius: "6px",
    boxShadow: "0 6px 20px rgba(22, 24, 29, 0.08)",
    fontFamily: '"Geist", sans-serif',
    fontSize: "13px",
    color: "#16181D",
  });

  const find = textField("Find");
  const count = document.createElement("span");
  count.className = "nebula-find-count";
  count.setAttribute("role", "status");
  count.setAttribute("aria-live", "polite");
  Object.assign(count.style, { minWidth: "56px", color: "#5F646D", fontSize: "12px", textAlign: "right" });
  const prev = textButton("Previous", () => go(-1));
  const next = textButton("Next", () => go(1));
  const close = textButton("Close", () => api.close());

  const caseLabel = document.createElement("label");
  Object.assign(caseLabel.style, { display: "flex", alignItems: "center", gap: "6px", fontSize: "12.5px" });
  const matchCase = document.createElement("input");
  matchCase.type = "checkbox";
  const caseText = document.createElement("span");
  caseText.textContent = "Match case";
  caseLabel.appendChild(matchCase);
  caseLabel.appendChild(caseText);

  const replaceRow = row();
  const replaceWith = textField("Replace with");
  const replaceOne = textButton("Replace", () => {
    replaceCurrent(editor, replaceWith.value);
    refresh();
  });
  const replaceEvery = textButton("Replace all", () => {
    replaceAll(editor, replaceWith.value);
    refresh();
  });
  replaceRow.appendChild(replaceWith);
  replaceRow.appendChild(replaceOne);
  replaceRow.appendChild(replaceEvery);

  const findRow = row();
  findRow.appendChild(find);
  findRow.appendChild(count);
  const navRow = row();
  navRow.appendChild(caseLabel);
  const spacer = document.createElement("span");
  spacer.style.flex = "1";
  navRow.appendChild(spacer);
  navRow.appendChild(prev);
  navRow.appendChild(next);
  navRow.appendChild(close);

  panel.appendChild(findRow);
  panel.appendChild(replaceRow);
  panel.appendChild(navRow);
  strip.appendChild(panel);
  desk.insertBefore(strip, desk.firstChild);

  let showReplace = false;

  function refresh(): void {
    const s = findState(editor);
    const n = s ? s.matches.length : 0;
    if (find.value === "") count.textContent = "";
    else if (n === 0) count.textContent = "No matches";
    else count.textContent = `${(s?.current ?? 0) + 1} of ${n}`;
    const canReplace = editor.isEditable && n > 0;
    replaceWith.disabled = !editor.isEditable;
    replaceOne.disabled = !canReplace;
    replaceEvery.disabled = !canReplace;
    replaceRow.style.display = showReplace ? "flex" : "none";
  }

  function go(delta: number): void {
    moveMatch(editor, delta);
    refresh();
  }

  const search = () => {
    setNeedle(editor, find.value, matchCase.checked);
    refresh();
  };
  find.addEventListener("input", search);
  matchCase.addEventListener("change", search);
  find.addEventListener("keydown", (e) => {
    if (e.key !== "Enter") return;
    e.preventDefault();
    go(e.shiftKey ? -1 : 1);
  });
  replaceWith.addEventListener("keydown", (e) => {
    if (e.key !== "Enter") return;
    e.preventDefault();
    replaceCurrent(editor, replaceWith.value);
    refresh();
  });
  panel.addEventListener("keydown", (e) => {
    if (e.key !== "Escape") return;
    e.preventDefault();
    e.stopPropagation();
    api.close();
  });
  editor.on("transaction", () => {
    if (!panel.hidden) refresh();
  });
  editor.on("update", () => {
    if (!panel.hidden) refresh();
  });

  const api: FindPanel = {
    open: (withReplace: boolean) => {
      showReplace = withReplace || showReplace;
      panel.hidden = false;
      panel.style.display = "flex";
      if (find.value !== "") search();
      refresh();
      find.focus();
      find.select();
    },
    close: () => {
      if (panel.hidden) return;
      panel.hidden = true;
      panel.style.display = "none";
      showReplace = false;
      setNeedle(editor, "", matchCase.checked);
      editor.commands.focus();
    },
  };

  document.addEventListener("keydown", (e) => {
    if (!(e.ctrlKey || e.metaKey) || e.altKey) return;
    const key = e.key.toLowerCase();
    if (key === "f" && !e.shiftKey) {
      e.preventDefault();
      api.open(false);
    } else if (key === "h" && e.shiftKey) {
      e.preventDefault();
      api.open(true);
    }
  });

  return api;
}
