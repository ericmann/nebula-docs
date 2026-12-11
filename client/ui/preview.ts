// The read-only preview of a past version (docs/SPEC.md 6.3 /d/[id]/history/[rev]/; docs/mock/History.dc.html):
// a mount of kind "preview" carrying data-doc-id and data-rev. The version is read with getServer().readSnapshot
// and laid out with the editor's schema, fonts and pagination, not editable, under the line "Read-only preview".
// No toolbar, outline, lock, saver or draft buffer: it never acquires the lock and never saves. Built with
// createElement and textContent only (rule 11); sizes from pageBox (rule 22).
import type { Editor } from "@tiptap/core";
import { config } from "../../sp/lib/config";
import { pageBox, type PageSetup } from "../../sp/lib/pagesetup";
import { fromAsciiJson } from "../lib/ascii";
import { createEditor, loadBody } from "../editor/editor";
import { setDocSetup } from "../editor/pageFurniture";
import { fontsReady } from "../platform/fonts";
import { getServer } from "../platform/server";

function sizeSheet(sheet: HTMLElement, setup: PageSetup): void {
  const box = pageBox(setup, config.page.dpi);
  const s = sheet.style;
  s.width = `${box.widthPx}px`;
  s.minHeight = `${box.heightPx}px`;
  s.paddingLeft = `${box.left}px`;
  s.paddingRight = `${box.right}px`;
  s.paddingTop = `${box.top}px`;
  s.paddingBottom = `${box.bottom}px`;
}

export type Preview = { editor: Editor };

export function mountPreview(root: HTMLElement): Preview | null {
  const docId = Number(root.dataset.docId ?? "");
  const rev = Number(root.dataset.rev ?? "");
  if (!Number.isInteger(docId) || docId < 1 || !Number.isInteger(rev) || rev < 1) return null;

  const wrap = document.createElement("div");
  wrap.className = "nebula-preview";
  const line = document.createElement("p");
  line.className = "nebula-preview-line";
  line.setAttribute("role", "status");
  line.textContent = "Read-only preview";
  const desk = document.createElement("div");
  desk.className = "nebula-desk nebula-preview-desk";
  desk.setAttribute("role", "region");
  desk.setAttribute("aria-label", "Version pages");
  const sheet = document.createElement("div");
  sheet.className = "nebula-sheet nebula-fonts-pending";
  const pages = document.createElement("div");
  pages.className = "nebula-pages";
  pages.setAttribute("aria-hidden", "true");
  sheet.appendChild(pages);
  desk.appendChild(sheet);
  wrap.appendChild(line);
  wrap.appendChild(desk);
  root.appendChild(wrap);

  const editor = createEditor(sheet, { editable: false });
  // The read-only text is a named textbox, like the editor's (docs/SPEC.md 6.6).
  const props = editor.options.editorProps;
  const attrs = typeof props.attributes === "object" && props.attributes !== null ? props.attributes : {};
  editor.setOptions({ editorProps: { ...props, attributes: { ...attrs, role: "textbox", "aria-multiline": "true", "aria-readonly": "true", "aria-label": "Version text" } } });
  const fonts = fontsReady().then(() => sheet.classList.remove("nebula-fonts-pending"));
  void getServer()
    .readSnapshot(docId, rev)
    .then((version) => {
      loadBody(editor, fromAsciiJson(version.body));
      const attrs = editor.state.doc.attrs;
      sheet.style.setProperty("--nebula-doc-font", JSON.stringify(String(attrs.bodyFont)));
      sheet.style.setProperty("--nebula-doc-size", `${Number(attrs.bodySizePt)}pt`);
      sheet.style.setProperty("--nebula-doc-line", String(config.docDefaults.lineHeight));
      sizeSheet(sheet, version.setup.page);
      setDocSetup(sheet, version.setup);
      return fonts.then(() => {
        root.dataset.nebulaLoaded = "1";
      });
    })
    .catch(() => {
      line.textContent = "This version could not be loaded.";
      void fonts.then(() => {
        root.dataset.nebulaLoaded = "error";
      });
    });
  return { editor };
}
