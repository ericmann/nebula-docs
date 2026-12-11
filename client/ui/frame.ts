// The editor frame (docs/mock/Editor.dc.html; docs/SPEC.md 8 Phase 3): a 40 px toolbar row, then the outline
// column, the desk and its one continuous sheet, then a 26 px status bar. Built with createElement and
// textContent only (rule 11). The sheet's width and side margins come from pageBox and nothing else (rule 22).
import "./pages.css";
import { config } from "../../sp/lib/config";
import { pageBox, type PageSetup } from "../../sp/lib/pagesetup";
import { PAGE_SETUP_EVENT } from "../editor/pagination";
import { buildRuler, drawRuler } from "./ruler";

export type Frame = {
  frame: HTMLElement;
  toolbar: HTMLElement;
  outline: HTMLElement;
  desk: HTMLElement;
  ruler: HTMLElement;
  sheet: HTMLElement;
  status: HTMLElement;
};

export function defaultPageSetup(): PageSetup {
  const d = config.docDefaults;
  return {
    paper: d.paper,
    orientation: d.orientation,
    marginTopMil: d.marginMil,
    marginBottomMil: d.marginMil,
    marginLeftMil: d.marginMil,
    marginRightMil: d.marginMil,
  };
}

function el(tag: string, className: string): HTMLElement {
  const node = document.createElement(tag);
  node.className = className;
  return node;
}

export function buildFrame(root: HTMLElement): Frame {
  const frame = el("div", "nebula-frame");

  const toolbar = el("div", "nebula-toolbar");
  toolbar.setAttribute("role", "toolbar");
  toolbar.setAttribute("aria-label", "Formatting");

  const row = el("div", "nebula-row");
  const outline = el("nav", "nebula-outline");
  outline.setAttribute("aria-label", "Outline");
  const desk = el("div", "nebula-desk");
  desk.tabIndex = 0;
  desk.setAttribute("role", "region");
  desk.setAttribute("aria-label", "Document pages");
  const ruler = buildRuler();
  desk.appendChild(ruler);
  const sheet = el("div", "nebula-sheet");
  // The white page boxes, drawn by the pagination plugin behind the text (client/editor/pagination.ts).
  const pages = el("div", "nebula-pages");
  pages.setAttribute("aria-hidden", "true");
  sheet.appendChild(pages);
  desk.appendChild(sheet);
  row.appendChild(outline);
  row.appendChild(desk);

  const status = el("div", "nebula-status");
  status.setAttribute("role", "status");
  status.setAttribute("aria-label", "Document status");

  frame.appendChild(toolbar);
  frame.appendChild(row);
  frame.appendChild(status);
  root.appendChild(frame);
  applyPageSetup({ frame, toolbar, outline, desk, ruler, sheet, status }, defaultPageSetup());
  return { frame, toolbar, outline, desk, ruler, sheet, status };
}

// Sizes the sheet from the page setup: width, side margins, and the top and bottom margins of the page. The
// setup is left on the sheet (data-page-setup) for the pagination plugin, which repaginates on PAGE_SETUP_EVENT.
export function applyPageSetup(f: Frame, setup: PageSetup): void {
  const box = pageBox(setup, config.page.dpi);
  const s = f.sheet.style;
  s.width = box.widthPx + "px";
  s.minHeight = box.heightPx + "px";
  s.paddingLeft = box.left + "px";
  s.paddingRight = box.right + "px";
  s.paddingTop = box.top + "px";
  s.paddingBottom = box.bottom + "px";
  drawRuler(f.ruler, setup);
  f.sheet.dataset.pageSetup = JSON.stringify(setup);
  f.sheet.dispatchEvent(new CustomEvent(PAGE_SETUP_EVENT));
}

// The document's type settings, applied as CSS custom properties on the sheet.
export function applyDocType(f: Frame, bodyFont: string, bodySizePt: number): void {
  const s = f.sheet.style;
  s.setProperty("--nebula-doc-font", JSON.stringify(bodyFont));
  s.setProperty("--nebula-doc-size", bodySizePt + "pt");
  s.setProperty("--nebula-doc-line", String(config.docDefaults.lineHeight));
}

export function showStatusLine(f: Frame, text: string): void {
  f.status.textContent = text;
}
