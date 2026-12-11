import { describe, expect, it } from "vitest";
import { config } from "../../sp/lib/config";
import { pageBox, validatePageSetup, type PageSetup } from "../../sp/lib/pagesetup";

const dpi = config.page.dpi;
const m = config.docDefaults.marginMil;
const letter: PageSetup = { paper: "letter", orientation: "portrait", marginTopMil: m, marginBottomMil: m, marginLeftMil: m, marginRightMil: m };

describe("pageBox", () => {
  it("Letter portrait is 816 by 1056 with a 624 by 864 text box", () => {
    const b = pageBox(letter, dpi);
    expect([b.widthPx, b.heightPx, b.textWidthPx, b.textHeightPx]).toEqual([816, 1056, 624, 864]);
    expect([b.top, b.right, b.bottom, b.left]).toEqual([96, 96, 96, 96]);
  });
  it("A4 portrait is 794 by 1123", () => {
    const b = pageBox({ ...letter, paper: "a4" }, dpi);
    expect([b.widthPx, b.heightPx]).toEqual([794, 1123]);
  });
  it("landscape swaps width and height", () => {
    const b = pageBox({ ...letter, orientation: "landscape" }, dpi);
    expect([b.widthPx, b.heightPx]).toEqual([1056, 816]);
    expect(b.textWidthPx).toBe(1056 - 192);
  });
  it("margins round per side", () => {
    const b = pageBox({ ...letter, marginLeftMil: 755, marginRightMil: 1505 }, dpi);
    expect(b.left).toBe(Math.round((755 * dpi) / 1000));
    expect(b.right).toBe(Math.round((1505 * dpi) / 1000));
    expect(b.textWidthPx).toBe(b.widthPx - b.left - b.right);
  });
});

describe("validatePageSetup", () => {
  const min = config.page.marginMinMil;
  const textMin = config.page.textMinMil;
  it("a margin under the minimum is margin_too_small", () => {
    expect(validatePageSetup({ ...letter, marginTopMil: min - 1 }, min, textMin)).toEqual(["margin_too_small"]);
    expect(validatePageSetup({ ...letter, marginTopMil: min }, min, textMin)).toEqual([]);
  });
  it("wide side margins are text_too_narrow", () => {
    const side = (8500 - textMin) / 2 + 1;
    expect(validatePageSetup({ ...letter, marginLeftMil: side, marginRightMil: side }, min, textMin)).toEqual(["text_too_narrow"]);
  });
  it("tall margins are text_too_short", () => {
    const tb = (11000 - textMin) / 2 + 1;
    expect(validatePageSetup({ ...letter, marginTopMil: tb, marginBottomMil: tb }, min, textMin)).toEqual(["text_too_short"]);
  });
  it("the default setup is valid", () => {
    const d = config.docDefaults;
    const setup: PageSetup = { paper: d.paper, orientation: d.orientation, marginTopMil: d.marginMil, marginBottomMil: d.marginMil, marginLeftMil: d.marginMil, marginRightMil: d.marginMil };
    expect(validatePageSetup(setup, min, textMin)).toEqual([]);
  });
});
