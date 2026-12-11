import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";
import { toAsciiJson } from "../../client/lib/ascii";
import { config } from "../../sp/lib/config";

type Harness = {
  emptyHead: (t: string) => Record<string, unknown>;
  setHead: (id: number, h: unknown) => void;
  setLockHolder: (id: number, name: string) => void;
};

const B1 = "blockaaa0001";
const B2 = "blockaaa0002";
const p = (id: string, text: string) => ({ type: "paragraph", attrs: { id }, content: [{ type: "text", text }] });
const cell = (type: string, id: string, text: string) => ({ type, attrs: { id }, content: [p(id + "p", text)] });

const CONTENT = [
  { type: "heading", attrs: { id: "blockaaa0010", level: 1 }, content: [{ type: "text", text: "Quarterly plan" }] },
  p(B1, "The quick brown fox jumps over the lazy dog."),
  {
    type: "table",
    attrs: { id: "blockaaa0020" },
    content: [
      { type: "tableRow", attrs: { id: "blockaaa0021" }, content: [cell("tableHeader", "blockaaa0022", "Name"), cell("tableHeader", "blockaaa0023", "Count")] },
      { type: "tableRow", attrs: { id: "blockaaa0024" }, content: [cell("tableCell", "blockaaa0025", "Apples"), cell("tableCell", "blockaaa0026", "3")] },
    ],
  },
  p(B2, "A second paragraph about nothing in particular."),
];

const THREAD = {
  id: 1,
  anchor: { blockId: B1, start: 4, end: 15, quote: "quick brown" },
  open: true,
  authorName: "Dev Okafor",
  createdAt: 1,
  canResolve: true,
  comments: [{ id: 1, authorName: "Dev Okafor", body: "Is this right?", createdAt: 1, edited: false, deleted: false, mine: false, canDelete: true }],
};

async function openDoc(page: Page, opts: { openPanel?: boolean; thread?: boolean } = {}) {
  const body = toAsciiJson({ schemaVersion: config.body.schemaVersion, type: "doc", content: CONTENT });
  await page.setViewportSize({ width: 1600, height: 1000 });
  await page.addInitScript(
    ({ b, openPanel, thread }: { b: string; openPanel: boolean; thread: unknown }) => {
      let stored: unknown;
      Object.defineProperty(window, "nebulaHarness", {
        configurable: true,
        get: () => stored,
        set: (v: Harness) => {
          stored = v;
          const head = v.emptyHead("Accessibility test") as Record<string, unknown> & { caps: Record<string, boolean> };
          v.setHead(1, { ...head, body: b, threads: thread === null ? [] : [thread] });
          v.setLockHolder(1, "You");
          const root = document.getElementById("nebula-root")!;
          root.dataset.docId = "1";
          root.dataset.caps = JSON.stringify(head.caps);
          if (openPanel) root.dataset.openPanel = "setup";
        },
      });
      (window as unknown as { print: () => void }).print = () => {
        (window as unknown as { __printed: boolean }).__printed = true;
      };
    },
    { b: body, openPanel: opts.openPanel === true, thread: opts.thread === true ? THREAD : null },
  );
  await page.goto("harness/index.html");
  await page.waitForFunction(() => document.getElementById("nebula-root")?.dataset.nebulaLoaded === "1");
  await page.waitForFunction(() => window.nebulaHarness!.editor!.isEditable);
}

// Serious and critical axe violations on the page, as "rule: target" lines.
async function violations(page: Page): Promise<string[]> {
  const result = await new AxeBuilder({ page }).analyze();
  const out: string[] = [];
  for (const v of result.violations) {
    if (v.impact !== "serious" && v.impact !== "critical") continue;
    for (const n of v.nodes) out.push(`${v.id}: ${n.target.join(" ")}`);
  }
  return out;
}

async function focusText(page: Page, id: string, offset: number) {
  await page.evaluate(
    ({ id, offset }) => {
      const ed = window.nebulaHarness!.editor!;
      let at = -1;
      ed.state.doc.descendants((n, pos) => {
        if (n.attrs.id === id) at = pos + 1;
        return at < 0;
      });
      ed.view.focus();
      ed.commands.setTextSelection(at + offset);
    },
    { id, offset },
  );
  await expect.poll(() => page.evaluate(() => window.nebulaHarness!.editor!.view.hasFocus())).toBe(true);
}

test("the editor has no serious or critical axe violation", async ({ page }) => {
  await openDoc(page);
  expect(await violations(page)).toEqual([]);
  // The text area is a labeled multi-line textbox; the regions are labeled.
  const text = page.getByRole("textbox", { name: "Document" });
  await expect(text).toHaveAttribute("aria-multiline", "true");
  for (const name of ["Formatting"]) await expect(page.getByRole("toolbar", { name })).toBeVisible();
  for (const name of ["Outline"]) await expect(page.getByRole("navigation", { name })).toBeVisible();
  await expect(page.getByRole("region", { name: "Document pages" })).toBeVisible();
  await expect(page.getByRole("region", { name: "Comment margin" })).toHaveCount(1);
  // Decorations are hidden from assistive technology.
  for (const sel of [".nebula-ruler", ".nebula-pages"]) {
    const hidden = await page.locator(sel).first().evaluate((el) => el.closest("[aria-hidden=true]") !== null);
    expect(hidden, sel).toBe(true);
  }
});

