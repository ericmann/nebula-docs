// The running header, the footer and page numbers (docs/SPEC.md 6.5 "Header and footer"; docs/mock/Editor.dc.html).
// Drawn on the page boxes behind the text, never in the document (rule 21), with textContent only (rule 11), and
// positioned from pageBox only: the mock's 44 px in a 96 px margin is half the margin less a quarter line.
import { config } from "../../sp/lib/config";
import type { PageBox } from "../../sp/lib/pagesetup";
import type { DocSetup, FooterKind } from "../../sp/lib/types";

// The event that asks the pagination plugin to repaginate after the page setup or the furniture changed.
export const PAGE_SETUP_EVENT = "nebula-page-setup";

export type Furniture = { headerText: string; footerKind: FooterKind; firstPageDifferent: boolean };

// The furniture's line height in px (Geist 11 px on 16 px lines, as in the mock).
const LINE = 16;

// What each footer kind prints on page `n` of `count` (null: no footer). A lookup, so the kinds are never compared
// as literals here (rule 7 keeps such comparisons in the policy).
const FOOTERS: Record<FooterKind, ((n: number, count: number) => string) | null> = {
  number_center: (n) => String(n),
  x_of_y_right: (n, count) => `Page ${n} of ${count}`,
  none: null,
};

const ALIGN: Record<FooterKind, string> = { number_center: "center", x_of_y_right: "right", none: "left" };

function defaults(): Furniture {
  const d = config.docDefaults;
  return { headerText: "", footerKind: d.footerKind, firstPageDifferent: d.firstPageDifferent };
}

// The furniture last set on the sheet (data-doc-setup), or the document defaults.
export function furnitureOf(sheet: HTMLElement): Furniture {
  const raw = sheet.dataset.docSetup;
  if (raw === undefined || raw === "") return defaults();
  try {
    const parsed = JSON.parse(raw) as Partial<Furniture>;
    const base = defaults();
    return {
      headerText: typeof parsed.headerText === "string" ? parsed.headerText : base.headerText,
      footerKind: parsed.footerKind !== undefined && parsed.footerKind in FOOTERS ? parsed.footerKind : base.footerKind,
      firstPageDifferent: typeof parsed.firstPageDifferent === "boolean" ? parsed.firstPageDifferent : base.firstPageDifferent,
    };
  } catch {
    return defaults();
  }
}

// Leaves a document's setup on the sheet for the pagination plugin and asks it to repaginate.
export function setDocSetup(sheet: HTMLElement, setup: DocSetup): void {
  sheet.dataset.pageSetup = JSON.stringify(setup.page);
  sheet.dataset.docSetup = JSON.stringify({
    headerText: setup.headerText,
    footerKind: setup.footerKind,
    firstPageDifferent: setup.firstPageDifferent,
  });
  sheet.dispatchEvent(new CustomEvent(PAGE_SETUP_EVENT));
}

function line(className: string, text: string, box: PageBox, edge: "top" | "bottom", align: string): HTMLElement {
  const el = document.createElement("div");
  el.className = className;
  el.textContent = text;
  const s = el.style;
  s.left = `${box.left}px`;
  s.right = `${box.right}px`;
  s.textAlign = align;
  const margin = edge === "top" ? box.top : box.bottom;
  s.setProperty(edge, `${Math.round(margin / 2 - LINE / 4)}px`);
  return el;
}

// Draws page n's header and footer into its page box (replacing what was there).
export function drawFurniture(page: HTMLElement, n: number, count: number, box: PageBox, f: Furniture): void {
  for (const old of Array.from(page.querySelectorAll(":scope > .nebula-page-header, :scope > .nebula-page-footer"))) old.remove();
  const plainFirst = n === 1 && f.firstPageDifferent;
  if (!plainFirst && f.headerText.trim() !== "") {
    page.appendChild(line("nebula-page-header", f.headerText, box, "top", "left"));
  }
  const footer = FOOTERS[f.footerKind];
  if (footer === null) return;
  // On a plain first page only the page number prints.
  const text = plainFirst ? String(n) : footer(n, count);
  page.appendChild(line("nebula-page-footer", text, box, "bottom", ALIGN[f.footerKind]));
}
