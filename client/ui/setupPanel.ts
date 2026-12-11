// The Page setup panel (docs/SPEC.md 6.5 "Page setup panel"; docs/mock/Print.dc.html): a 320 px aside on the right
// of the desk with paper, orientation, the four margins, header, footer and the first-page rule, and an Export
// section whose buttons the print and Word tasks wire. Every change is validated with the core's rules and the
// limits from config, applied to the open document at once (it repaginates), and saved through
// getServer().saveSetup after a pause; without caps.edit the fields are read-only. While the panel is open dashed
// margin guides are drawn on every page; they never print. createElement and textContent only (rule 11).
import { config } from "../../sp/lib/config";
import { pageBox, validatePageSetup, type PageSetup } from "../../sp/lib/pagesetup";
import type { DocSetup, FooterKind } from "../../sp/lib/types";
import { setDocSetup } from "../editor/pageFurniture";
import { printDocument } from "../platform/print";
import { getServer } from "../platform/server";
import { openDialog } from "./dialog";
import { applyPageSetup, type Frame } from "./frame";

// Asks the panel to open; sent (bubbling) by the toolbar's "Page setup" and the status bar's paper line.
export const OPEN_PANEL_EVENT = "nebula-open-panel";

export type SetupPanel = {
  element: HTMLElement;
  open: () => void;
  close: () => void;
  isOpen: () => boolean;
  // The Export section (the converter's progress line goes in it).
  exportBox: HTMLElement;
  // Rewrites the export sentence for the document's current page count.
  setPageCount: (n: number) => void;
};

/** The Export section's sentence for a page count (docs/SPEC.md 6.6 "Export"). */
export function exportSentence(pages: number): string {
  const what = pages === 1 ? "this 1 page as it appears here" : `these ${String(pages)} pages as they appear here`;
  return `Printing sends ${what}: same line breaks, same page breaks. The Word file keeps structure, and Word lays it out again with its own fonts.`;
}

type Side = "marginTopMil" | "marginBottomMil" | "marginLeftMil" | "marginRightMil";

const SIDES: { key: Side; label: string }[] = [
  { key: "marginTopMil", label: "Top" },
  { key: "marginBottomMil", label: "Bottom" },
  { key: "marginLeftMil", label: "Left" },
  { key: "marginRightMil", label: "Right" },
];

const PAPERS: { value: PageSetup["paper"]; label: string }[] = [
  { value: "letter", label: "Letter, 8.5 x 11 in" },
  { value: "a4", label: "A4, 210 x 297 mm" },
];

const FOOTERS: { value: FooterKind; label: string }[] = [
  { value: "number_center", label: "Page number, centered" },
  { value: "x_of_y_right", label: "Page X of Y, right" },
  { value: "none", label: "None" },
];

// Thousandths of an inch in a millimeter, a centimeter and an inch.
const MIL_PER_MM = 1000 / 25.4;
const MIL_PER_CM = 1000 / 2.54;
const MIL_PER_IN = 1000;

function trim(n: number, digits: number): string {
  return String(Number(n.toFixed(digits)));
}

// A length for display in the paper's unit: inches for Letter, millimeters for A4.
export function formatMil(mil: number, paper: PageSetup["paper"]): string {
  if (paper === "a4") return `${trim(mil / MIL_PER_MM, 1)} mm`;
  return `${trim(mil / MIL_PER_IN, 2)} in`;
}

