import { expect, test, type Page } from "@playwright/test";
import { toAsciiJson } from "../../client/lib/ascii";
import { config } from "../../sp/lib/config";

type Harness = {
  emptyHead: (t: string) => Record<string, unknown>;
  setHead: (id: number, h: unknown) => void;
};

const t = (text: string) => [{ type: "text", text }];
const h = (level: number, text: string) => ({ type: "heading", attrs: { level }, content: t(text) });
const p = (text: string) => ({ type: "paragraph", content: t(text) });

// Loads document 1 with the given blocks before mount (see tests/editor/editor-core.spec.ts).
async function openDoc(page: Page, content: unknown[]) {
  const body = toAsciiJson({ schemaVersion: config.body.schemaVersion, type: "doc", content });
  await page.addInitScript((b: string) => {
    let stored: unknown;
    Object.defineProperty(window, "nebulaHarness", {
      configurable: true,
      get: () => stored,
      set: (v: Harness) => {
        stored = v;
        const head = v.emptyHead("Outline test") as { caps: Record<string, boolean> };
        v.setHead(1, { ...head, body: b });
        const root = document.getElementById("nebula-root")!;
        root.dataset.docId = "1";
        root.dataset.caps = JSON.stringify(head.caps);
      },
    });
  }, body);
  await page.goto("harness/index.html");
  await page.waitForFunction(() => document.getElementById("nebula-root")?.dataset.nebulaLoaded === "1");
}

const rows = (page: Page) => page.getByRole("navigation", { name: "Outline" }).locator(".nebula-outline-row");

async function rowInfo(page: Page): Promise<{ text: string; pad: number; page: string }[]> {
  return await rows(page).evaluateAll((els) =>
    els.map((e) => ({
      text: e.querySelector(".nebula-outline-text")!.textContent ?? "",
      pad: parseFloat(getComputedStyle(e).paddingLeft),
      page: e.querySelector(".nebula-outline-page")!.textContent ?? "",
    })),
  );
}

const doc = () => [
  { type: "title", content: t("Operating plan") },
  h(1, "Where we are"),
  p("Some body text here."),
  h(2, "Peak season"),
  h(3, "Detail"),
  p("More text."),
  h(1, "Priorities"),
];

test("the outline lists headings in document order with indents", async ({ page }) => {
  await openDoc(page, doc());
  const info = await rowInfo(page);
  expect(info.map((r) => r.text)).toEqual(["Operating plan", "Where we are", "Peak season", "Detail", "Priorities"]);
  const base = info[0]!.pad;
  expect(info.map((r) => r.pad - base)).toEqual([0, 0, 12, 24, 0]);
  expect(info.every((r) => r.page === "1")).toBe(true);
});

test("adding a heading adds a row", async ({ page }) => {
  await openDoc(page, doc());
  await expect(rows(page)).toHaveCount(5);
  await page.evaluate(() => {
    const ed = window.nebulaHarness!.editor!;
    ed.chain().insertContentAt(ed.state.doc.content.size, { type: "heading", attrs: { level: 2 }, content: [{ type: "text", text: "New section" }] }).run();
  });
  await expect(rows(page)).toHaveCount(6);
  await expect(rows(page).last()).toContainText("New section");
  // Typing into a heading renames its row.
  await page.evaluate(() => {
    const ed = window.nebulaHarness!.editor!;
    let pos = -1;
    ed.state.doc.descendants((n, at) => {
      if (pos < 0 && n.isText && n.text === "Priorities") pos = at + n.text.length;
    });
    ed.chain().insertContentAt(pos, " now").run();
  });
  await expect(rows(page).nth(4)).toContainText("Priorities now");
});

test("choosing a row moves the selection to that heading", async ({ page }) => {
  await openDoc(page, doc());
  const row = rows(page).filter({ hasText: "Detail" });
  await row.click();
  await expect(row).toHaveAttribute("aria-current", "location");
  const where = await page.evaluate(() => {
    const ed = window.nebulaHarness!.editor!;
    const parent = ed.state.selection.$from.parent;
    return { type: parent.type.name, text: parent.textContent, focused: ed.view.hasFocus() };
  });
  expect(where).toEqual({ type: "heading", text: "Detail", focused: true });
  await expect(rows(page).filter({ hasText: "Peak season" })).not.toHaveAttribute("aria-current", "location");
});

test("the word count follows typing", async ({ page }) => {
  await openDoc(page, [p("one two three")]);
  const words = page.locator(".nebula-status-words");
  await expect(words).toHaveText("3 words");
  await page.evaluate(() => window.nebulaHarness!.editor!.commands.focus("end"));
  await page.waitForFunction(() => window.nebulaHarness!.editor!.view.hasFocus());
  await page.keyboard.type(" four");
  await expect(words).toHaveText("4 words");
  // Thousands are grouped with a comma.
  await page.evaluate(() => {
    const ed = window.nebulaHarness!.editor!;
    ed.commands.insertContentAt(ed.state.doc.content.size, { type: "paragraph", content: [{ type: "text", text: Array(2414).fill("w").join(" ") }] });
  });
  await expect(words).toHaveText("2,418 words");
});

test("the outline is a labeled navigation region", async ({ page }) => {
  await openDoc(page, doc());
  const nav = page.getByRole("navigation", { name: "Outline" });
  await expect(nav).toHaveCount(1);
  expect(await nav.evaluate((e) => e.tagName)).toBe("NAV");
  await expect(nav.getByRole("button", { name: "Where we are, page 1" })).toBeVisible();
});
