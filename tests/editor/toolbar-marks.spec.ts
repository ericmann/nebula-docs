import { expect, test, type Page } from "@playwright/test";
import { toAsciiJson } from "../../client/lib/ascii";
import { config } from "../../sp/lib/config";

type J = { type: string; attrs?: Record<string, unknown>; content?: J[]; text?: string; marks?: { type: string }[] };

// Loads document 1 with the given blocks before mount (see tests/editor/editor-core.spec.ts).
async function openDoc(page: Page, content: unknown[], caps: Record<string, boolean> = {}) {
  const body = toAsciiJson({ schemaVersion: config.body.schemaVersion, type: "doc", content });
  await page.addInitScript(
    (l: { body: string; caps: Record<string, boolean> }) => {
      let stored: unknown;
      Object.defineProperty(window, "nebulaHarness", {
        configurable: true,
        get: () => stored,
        set: (v: { emptyHead: (t: string) => Record<string, unknown>; setHead: (id: number, h: unknown) => void }) => {
          stored = v;
          const head = v.emptyHead("Toolbar test") as { caps: Record<string, boolean> };
          v.setHead(1, { ...head, body: l.body });
          const root = document.getElementById("nebula-root")!;
          root.dataset.docId = "1";
          root.dataset.caps = JSON.stringify({ ...head.caps, ...l.caps });
        },
      });
    },
    { body, caps },
  );
  await page.goto("harness/index.html");
  await page.waitForFunction(() => document.getElementById("nebula-root")?.dataset.nebulaLoaded === "1");
}

const p = (text: string) => ({ type: "paragraph", content: [{ type: "text", text }] });

async function json(page: Page): Promise<J> {
  return (await page.evaluate(() => window.nebulaHarness!.editor!.getJSON())) as J;
}

// Selects the first occurrence of `word` in the document.
async function selectWord(page: Page, word: string) {
  await page.evaluate((w) => {
    const ed = window.nebulaHarness!.editor!;
    let from = -1;
    ed.state.doc.descendants((n, at) => {
      if (from < 0 && n.isText && n.text!.includes(w)) from = at + n.text!.indexOf(w);
    });
    ed.chain().focus().setTextSelection({ from, to: from + w.length }).run();
  }, word);
  await page.waitForFunction(() => window.nebulaHarness!.editor!.view.hasFocus());
}

async function marksOf(page: Page, word: string): Promise<string[]> {
  const doc = await json(page);
  let found: J | null = null;
  const walk = (n: J) => {
    if (!found && n.text === word) found = n;
    for (const c of n.content ?? []) walk(c);
  };
  walk(doc);
  const node = found as J | null;
  if (!node) throw new Error("no text node " + word);
  return (node.marks ?? []).map((m) => m.type);
}

const BUTTONS: [string, string, string][] = [
  ["Bold", "bold", "bold"],
  ["Italic", "italic", "italic"],
  ["Underline", "underline", "underline"],
  ["Strikethrough", "strikethrough", "strike"],
];

for (const [control, format, mark] of BUTTONS) {
  test(`${control} applies and removes ${format}`, async ({ page }) => {
    await openDoc(page, [p("alpha target omega")]);
    await selectWord(page, "target");
    const b = page.getByRole("button", { name: control, exact: true });
    await expect(b).toHaveAttribute("aria-pressed", "false");
    await b.click();
    expect(await marksOf(page, "target")).toEqual([mark]);
    await expect(b).toHaveAttribute("aria-pressed", "true");
    await b.click();
    expect(JSON.stringify(await json(page))).not.toContain(`"${mark}"`);
    await expect(b).toHaveAttribute("aria-pressed", "false");
  });
}

const MENU: [string, string, string][] = [
  ["Subscript", "subscript", "subscript"],
  ["Superscript", "superscript", "superscript"],
  ["Inline code", "inline code", "code"],
];

for (const [control, format, mark] of MENU) {
  test(`${control} applies and removes ${format}`, async ({ page }) => {
    await openDoc(page, [p("alpha target omega")]);
    await selectWord(page, "target");
    const more = page.getByRole("button", { name: "More formatting" });
    await more.click();
    await expect(more).toHaveAttribute("aria-expanded", "true");
    const item = page.getByRole("menuitemcheckbox", { name: control });
    await expect(item).toHaveAttribute("aria-checked", "false");
    await item.click();
    await expect(page.getByRole("menu")).toBeHidden();
    expect(await marksOf(page, "target")).toEqual([mark]);
    await more.click();
    await expect(item).toHaveAttribute("aria-checked", "true");
    await item.click();
    expect(JSON.stringify(await json(page))).not.toContain(`"${mark}"`);
  });
}

test("each paragraph style sets its block type", async ({ page }) => {
  const cases: [string, (d: J) => boolean][] = [
    ["Body text", (d) => d.content![0]!.type === "paragraph"],
    ["Title", (d) => d.content![0]!.type === "title"],
    ["Heading 1", (d) => d.content![0]!.type === "heading" && d.content![0]!.attrs!.level === 1],
    ["Heading 2", (d) => d.content![0]!.type === "heading" && d.content![0]!.attrs!.level === 2],
    ["Heading 3", (d) => d.content![0]!.type === "heading" && d.content![0]!.attrs!.level === 3],
    ["Heading 4", (d) => d.content![0]!.type === "heading" && d.content![0]!.attrs!.level === 4],
    ["Quote", (d) => d.content![0]!.type === "blockquote" && d.content![0]!.content![0]!.type === "paragraph"],
    ["Code", (d) => d.content![0]!.type === "codeBlock"],
  ];
  await openDoc(page, [{ type: "heading", attrs: { level: 3 }, content: [{ type: "text", text: "Line" }] }, p("after")]);
  const styleSelect = page.getByRole("combobox", { name: "Paragraph style" });
  for (const [label, check] of cases) {
    await selectWord(page, "Line");
    await styleSelect.selectOption({ label });
    const doc = await json(page);
    expect(check(doc), label + ": " + JSON.stringify(doc.content![0])).toBe(true);
    expect(JSON.stringify(doc)).toContain("Line");
    await expect(styleSelect.locator("option:checked")).toHaveText(label);
  }
  // Back to body text from a quote lifts the paragraph out of it.
  await selectWord(page, "Line");
  await styleSelect.selectOption({ label: "Quote" });
  await selectWord(page, "Line");
  await styleSelect.selectOption({ label: "Body text" });
  expect((await json(page)).content![0]!.type).toBe("paragraph");
});

