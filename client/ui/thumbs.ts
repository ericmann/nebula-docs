// Thumbnails on /home/ (docs/SPEC.md 8 Phase 4: "the first page rendered small from the stored body by the
// client"; docs/mock/Main.dc.html). For each placeholder sheet of "Recently opened" (a .thumb carrying
// data-doc-id), the head is read, the document is laid out read-only at full page size by the same editor and
// pagination plugin, and a copy of the result is shown under transform: scale(...) computed from the frame and
// pageBox, so the frame holds page 1. One after another, after the fonts; a failure leaves the placeholder. The
// copy is inert: nothing in it is editable or focusable, and the frame stays aria-hidden. No HTML strings (rule 11);
// every size from pageBox and config (rule 22).
import type { Editor } from "@tiptap/core";
import { config } from "../../sp/lib/config";
import { pageBox, type PageSetup } from "../../sp/lib/pagesetup";
import { fromAsciiJson } from "../lib/ascii";
import { createEditor, loadBody } from "../editor/editor";
import { setDocSetup } from "../editor/pageFurniture";
import { fontsReady } from "../platform/fonts";
import { getServer } from "../platform/server";

function frames(n: number): Promise<void> {
  return new Promise((resolve) => {
    const step = (left: number) => {
      if (left <= 0) resolve();
      else requestAnimationFrame(() => step(left - 1));
    };
    step(n);
  });
}

function wait(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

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

// Renders one document's first page into its frame; throws (leaving the placeholder) when anything fails.
async function renderThumb(frame: HTMLElement, docId: number): Promise<void> {
  const head = await getServer().readHead(docId);
  const box = pageBox(head.setup.page, config.page.dpi);
  // The work area: full page size, laid out but not seen.
  const work = document.createElement("div");
  work.className = "nebula-thumb-work";
  work.setAttribute("aria-hidden", "true");
  const sheet = document.createElement("div");
  sheet.className = "nebula-sheet";
  const pages = document.createElement("div");
  pages.className = "nebula-pages";
  sheet.appendChild(pages);
  work.appendChild(sheet);
  document.body.appendChild(work);
  sizeSheet(sheet, head.setup.page);
  let editor: Editor | null = null;
  try {
    editor = createEditor(sheet, { editable: false });
    loadBody(editor, fromAsciiJson(head.body));
    const attrs = editor.state.doc.attrs;
    sheet.style.setProperty("--nebula-doc-font", JSON.stringify(String(attrs.bodyFont)));
    sheet.style.setProperty("--nebula-doc-size", `${Number(attrs.bodySizePt)}pt`);
    sheet.style.setProperty("--nebula-doc-line", String(config.docDefaults.lineHeight));
    setDocSetup(sheet, head.setup);
    await wait(config.paging.debounceMs * 3);
    await frames(2);
    const copy = sheet.cloneNode(true) as HTMLElement;
    for (const el of Array.from(copy.querySelectorAll("[contenteditable]"))) el.setAttribute("contenteditable", "false");
    copy.classList.add("nebula-thumb-sheet");
    copy.setAttribute("inert", "");
    const scale = frame.clientWidth / box.widthPx;
    copy.style.transform = `scale(${scale})`;
    frame.replaceChildren(copy);
    frame.dataset.thumb = "1";
  } finally {
    editor?.destroy();
    work.remove();
  }
}

// Fills every placeholder sheet under a library mount, one after another.
export async function mountThumbnails(root: HTMLElement): Promise<void> {
  const thumbs = Array.from(root.querySelectorAll<HTMLElement>(".thumb[data-doc-id]"));
  if (thumbs.length === 0) return;
  await fontsReady();
  for (const thumb of thumbs) {
    const id = Number(thumb.dataset.docId ?? "");
    const frame = thumb.querySelector<HTMLElement>(".thumb-sheet");
    if (!Number.isInteger(id) || id < 1 || frame === null) continue;
    try {
      await renderThumb(frame, id);
    } catch {
      // The placeholder stays.
    }
  }
}
