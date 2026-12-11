// The ruler above the pages (docs/SPEC.md 6.5 "Geometry"; docs/mock/Editor.dc.html): a sticky 20 px strip, hidden
// from assistive technology, exactly as wide as the page, with the side margins shaded and numbered ticks across
// the text width, in inches for Letter and centimeters for A4. Every position comes from pageBox and
// config.page.dpi (rule 22); it is built with createElement and textContent only (rule 11). It sits in the desk's
// scroll area, so it follows horizontal scroll; the zoom scale reaches it through --nebula-scale.
import { config } from "../../sp/lib/config";
import { pageBox, type PageSetup } from "../../sp/lib/pagesetup";

// Centimeters in an inch.
const CM_PER_INCH = 2.54;

export function buildRuler(): HTMLElement {
  const ruler = document.createElement("div");
  ruler.className = "nebula-ruler";
  ruler.setAttribute("aria-hidden", "true");
  const bar = document.createElement("div");
  bar.className = "nebula-ruler-bar";
  ruler.appendChild(bar);
  return ruler;
}

function span(className: string, widthPx: number): HTMLElement {
  const el = document.createElement("span");
  el.className = className;
  el.style.width = `${widthPx}px`;
  return el;
}

// Redraws the ruler for a page setup.
export function drawRuler(ruler: HTMLElement, setup: PageSetup): void {
  const bar = ruler.querySelector<HTMLElement>(":scope > .nebula-ruler-bar");
  if (bar === null) return;
  const box = pageBox(setup, config.page.dpi);
  const unitPx = setup.paper === "a4" ? config.page.dpi / CM_PER_INCH : config.page.dpi;
  bar.replaceChildren();
  bar.style.width = `${box.widthPx}px`;
  bar.dataset.unit = setup.paper === "a4" ? "cm" : "in";
  bar.appendChild(span("nebula-ruler-margin", box.left));
  const text = span("nebula-ruler-text", box.textWidthPx);
  const whole = Math.floor(box.textWidthPx / unitPx);
  for (let i = 1; i <= whole; i++) {
    const tick = span("nebula-ruler-tick", unitPx);
    tick.textContent = String(i);
    text.appendChild(tick);
  }
  bar.appendChild(text);
  bar.appendChild(span("nebula-ruler-margin", box.right));
}
