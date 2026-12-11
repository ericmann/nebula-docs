import { expect, test, type Page } from "@playwright/test";
import { toAsciiJson } from "../../client/lib/ascii";
import { config } from "../../sp/lib/config";

type J = { type: string; attrs?: Record<string, unknown>; content?: J[]; text?: string; marks?: { type: string; attrs?: Record<string, unknown> }[] };

// Loads document 1 with the given blocks before mount (see tests/editor/editor-core.spec.ts).
async function openDoc(page: Page, content: unknown[]) {
  const body = toAsciiJson({ schemaVersion: config.body.schemaVersion, type: "doc", content });
  await page.addInitScript((b: string) => {
    let stored: unknown;
    Object.defineProperty(window, "nebulaHarness", {
      configurable: true,
      get: () => stored,
      set: (v: { emptyHead: (t: string) => Record<string, unknown>; setHead: (id: number, h: unknown) => void }) => {
        stored = v;
        const head = v.emptyHead("Blocks test") as { caps: Record<string, boolean> };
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

const p = (text: string) => ({ type: "paragraph", content: [{ type: "text", text }] });
const cell = (type: string, text: string) => ({ type, content: [p(text)] });

async function json(page: Page): Promise<J> {
  return (await page.evaluate(() => window.nebulaHarness!.editor!.getJSON())) as J;
}

// Selects `word` (or puts the cursor at its end when `collapse` is true).
async function selectWord(page: Page, word: string, collapse = false) {
  await page.evaluate(
    ({ w, c }) => {
      const ed = window.nebulaHarness!.editor!;
      let from = -1;
      ed.state.doc.descendants((n, at) => {
        if (from < 0 && n.isText && n.text!.includes(w)) from = at + n.text!.indexOf(w);
      });
      if (c) ed.chain().focus().setTextSelection(from + w.length).run();
      else ed.chain().focus().setTextSelection({ from, to: from + w.length }).run();
    },
    { w: word, c: collapse },
  );
  await page.waitForFunction(() => window.nebulaHarness!.editor!.view.hasFocus());
}

function find(doc: J, pred: (n: J) => boolean): J[] {
  const out: J[] = [];
  const walk = (n: J) => {
    if (pred(n)) out.push(n);
    for (const c of n.content ?? []) walk(c);
  };
  walk(doc);
  return out;
}

async function pickFrom(page: Page, menuName: string, item: string) {
  await page.getByRole("button", { name: menuName, exact: true }).click();
  await page.getByRole("menu", { name: menuName }).getByText(item, { exact: true }).click();
}

const dialog = (page: Page) => page.getByRole("dialog");

test("Link adds a link with a safe href", async ({ page }) => {
  await openDoc(page, [p("see the site here")]);
  await selectWord(page, "site");
  await page.getByRole("button", { name: "Link", exact: true }).click();
  await expect(dialog(page)).toHaveAccessibleName("Link");
  const url = dialog(page).getByLabel("Link address");
  await expect(url).toBeFocused();
  await url.fill("  https://example.com/page  ");
  await dialog(page).getByRole("button", { name: "Apply" }).click();
  await expect(dialog(page)).toHaveCount(0);
  const linked = find(await json(page), (n) => n.text === "site")[0]!;
  expect(linked.marks).toEqual([{ type: "link", attrs: expect.objectContaining({ href: "https://example.com/page" }) }]);
  await expect(page.getByRole("button", { name: "Link", exact: true })).toHaveAttribute("aria-pressed", "true");
});

test("Link refuses a javascript href", async ({ page }) => {
  await openDoc(page, [p("see the site here")]);
  await selectWord(page, "site");
  await page.getByRole("button", { name: "Link", exact: true }).click();
  await dialog(page).getByLabel("Link address").fill("javascript:alert(1)");
  await page.keyboard.press("Enter");
  await expect(dialog(page).getByRole("alert")).toHaveText("Links must start with http://, https:// or mailto:.");
  await expect(dialog(page)).toHaveCount(1);
  expect(JSON.stringify(await json(page))).not.toContain("link");
  await page.keyboard.press("Escape");
  await expect(dialog(page)).toHaveCount(0);
  // Focus returns to where it was: the editor, whose selection is unchanged.
  await page.waitForFunction(() => window.nebulaHarness!.editor!.view.hasFocus());
  expect(JSON.stringify(await json(page))).not.toContain("javascript");
});

test("Remove link clears it", async ({ page }) => {
  await openDoc(page, [
    { type: "paragraph", content: [{ type: "text", text: "go " }, { type: "text", text: "there", marks: [{ type: "link", attrs: { href: "https://example.com/" } }] }, { type: "text", text: " now" }] },
  ]);
  await selectWord(page, "her", true);
  await page.getByRole("button", { name: "Link", exact: true }).click();
  await expect(dialog(page).getByLabel("Link address")).toHaveValue("https://example.com/");
  await dialog(page).getByRole("button", { name: "Remove link" }).click();
  expect(JSON.stringify(await json(page))).not.toContain("link");
  expect(find(await json(page), (n) => n.type === "paragraph")[0]!.content!.map((n) => n.text).join("")).toBe("go there now");
});

for (const [label, value] of [
  ["Left", "left"],
  ["Center", "center"],
  ["Right", "right"],
  ["Justify", "justify"],
] as const) {
  test(`each alignment sets align: ${label}`, async ({ page }) => {
    const start = value === "left" ? "right" : "left";
    await openDoc(page, [
      { type: "paragraph", attrs: { align: start }, content: [{ type: "text", text: "one" }] },
      { type: "heading", attrs: { level: 2, align: start }, content: [{ type: "text", text: "two" }] },
      { type: "paragraph", attrs: { align: start }, content: [{ type: "text", text: "three" }] },
    ]);
    // Select from "one" through "two": both blocks change, the third does not.
    await page.evaluate(() => {
      const ed = window.nebulaHarness!.editor!;
      ed.chain().focus().setTextSelection({ from: 2, to: 8 }).run();
    });
    await pickFrom(page, "Align", label);
    await page.waitForFunction(() => window.nebulaHarness!.editor!.view.hasFocus());
    const doc = await json(page);
    expect(doc.content!.map((n) => n.attrs!.align)).toEqual([value, value, start]);
    await page.getByRole("button", { name: "Align", exact: true }).click();
    await expect(page.getByRole("menuitemcheckbox", { name: label, exact: true })).toHaveAttribute("aria-checked", "true");
  });
}

for (const [label, node] of [
  ["Bulleted list", "bulletList"],
  ["Numbered list", "orderedList"],
  ["Checklist", "taskList"],
] as const) {
  test(`each list button toggles its list: ${label}`, async ({ page }) => {
    await openDoc(page, [p("item one"), p("other")]);
    await selectWord(page, "item");
    const b = page.getByRole("button", { name: label, exact: true });
    await b.click();
    let doc = await json(page);
    expect(doc.content![0]!.type).toBe(node);
    expect(doc.content![1]!.type).toBe("paragraph");
    await expect(b).toHaveAttribute("aria-pressed", "true");
    await b.click();
    doc = await json(page);
    expect(doc.content!.map((n) => n.type)).toEqual(["paragraph", "paragraph"]);
    await expect(b).toHaveAttribute("aria-pressed", "false");
  });
}

test("Insert Table creates the requested rows and columns with a header row", async ({ page }) => {
  await openDoc(page, [p("before")]);
  await selectWord(page, "before", true);
  await pickFrom(page, "Insert", "Table");
  await expect(dialog(page)).toHaveAccessibleName("Insert table");
  await dialog(page).getByLabel("Rows").fill("4");
  await dialog(page).getByLabel("Columns").fill("2");
  await expect(dialog(page).getByLabel("Header row")).toBeChecked();
  await dialog(page).getByRole("button", { name: "Insert" }).click();
  const table = find(await json(page), (n) => n.type === "table")[0]!;
  expect(table.content!.length).toBe(4);
  expect(table.content![0]!.content!.map((c) => c.type)).toEqual(["tableHeader", "tableHeader"]);
  for (const row of table.content!.slice(1)) expect(row.content!.map((c) => c.type)).toEqual(["tableCell", "tableCell"]);
  // Out-of-range counts are refused with a sentence.
  await selectWord(page, "before", true);
  await pickFrom(page, "Insert", "Table");
  await dialog(page).getByLabel("Rows").fill("0");
  await dialog(page).getByRole("button", { name: "Insert" }).click();
  await expect(dialog(page).getByRole("alert")).toContainText("Rows and columns must be whole numbers");
});

test("Insert Footnote adds a reference and a note", async ({ page }) => {
  await openDoc(page, [p("claim")]);
  await selectWord(page, "claim", true);
  await pickFrom(page, "Insert", "Footnote");
  const doc = await json(page);
  const refs = find(doc, (n) => n.type === "footnoteRef");
  expect(refs.length).toBe(1);
  const notes = find(doc, (n) => n.type === "footnote");
  expect(notes.map((n) => n.attrs!.noteId)).toEqual([refs[0]!.attrs!.noteId]);
});

test("Insert Page break adds a pageBreak", async ({ page }) => {
  await openDoc(page, [p("first"), p("second")]);
  await selectWord(page, "first", true);
  await pickFrom(page, "Insert", "Page break");
  expect((await json(page)).content!.map((n) => n.type)).toContain("pageBreak");
});

test("Insert Horizontal rule adds a rule", async ({ page }) => {
  await openDoc(page, [p("first"), p("second")]);
  await selectWord(page, "first", true);
  await pickFrom(page, "Insert", "Horizontal rule");
  expect((await json(page)).content!.map((n) => n.type)).toContain("horizontalRule");
});

const grid = () => ({
  type: "table",
  content: [
    { type: "tableRow", content: [cell("tableHeader", "h1"), cell("tableHeader", "h2")] },
    { type: "tableRow", content: [cell("tableCell", "a1"), cell("tableCell", "a2")] },
    { type: "tableRow", content: [cell("tableCell", "b1"), cell("tableCell", "b2")] },
  ],
});

function shape(doc: J): string[][] {
  const table = find(doc, (n) => n.type === "table")[0];
  if (!table) return [];
  return table.content!.map((r) => r.content!.map((c) => c.content!.map((x) => (x.content ?? []).map((t) => t.text).join("")).join("|")));
}

test("add and delete row and column", async ({ page }) => {
  await openDoc(page, [p("intro"), grid()]);
  const tableMenu = page.getByRole("button", { name: "Table", exact: true });
  await selectWord(page, "intro", true);
  await expect(tableMenu).toBeHidden();
  await selectWord(page, "a1", true);
  await expect(tableMenu).toBeVisible();
  await pickFrom(page, "Table", "Add row below");
  expect(shape(await json(page))).toEqual([["h1", "h2"], ["a1", "a2"], ["", ""], ["b1", "b2"]]);
  await selectWord(page, "a1", true);
  await pickFrom(page, "Table", "Add row above");
  expect(shape(await json(page)).length).toBe(5);
  await selectWord(page, "a1", true);
  await pickFrom(page, "Table", "Add column right");
  expect(shape(await json(page))[0]).toEqual(["h1", "", "h2"]);
  await selectWord(page, "a1", true);
  await pickFrom(page, "Table", "Add column left");
  expect(shape(await json(page))[0]!.length).toBe(4);
  await selectWord(page, "a1", true);
  await pickFrom(page, "Table", "Delete row");
  expect(shape(await json(page)).map((r) => r.join(","))).not.toContain(",a1,,a2");
  expect(shape(await json(page)).length).toBe(4);
  await selectWord(page, "b1", true);
  await pickFrom(page, "Table", "Delete column");
  expect(shape(await json(page))[0]!.length).toBe(3);
  expect(JSON.stringify(await json(page))).not.toContain('"b1"');
  await selectWord(page, "h2", true);
  await pickFrom(page, "Table", "Toggle header row");
  expect(find(await json(page), (n) => n.type === "tableHeader").length).toBe(0);
  await selectWord(page, "h2", true);
  await pickFrom(page, "Table", "Delete table");
  expect(find(await json(page), (n) => n.type === "table").length).toBe(0);
  await expect(tableMenu).toBeHidden();
});

test("merge and split cells", async ({ page }) => {
  await openDoc(page, [grid()]);
  // A cell selection across a1 and a2.
  await page.evaluate(() => {
    const ed = window.nebulaHarness!.editor!;
    const cells: number[] = [];
    ed.state.doc.descendants((n, at) => {
      if (n.type.name === "tableCell" && (n.textContent === "a1" || n.textContent === "a2")) cells.push(at);
    });
    ed.chain().focus().setCellSelection({ anchorCell: cells[0]!, headCell: cells[1]! }).run();
  });
  await pickFrom(page, "Table", "Merge cells");
  let doc = await json(page);
  const table = find(doc, (n) => n.type === "table")[0]!;
  expect(table.content![1]!.content!.length).toBe(1);
  expect(table.content![1]!.content![0]!.attrs!.colspan).toBe(2);
  await selectWord(page, "a1", true);
  await pickFrom(page, "Table", "Split cell");
  doc = await json(page);
  const after = find(doc, (n) => n.type === "table")[0]!;
  expect(after.content![1]!.content!.length).toBe(2);
  expect(after.content![1]!.content!.map((c) => c.attrs!.colspan)).toEqual([1, 1]);
});