test("the same with the setup panel open", async ({ page }) => {
  await openDoc(page, { openPanel: true });
  await expect(page.getByRole("complementary", { name: "Page setup" })).toBeVisible();
  expect(await violations(page)).toEqual([]);
});

test("the same with a comment card selected and the composer open", async ({ page }) => {
  await openDoc(page, { thread: true });
  const card = page.locator(".nebula-comment-cards .nebula-comment-card").first();
  await card.click();
  await expect(page.getByRole("textbox", { name: "Reply to Dev Okafor" })).toBeVisible();
  await page.evaluate((id) => {
    const ed = window.nebulaHarness!.editor!;
    let at = -1;
    ed.state.doc.descendants((n, pos) => {
      if (n.attrs.id === id) at = pos + 1;
      return at < 0;
    });
    ed.view.focus();
    ed.commands.setTextSelection({ from: at + 2, to: at + 8 });
  }, B2);
  await page.keyboard.press("Control+Alt+m");
  await expect(page.getByRole("form", { name: "New comment" })).toBeVisible();
  expect(await violations(page)).toEqual([]);
});

for (const which of ["Link", "Table", "Keyboard shortcuts"]) {
  test(`the same with each dialog open: ${which}`, async ({ page }) => {
    await openDoc(page);
    await focusText(page, B1, 4);
    if (which === "Link") await page.keyboard.press("Control+k");
    if (which === "Keyboard shortcuts") await page.keyboard.press("Control+/");
    if (which === "Table") {
      await page.getByRole("button", { name: "Insert" }).click();
      await page.getByRole("menuitem", { name: "Table" }).click();
    }
    const dialog = page.getByRole("dialog", { name: which === "Table" ? /table/i : which });
    await expect(dialog).toBeVisible();
    expect(await violations(page)).toEqual([]);
    // The dialog keeps focus inside and gives it back on Escape.
    for (let i = 0; i < 12; i++) {
      await page.keyboard.press("Tab");
      expect(await dialog.evaluate((d) => d.contains(document.activeElement))).toBe(true);
    }
    await page.keyboard.press("Escape");
    await expect(dialog).toBeHidden();
    // Back where it was: the text for a shortcut, the Insert menu's button for the menu.
    if (which === "Table") await expect.poll(() => page.evaluate(() => document.activeElement?.getAttribute("aria-label"))).toBe("Insert");
    else await expect.poll(() => page.evaluate(() => window.nebulaHarness!.editor!.view.hasFocus())).toBe(true);
  });
}

test("every toolbar control has an accessible name", async ({ page }) => {
  await openDoc(page);
  await focusText(page, "blockaaa0025", 1);
  const unnamed = await page.getByRole("toolbar", { name: "Formatting" }).evaluate((bar) => {
    const out: string[] = [];
    for (const el of Array.from(bar.querySelectorAll<HTMLElement>("button, select, input, [role=menuitem], [role=menuitemcheckbox]"))) {
      const name = (el.getAttribute("aria-label") ?? "").trim() || (el.textContent ?? "").trim() || (el.getAttribute("title") ?? "").trim();
      const labelled = el.getAttribute("aria-labelledby");
      if (name === "" && !labelled) out.push(el.outerHTML.slice(0, 80));
    }
    return out;
  });
  expect(unnamed).toEqual([]);
});

test("a document can be written, formatted, commented and printed with the keyboard only", async ({ page }) => {
  await openDoc(page);
  await focusText(page, B2, 0);
  await page.keyboard.press("End");
  await page.keyboard.press("Enter");
  await page.keyboard.type("Typed by keyboard");
  await page.keyboard.press("Shift+Home");
  await page.keyboard.press("Control+b");
  expect(await page.evaluate(() => window.nebulaHarness!.editor!.isActive("bold"))).toBe(true);
  await page.keyboard.press("Control+Alt+2");
  expect(await page.evaluate(() => window.nebulaHarness!.editor!.state.selection.$from.parent.attrs.level)).toBe(2);
  // Comment: select a word with the keyboard and write the comment.
  await page.keyboard.press("End");
  await page.keyboard.press("Control+Shift+ArrowLeft");
  await page.keyboard.press("Control+Alt+m");
  const composer = page.getByRole("form", { name: "New comment" });
  await expect(composer).toBeVisible();
  await page.keyboard.type("Keyboard comment");
  await page.keyboard.press("Tab");
  await page.keyboard.press("Tab");
  await page.keyboard.press("Enter");
  await expect(composer).toBeHidden();
  expect(await page.evaluate(async () => (await window.nebulaHarness!.server.listThreads(1)).map((t) => t.comments[0]?.body))).toEqual(["Keyboard comment"]);
  // Print from the toolbar, reached with Alt+F10 and the arrow keys.
  await focusText(page, B1, 0);
  await page.keyboard.press("Alt+F10");
  await page.keyboard.press("End");
  expect(await page.evaluate(() => document.activeElement?.textContent?.trim())).toBe("Print");
  await page.keyboard.press("Enter");
  await page.waitForFunction(() => (window as unknown as { __printed?: boolean }).__printed === true);
});