test("aria-pressed follows the selection", async ({ page }) => {
  await openDoc(page, [
    { type: "heading", attrs: { level: 2 }, content: [{ type: "text", text: "Head" }] },
    { type: "paragraph", content: [{ type: "text", text: "plain " }, { type: "text", text: "heavy", marks: [{ type: "bold" }, { type: "italic" }] }, { type: "text", text: " rest" }] },
  ]);
  const bold = page.getByRole("button", { name: "Bold", exact: true });
  const italic = page.getByRole("button", { name: "Italic", exact: true });
  const styleSelect = page.getByRole("combobox", { name: "Paragraph style" });
  await selectWord(page, "heavy");
  await expect(bold).toHaveAttribute("aria-pressed", "true");
  await expect(italic).toHaveAttribute("aria-pressed", "true");
  await expect(styleSelect.locator("option:checked")).toHaveText("Body text");
  await selectWord(page, "rest");
  await expect(bold).toHaveAttribute("aria-pressed", "false");
  await expect(italic).toHaveAttribute("aria-pressed", "false");
  await selectWord(page, "Head");
  await expect(styleSelect.locator("option:checked")).toHaveText("Heading 2");
});

test("Undo and Redo buttons act on the history", async ({ page }) => {
  await openDoc(page, [p("start")]);
  const undo = page.getByRole("button", { name: "Undo" });
  const redo = page.getByRole("button", { name: "Redo" });
  await expect(undo).toHaveAttribute("aria-disabled", "true");
  await selectWord(page, "start");
  await page.keyboard.press("End");
  await page.keyboard.type(" more");
  const text = async () => await page.evaluate(() => window.nebulaHarness!.editor!.getText());
  expect(await text()).toBe("start more");
  await expect(undo).not.toHaveAttribute("aria-disabled", "true");
  await undo.click();
  expect(await text()).toBe("start");
  await expect(redo).not.toHaveAttribute("aria-disabled", "true");
  await redo.click();
  expect(await text()).toBe("start more");
  await expect(redo).toHaveAttribute("aria-disabled", "true");
});

test("the toolbar is absent without caps.edit", async ({ page }) => {
  await openDoc(page, [p("read only")], { edit: false });
  await expect(page.getByRole("toolbar", { name: "Formatting" })).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Bold", exact: true })).toHaveCount(0);
  await expect(page.locator(".nebula-toolbar")).toBeHidden();
});

test("arrow keys move between toolbar controls", async ({ page }) => {
  await openDoc(page, [p("text")]);
  const focusedName = async () => await page.evaluate(() => document.activeElement?.getAttribute("aria-label") ?? "");
  const tabStops = async () => await page.locator(".nebula-toolbar [tabindex='0']").count();
  await page.getByRole("button", { name: "Undo" }).focus();
  expect(await tabStops()).toBe(1);
  await page.keyboard.press("ArrowRight");
  expect(await focusedName()).toBe("Redo");
  await page.keyboard.press("ArrowRight");
  expect(await focusedName()).toBe("Zoom");
  await page.keyboard.press("ArrowRight");
  expect(await focusedName()).toBe("Paragraph style");
  await page.keyboard.press("ArrowRight");
  expect(await focusedName()).toBe("Font");
  await page.keyboard.press("ArrowLeft");
  expect(await focusedName()).toBe("Paragraph style");
  // End reaches the last visible control (Print; the Table menu is hidden outside a table) and the arrows wrap.
  await page.keyboard.press("End");
  expect(await focusedName()).toBe("Print");
  await page.keyboard.press("ArrowLeft");
  expect(await focusedName()).toBe("Page setup");
  await page.keyboard.press("ArrowLeft");
  expect(await focusedName()).toBe("Insert");
  await page.keyboard.press("End");
  await page.keyboard.press("ArrowRight");
  expect(await focusedName()).toBe("Undo");
  await page.keyboard.press("ArrowLeft");
  expect(await focusedName()).toBe("Print");
  await page.keyboard.press("Home");
  expect(await focusedName()).toBe("Undo");
  expect(await tabStops()).toBe(1);
  // The toolbar is a single tab stop: Tab leaves it.
  await page.keyboard.press("ArrowRight");
  await page.keyboard.press("Tab");
  expect(await page.evaluate(() => document.querySelector(".nebula-toolbar")!.contains(document.activeElement))).toBe(false);
});

test("Title applies to the only line of a new document", async ({ page }) => {
  await openDoc(page, [p("Only")]);
  await selectWord(page, "Only");
  await page.getByRole("combobox", { name: "Paragraph style" }).selectOption({ label: "Title" });
  const doc = await json(page);
  expect(doc.content!.map((n) => n.type)).toEqual(["title", "paragraph"]);
  expect(JSON.stringify(doc.content![0])).toContain("Only");
});
