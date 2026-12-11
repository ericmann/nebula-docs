// Zoom (docs/SPEC.md 6.5 "Zoom"; rule 22). The page stack (the sheet) is scaled with a CSS transform from its top
// left corner, never with the zoom property, inside a box sized to the scaled stack so the desk scrolls over exactly
// what is shown. Layout, line breaks and page breaks never change with the scale. "Two pages" also lays the pages
// out two to a row: the editor becomes a two-column, row-wrapping multicolumn box whose column height is one page
// pitch (switched off while the pagination plugin measures), and the page boxes and the overlay are moved from
// their one-column places to their places in the pairs. The desk width comes from a ResizeObserver on the desk.
import type { Editor } from "@tiptap/core";
import { config } from "../../sp/lib/config";
import { fitWidthScale, twoPagesScale } from "../lib/zoom";
import { boxOf } from "../editor/pagination";

export const ZOOM_EVENT = "nebula-zoom";

// The desk's side padding around the pages, as in the mock (padding: 0 24px).
const DESK_PADDING = 24;

export type ZoomState = { mode: "step" | "fit" | "two"; zoomPct: number; scale: number; label: string };

export type ZoomControl = { select: HTMLSelectElement; set: (value: string) => void; state: () => ZoomState };

let twoPageRules: CSSStyleSheet | null = null;

// The two-page layout rules: a constructed style sheet (no HTML strings, rule 11), adopted once.
function adoptTwoPageRules(): void {
  if (twoPageRules !== null || typeof CSSStyleSheet === "undefined") return;
  const sheet = new CSSStyleSheet();
  sheet.insertRule(
    `.nebula-sheet.nebula-two-pages { width: calc(2 * var(--nebula-page-w) + var(--nebula-gap)) !important; min-height: var(--nebula-two-h) !important; }`,
  );
  sheet.insertRule(
    `.nebula-sheet.nebula-two-pages > .nebula-editor:not(.nebula-measuring) { column-count: 2; column-gap: var(--nebula-col-gap); column-fill: auto; column-height: var(--nebula-pitch); column-wrap: wrap; row-gap: 0; }`,
  );
  sheet.insertRule(`.nebula-sheet.nebula-two-pages > .nebula-editor.nebula-measuring { width: var(--nebula-text-w); }`);
  document.adoptedStyleSheets = [...document.adoptedStyleSheets, sheet];
  twoPageRules = sheet;
}

// Writes a style property only when it changes, so the observers below do not wake themselves.
function write(el: HTMLElement, prop: "top" | "left", value: string): void {
  if (el.style[prop] !== value) el.style[prop] = value;
}

function px(value: string): number {
  const n = parseFloat(value);
  return Number.isFinite(n) ? n : 0;
}

