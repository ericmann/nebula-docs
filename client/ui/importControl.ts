// "Import .docx" on /home/ and on a folder page (docs/SPEC.md 6.6 "Import"; docs/mock/Main.dc.html). The server page
// renders the button only when the actor can create documents (rule 7: the client decides nothing); on a folder page
// it carries the folder id in data-folder-id. Pressing it opens a file chooser for .docx files and hands the chosen
// file to the import (client/convert/importDocx.ts, passed in by client/main.ts, since client/ui does not import
// client/convert). createElement only (rule 11).

export const DOCX_ACCEPT = ".docx,application/vnd.openxmlformats-officedocument.wordprocessingml.document";

export type ImportRunner = (file: File, folderId: number | null) => Promise<unknown>;

/** Wires the page's "Import .docx" button, if there is one. Returns the button, or null. */
export function mountImportControl(scope: ParentNode, run: ImportRunner): HTMLButtonElement | null {
  const button = scope.querySelector<HTMLButtonElement>("button[data-import-docx]");
  if (button === null) return null;
  const raw = Number(button.dataset.folderId ?? "");
  const folderId = Number.isInteger(raw) && raw > 0 ? raw : null;

  const input = document.createElement("input");
  input.type = "file";
  input.accept = DOCX_ACCEPT;
  input.hidden = true;
  input.setAttribute("aria-hidden", "true");
  input.tabIndex = -1;
  button.after(input);

  input.addEventListener("change", () => {
    const file = input.files?.[0];
    input.value = "";
    if (file === undefined) return;
    button.disabled = true;
    button.setAttribute("aria-busy", "true");
    void run(file, folderId).finally(() => {
      button.disabled = false;
      button.removeAttribute("aria-busy");
    });
  });
  button.disabled = false;
  button.addEventListener("click", () => {
    if (button.getAttribute("aria-busy") === "true") return;
    input.click();
  });
  return button;
}
