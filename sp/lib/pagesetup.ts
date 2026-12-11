// Page geometry (docs/SPEC.md 6.1 "sp/lib/pagesetup.ts", rule 22): the only source of page and margin sizes.
// client/ imports this file (rule 17), so it imports nothing.

export type PageSetup = {
  paper: "letter" | "a4";
  orientation: "portrait" | "landscape";
  marginTopMil: number;
  marginBottomMil: number;
  marginLeftMil: number;
  marginRightMil: number;
};

export type PageBox = {
  widthPx: number;
  heightPx: number;
  top: number;
  right: number;
  bottom: number;
  left: number;
  textWidthPx: number;
  textHeightPx: number;
};

// Paper size in thousandths of an inch, portrait.
function paperMil(paper: "letter" | "a4"): { w: number; h: number } {
  if (paper === "a4") return { w: 8268, h: 11693 };
  return { w: 8500, h: 11000 };
}

function sheetMil(setup: PageSetup): { w: number; h: number } {
  const p = paperMil(setup.paper);
  if (setup.orientation === "landscape") return { w: p.h, h: p.w };
  return p;
}

function px(mil: number, dpi: number): number {
  return Math.round((mil * dpi) / 1000);
}

export function pageBox(setup: PageSetup, dpi: number): PageBox {
  const sheet = sheetMil(setup);
  const widthPx = px(sheet.w, dpi);
  const heightPx = px(sheet.h, dpi);
  const top = px(setup.marginTopMil, dpi);
  const right = px(setup.marginRightMil, dpi);
  const bottom = px(setup.marginBottomMil, dpi);
  const left = px(setup.marginLeftMil, dpi);
  return {
    widthPx: widthPx,
    heightPx: heightPx,
    top: top,
    right: right,
    bottom: bottom,
    left: left,
    textWidthPx: widthPx - left - right,
    textHeightPx: heightPx - top - bottom,
  };
}

// Codes in the order margin_too_small, text_too_narrow, text_too_short.
export function validatePageSetup(setup: PageSetup, marginMinMil: number, textMinMil: number): string[] {
  const codes: string[] = [];
  const margins = [setup.marginTopMil, setup.marginBottomMil, setup.marginLeftMil, setup.marginRightMil];
  let small = false;
  for (const m of margins) {
    if (m < marginMinMil) small = true;
  }
  if (small) codes.push("margin_too_small");
  const sheet = sheetMil(setup);
  if (sheet.w - setup.marginLeftMil - setup.marginRightMil < textMinMil) codes.push("text_too_narrow");
  if (sheet.h - setup.marginTopMil - setup.marginBottomMil < textMinMil) codes.push("text_too_short");
  return codes;
}