// "1 in", "1.5in", "25 mm", "2.5 cm" or a bare number in the paper's unit, as whole mil; null when unreadable.
export function parseMil(text: string, paper: PageSetup["paper"]): number | null {
  const m = /^\s*(\d+(?:\.\d+)?|\.\d+)\s*(in|"|mm|cm)?\s*$/i.exec(text);
  if (m === null) return null;
  const value = Number(m[1]);
  let unit = (m[2] ?? "").toLowerCase();
  if (unit === "") unit = paper === "a4" ? "mm" : "in";
  if (unit === "mm") return Math.round(value * MIL_PER_MM);
  if (unit === "cm") return Math.round(value * MIL_PER_CM);
  return Math.round(value * MIL_PER_IN);
}

// "Letter · 8.5 x 11 in · 1 in margins" (the status bar's paper line).
export function paperLine(setup: PageSetup): string {
  const name = setup.paper === "a4" ? "A4" : "Letter";
  // pageBox at 1000 dots per inch gives the sheet in mil.
  const sheet = pageBox(setup, MIL_PER_IN);
  const across = formatMil(sheet.widthPx, setup.paper).split(" ")[0] ?? "";
  const down = formatMil(sheet.heightPx, setup.paper);
  const m = setup.marginTopMil;
  const same = setup.marginBottomMil === m && setup.marginLeftMil === m && setup.marginRightMil === m;
  const margins = same ? `${formatMil(m, setup.paper)} margins` : "custom margins";
  return `${name} · ${across} x ${down} · ${margins}`;
}

function field(labelText: string, control: HTMLElement, id: string): { wrap: HTMLElement; error: HTMLElement } {
  const wrap = document.createElement("div");
  wrap.className = "nebula-setup-field";
  const label = document.createElement("label");
  label.htmlFor = id;
  label.textContent = labelText;
  control.id = id;
  const error = document.createElement("p");
  error.className = "nebula-setup-error";
  error.setAttribute("role", "alert");
  error.hidden = true;
  wrap.appendChild(label);
  wrap.appendChild(control);
  wrap.appendChild(error);
  return { wrap, error };
}

function selectOf(options: { value: string; label: string }[]): HTMLSelectElement {
  const s = document.createElement("select");
  s.className = "nebula-setup-control";
  for (const o of options) {
    const opt = document.createElement("option");
    opt.value = o.value;
    opt.textContent = o.label;
    s.appendChild(opt);
  }
  return s;
}

function textInput(): HTMLInputElement {
  const input = document.createElement("input");
  input.type = "text";
  input.className = "nebula-setup-control";
  return input;
}

function showError(el: HTMLElement, text: string): void {
  el.textContent = text;
  el.hidden = text === "";
}

// Shows a short notice (the Firefox print notice) and resolves when it is dismissed.
export function notifyThenContinue(text: string): Promise<void> {
  return new Promise((resolve) => {
    const dialog = openDialog(
      "Print",
      (body) => {
        const p = document.createElement("p");
        p.className = "nebula-dialog-text";
        p.textContent = text;
        body.appendChild(p);
      },
      [
        {
          label: "Continue",
          primary: true,
          onPress: () => {
            dialog.close();
            resolve();
          },
        },
      ],
    );
  });
}

export type SetupPanelOptions = {
  frame: Frame;
  docId: number | null;
  setup: DocSetup;
  canEdit: boolean;
  // With caps.exportDoc: builds and downloads the Word file for the current setup. Absent, the button is not shown.
  exportWord?: (setup: DocSetup) => Promise<void>;
  pageCount?: number;
};

export function buildSetupPanel(options: SetupPanelOptions): SetupPanel {
  const { frame, docId, canEdit } = options;
  let current: DocSetup = { ...options.setup, page: { ...options.setup.page } };
  let orientation: PageSetup["orientation"] = current.page.orientation;
  let saveTimer: ReturnType<typeof setTimeout> | null = null;

  const aside = document.createElement("aside");
  aside.className = "nebula-setup-panel";
  aside.setAttribute("aria-label", "Page setup");
  aside.hidden = true;

  const head = document.createElement("div");
  head.className = "nebula-setup-head";
  const title = document.createElement("h2");
  title.textContent = "Page setup";
  const done = document.createElement("button");
  done.type = "button";
  done.className = "nebula-setup-done";
  done.textContent = "Done";
  head.appendChild(title);
  head.appendChild(done);
  aside.appendChild(head);

  const paper = selectOf(PAPERS);
  const paperField = field("Paper", paper, "nebula-setup-paper");
  aside.appendChild(paperField.wrap);

  const orientWrap = document.createElement("div");
  orientWrap.className = "nebula-setup-field";
  const orientLabel = document.createElement("div");
  orientLabel.className = "nebula-setup-label";
  orientLabel.id = "nebula-setup-orientation";
  orientLabel.textContent = "Orientation";
  const orientGroup = document.createElement("div");
  orientGroup.className = "nebula-setup-segments";
  orientGroup.setAttribute("role", "group");
  orientGroup.setAttribute("aria-labelledby", orientLabel.id);
  const portrait = document.createElement("button");
  portrait.type = "button";
  portrait.textContent = "Portrait";
  const landscape = document.createElement("button");
  landscape.type = "button";
  landscape.textContent = "Landscape";
  orientGroup.appendChild(portrait);
  orientGroup.appendChild(landscape);
  orientWrap.appendChild(orientLabel);
  orientWrap.appendChild(orientGroup);
  aside.appendChild(orientWrap);

  const grid = document.createElement("div");
  grid.className = "nebula-setup-margins";
  const margins = new Map<Side, { input: HTMLInputElement; error: HTMLElement }>();
  for (const side of SIDES) {
    const input = textInput();
    input.inputMode = "decimal";
    const f = field(side.label, input, `nebula-setup-${side.key}`);
    margins.set(side.key, { input, error: f.error });
    grid.appendChild(f.wrap);
  }
  aside.appendChild(grid);

  const header = textInput();
  const headerField = field("Header", header, "nebula-setup-header");
  aside.appendChild(headerField.wrap);

  const footer = selectOf(FOOTERS);
  const footerField = field("Footer", footer, "nebula-setup-footer");
  aside.appendChild(footerField.wrap);

  const firstLabel = document.createElement("label");
  firstLabel.className = "nebula-setup-check";
  const first = document.createElement("input");
  first.type = "checkbox";
  firstLabel.appendChild(first);
  firstLabel.appendChild(document.createTextNode(" No header on the first page"));
  aside.appendChild(firstLabel);

  const note = document.createElement("p");
  note.className = "nebula-setup-note";
  note.textContent = "The document repaginates as you change these. The dashed lines are the margins and do not print.";
  aside.appendChild(note);

  const saveError = document.createElement("p");
  saveError.className = "nebula-setup-error";
  saveError.setAttribute("role", "alert");
  saveError.hidden = true;
  aside.appendChild(saveError);

  const exportBox = document.createElement("div");
  exportBox.className = "nebula-setup-export";
  const exportTitle = document.createElement("h2");
  exportTitle.textContent = "Export";
  const printButton = document.createElement("button");
  printButton.type = "button";
  printButton.className = "nebula-setup-primary";
  printButton.dataset.export = "print";
  printButton.textContent = "Print or save as PDF";
  const wordButton = document.createElement("button");
  wordButton.type = "button";
  wordButton.className = "nebula-setup-secondary";
  wordButton.dataset.export = "docx";
  wordButton.textContent = "Download Word file (.docx)";
  const exportNote = document.createElement("p");
  exportNote.className = "nebula-setup-note";
  exportNote.textContent = exportSentence(options.pageCount ?? 1);
  const exportError = document.createElement("p");
  exportError.className = "nebula-setup-error";
  exportError.setAttribute("role", "alert");
  exportError.hidden = true;
  exportBox.appendChild(exportTitle);
  exportBox.appendChild(printButton);
  const exportWord = options.exportWord;
  if (exportWord !== undefined) {
    exportBox.appendChild(wordButton);
    wordButton.addEventListener("click", () => {
      if (wordButton.disabled) return;
      wordButton.disabled = true;
      showError(exportError, "");
      exportWord(current)
        .catch(() => showError(exportError, "The Word file could not be made. Try again."))
        .finally(() => {
          wordButton.disabled = false;
        });
    });
  }
  exportBox.appendChild(exportNote);
  exportBox.appendChild(exportError);
  aside.appendChild(exportBox);

  printButton.addEventListener("click", () => {
    void printDocument(current.page, { notify: notifyThenContinue });
  });

  const row = frame.desk.parentElement;
  if (row !== null) row.appendChild(aside);

  const controls: (HTMLInputElement | HTMLSelectElement | HTMLButtonElement)[] = [paper, portrait, landscape, header, footer, first];
  for (const m of margins.values()) controls.push(m.input);
  for (const c of controls) c.disabled = !canEdit;

  // The fields show the current setup.
  const fill = () => {
    paper.value = current.page.paper;
    orientation = current.page.orientation;
    portrait.setAttribute("aria-pressed", String(orientation === "portrait"));
    landscape.setAttribute("aria-pressed", String(orientation === "landscape"));
    for (const side of SIDES) {
      const m = margins.get(side.key);
      if (m !== undefined) m.input.value = formatMil(current.page[side.key], current.page.paper);
    }
    header.value = current.headerText;
    footer.value = current.footerKind;
    first.checked = current.firstPageDifferent;
  };

  const guides = () => {
    const box = pageBox(current.page, config.page.dpi);
    const s = frame.sheet.style;
    s.setProperty("--nebula-guide-top", `${box.top}px`);
    s.setProperty("--nebula-guide-right", `${box.right}px`);
    s.setProperty("--nebula-guide-bottom", `${box.bottom}px`);
    s.setProperty("--nebula-guide-left", `${box.left}px`);
    frame.sheet.classList.toggle("nebula-guides", !aside.hidden);
  };

  const apply = (setup: DocSetup) => {
    applyPageSetup(frame, setup.page);
    setDocSetup(frame.sheet, setup);
    guides();
  };

  const scheduleSave = () => {
    if (!canEdit || docId === null) return;
    if (saveTimer !== null) clearTimeout(saveTimer);
    const toSave = current;
    saveTimer = setTimeout(() => {
      saveTimer = null;
      showError(saveError, "");
      getServer()
        .saveSetup(docId, toSave)
        .catch(() => showError(saveError, "The page setup was not saved. Change a field to try again."));
    }, config.save.idleMs);
  };

  // Reads every field, validates, and on success applies and saves; errors appear as sentences by their fields.
  const change = () => {
    const paperValue = paper.value === "a4" ? "a4" : "letter";
    const page: PageSetup = { ...current.page, paper: paperValue, orientation };
    let readable = true;
    for (const side of SIDES) {
      const m = margins.get(side.key);
      if (m === undefined) continue;
      showError(m.error, "");
      // A paper change keeps the margins: they are re-read in the old paper's unit.
      const mil = parseMil(m.input.value, current.page.paper);
      if (mil === null) {
        showError(m.error, "Enter a size such as 1 in or 25 mm.");
        readable = false;
        continue;
      }
      page[side.key] = mil;
    }
    const footerValue = FOOTERS.find((f) => f.value === footer.value)?.value ?? current.footerKind;
    const next: DocSetup = { page, headerText: header.value, footerKind: footerValue, firstPageDifferent: first.checked };
    showError(headerField.error, "");
    if (next.headerText.trim().length > config.limits.headerMax) {
      showError(headerField.error, `The header can be at most ${config.limits.headerMax} characters.`);
      readable = false;
    }
    if (!readable) return;
    const codes = validatePageSetup(page, config.page.marginMinMil, config.page.textMinMil);
    if (codes.includes("margin_too_small")) {
      for (const side of SIDES) {
        const m = margins.get(side.key);
        if (m !== undefined && page[side.key] < config.page.marginMinMil) {
          showError(m.error, `Margins must be at least ${formatMil(config.page.marginMinMil, page.paper)}.`);
        }
      }
    }
    if (codes.includes("text_too_narrow")) {
      for (const key of ["marginLeftMil", "marginRightMil"] as Side[]) {
        const m = margins.get(key);
        if (m !== undefined && m.error.hidden) showError(m.error, "The left and right margins leave too little room for text.");
      }
    }
    if (codes.includes("text_too_short")) {
      for (const key of ["marginTopMil", "marginBottomMil"] as Side[]) {
        const m = margins.get(key);
        if (m !== undefined && m.error.hidden) showError(m.error, "The top and bottom margins leave too little room for text.");
      }
    }
    if (codes.length > 0) return;
    current = next;
    fill();
    apply(current);
    scheduleSave();
  };

  paper.addEventListener("change", change);
  footer.addEventListener("change", change);
  first.addEventListener("change", change);
  header.addEventListener("change", change);
  for (const m of margins.values()) m.input.addEventListener("change", change);
  portrait.addEventListener("click", () => {
    orientation = "portrait";
    change();
  });
  landscape.addEventListener("click", () => {
    orientation = "landscape";
    change();
  });

  const open = () => {
    aside.hidden = false;
    guides();
  };
  const close = () => {
    aside.hidden = true;
    guides();
  };
  done.addEventListener("click", close);
  frame.frame.addEventListener(OPEN_PANEL_EVENT, (e) => {
    const which = (e as CustomEvent<string>).detail;
    if (which === "setup") open();
  });

  fill();
  apply(current);
  return {
    element: aside,
    open,
    close,
    isOpen: () => !aside.hidden,
    exportBox,
    setPageCount: (n: number) => {
      exportNote.textContent = exportSentence(n);
    },
  };
}