export function createZoomControl(editor: Editor): ZoomControl | null {
  const view = editor.view;
  const sheet = (view.dom as HTMLElement).parentElement;
  if (sheet === null || !sheet.classList.contains("nebula-sheet")) return null;
  const desk = sheet.parentElement;
  if (desk === null) return null;

  // The sheet stays where it is (notices are placed next to it); its margins give it the scaled stack's footprint.
  sheet.style.transformOrigin = "0 0";

  let state: ZoomState = { mode: "step", zoomPct: 100, scale: 1, label: "100%" };

  const select = document.createElement("select");
  select.className = "nebula-control nebula-zoom-select";
  select.setAttribute("aria-label", "Zoom");
  for (const step of config.zoom.steps) {
    const o = document.createElement("option");
    o.value = String(step);
    o.textContent = `${step}%`;
    select.appendChild(o);
  }
  for (const [value, label] of [
    ["fit", "Fit width"],
    ["two", "Two pages"],
  ]) {
    const o = document.createElement("option");
    o.value = value ?? "";
    o.textContent = label ?? "";
    select.appendChild(o);
  }
  select.value = "100";

  const two = () => state.mode === "two";

  // Moves page boxes and overlay pieces between their one-column places and their places in the pairs.
  const remap = () => {
    const box = boxOf(view);
    const pitch = box.heightPx + config.page.gapPx;
    const layers = sheet.querySelectorAll<HTMLElement>(":scope > .nebula-pages, :scope > .nebula-page-overlay");
    for (const layer of Array.from(layers)) {
      for (const child of Array.from(layer.children)) {
        const el = child as HTMLElement;
        // A piece the plugin (re)drew carries its one-column place; one this function moved carries data-two-top.
        const fresh = el.dataset.twoTop === undefined || el.style.top !== el.dataset.twoTop;
        if (fresh) {
          el.dataset.oneTop = el.style.top;
          el.dataset.oneLeft = el.style.left;
          delete el.dataset.twoTop;
        }
        if (!two()) {
          if (!fresh) {
            write(el, "top", el.dataset.oneTop ?? "");
            write(el, "left", el.dataset.oneLeft ?? "");
            delete el.dataset.twoTop;
          }
          continue;
        }
        const oneTop = px(el.dataset.oneTop ?? "");
        const oneLeft = px(el.dataset.oneLeft ?? "");
        const index = Math.max(0, Math.floor(oneTop / pitch));
        const row = Math.floor(index / 2);
        const col = index % 2;
        write(el, "top", `${oneTop - index * pitch + row * pitch}px`);
        write(el, "left", `${oneLeft + col * (box.widthPx + config.page.gapPx)}px`);
        el.dataset.twoTop = el.style.top;
      }
    }
  };

  // The transform leaves the sheet's layout box unscaled, so its margins make up the difference: the desk then
  // scrolls over exactly the scaled stack, centered while it is narrower than the desk.
  const sizeBox = () => {
    const w = sheet.offsetWidth;
    const h = sheet.offsetHeight;
    const s = sheet.style;
    if (state.scale === 1) {
      s.marginLeft = "";
      s.marginRight = "";
      s.marginBottom = "";
      return;
    }
    s.marginLeft = `max(0px, calc((100% - ${w * state.scale}px) / 2))`;
    s.marginRight = `${w * state.scale - w}px`;
    s.marginBottom = `${h * state.scale - h}px`;
  };

  const layoutVars = () => {
    const box = boxOf(view);
    const gap = config.page.gapPx;
    const pitch = box.heightPx + gap;
    const count = Number(sheet.closest<HTMLElement>("[data-nebula-mount]")?.dataset.pageCount ?? "1") || 1;
    const rows = Math.ceil(count / 2);
    const s = sheet.style;
    s.setProperty("--nebula-page-w", `${box.widthPx}px`);
    s.setProperty("--nebula-gap", `${gap}px`);
    s.setProperty("--nebula-pitch", `${pitch}px`);
    s.setProperty("--nebula-col-gap", `${box.right + gap + box.left}px`);
    s.setProperty("--nebula-text-w", `${box.textWidthPx}px`);
    s.setProperty("--nebula-two-h", `${rows * pitch - gap}px`);
  };

  const apply = () => {
    const box = boxOf(view);
    const deskWidth = desk.clientWidth;
    let scale = state.zoomPct / 100;
    if (state.mode === "fit") scale = fitWidthScale(deskWidth, box.widthPx, DESK_PADDING);
    if (state.mode === "two") scale = twoPagesScale(deskWidth, box.widthPx, config.page.gapPx, DESK_PADDING);
    const pct = Math.round(scale * 100);
    const label = state.mode === "fit" ? `Fit width · ${pct}%` : state.mode === "two" ? `Two pages · ${pct}%` : `${pct}%`;
    state = { ...state, scale, label };
    if (two()) adoptTwoPageRules();
    layoutVars();
    sheet.classList.toggle("nebula-two-pages", two());
    sheet.style.transform = scale === 1 ? "" : `scale(${scale})`;
    desk.style.setProperty("--nebula-scale", String(scale));
    remap();
    sizeBox();
    desk.dataset.zoomLabel = label;
    desk.dispatchEvent(new CustomEvent(ZOOM_EVENT, { detail: { label, scale } }));
  };

  const set = (value: string) => {
    if (value === "fit") state = { ...state, mode: "fit" };
    else if (value === "two") state = { ...state, mode: "two" };
    else {
      const pct = Number(value);
      if (!config.zoom.steps.includes(pct)) return;
      state = { ...state, mode: "step", zoomPct: pct };
    }
    if (select.value !== value) select.value = value;
    apply();
  };

  select.addEventListener("change", () => set(select.value));

  // Keep the box, the pairs and the fitted scales current as the stack, the pages and the desk change.
  if (typeof ResizeObserver !== "undefined") {
    new ResizeObserver(() => sizeBox()).observe(sheet);
    new ResizeObserver(() => {
      if (state.mode !== "step") apply();
    }).observe(desk);
  }
  const pending = { frame: 0 };
  const watch = new MutationObserver(() => {
    if (pending.frame !== 0) return;
    pending.frame = requestAnimationFrame(() => {
      pending.frame = 0;
      layoutVars();
      remap();
      sizeBox();
    });
  });
  const root = sheet.closest<HTMLElement>("[data-nebula-mount]");
  if (root !== null) watch.observe(root, { attributes: true, attributeFilter: ["data-page-count"] });
  watch.observe(sheet, { childList: true, subtree: false });
  for (const layer of Array.from(sheet.querySelectorAll(":scope > .nebula-pages"))) {
    watch.observe(layer, { childList: true, subtree: true, attributes: true, attributeFilter: ["style"] });
  }
  // The overlay is created by the pagination plugin on its first run; observe it once it exists.
  const overlayWatch = new MutationObserver(() => {
    const overlay = sheet.querySelector(":scope > .nebula-page-overlay");
    if (overlay === null) return;
    watch.observe(overlay, { childList: true, subtree: false, attributes: true, attributeFilter: ["style"] });
    overlayWatch.disconnect();
  });
  overlayWatch.observe(sheet, { childList: true });

  apply();
  return { select, set, state: () => state };
}
