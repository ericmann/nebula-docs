import { expect, test, type Page } from "@playwright/test";

type J = { type: string; attrs?: Record<string, unknown>; content?: J[]; text?: string };
type Block = { type: string; id: unknown; text: string };

const ANCHOR = /^[a-z0-9]{8,32}$/;

async function open(page: Page) {
  await page.goto("harness/index.html");
  await page.waitForFunction(() => window.nebulaHarness?.editor != null);
}

// Every node carrying an id attribute, in document order, with its text.
async function blocks(page: Page): Promise<Block[]> {
  const doc = (await page.evaluate(() => window.nebulaHarness!.editor!.getJSON())) as J;
  const out: Block[] = [];
  const text = (n: J): string => (n.text ?? "") + (n.content ?? []).map(text).join("");
  const walk = (n: J) => {
    if (n.attrs && "id" in n.attrs) out.push({ type: n.type, id: n.attrs.id, text: text(n) });
    for (const c of n.content ?? []) walk(c);
  };
  walk(doc);
  return out;
}

function paragraphs(list: Block[]): Block[] {
  return list.filter((b) => b.type === "paragraph");
}

function expectUniqueValid(list: Block[]) {
  for (const b of list) expect(String(b.id)).toMatch(ANCHOR);
  expect(new Set(list.map((b) => b.id)).size).toBe(list.length);
}

const p = (text: string) => ({ type: "paragraph", content: [{ type: "text", text }] });

async function setDoc(page: Page, content: unknown[]) {
  await page.evaluate((c) => {
    window.nebulaHarness!.editor!.commands.setContent({ type: "doc", content: c } as never);
  }, content);
}

// Puts the cursor right after the first occurrence of `after` and focuses the editor.
async function cursorAfter(page: Page, after: string) {
  await page.evaluate((a) => {
    const ed = window.nebulaHarness!.editor!;
    let pos = -1;
    ed.state.doc.descendants((n, at) => {
      if (pos < 0 && n.isText && n.text!.includes(a)) pos = at + n.text!.indexOf(a) + a.length;
    });
    ed.chain().focus().setTextSelection(pos).run();
  }, after);
  await focused(page);
}

// Tiptap's focus command lands on the next animation frame; keys pressed before it are lost.
async function focused(page: Page) {
  await page.waitForFunction(() => window.nebulaHarness!.editor!.view.hasFocus());
}

test("every block has an id after load", async ({ page }) => {
  await open(page);
  const initial = await blocks(page);
  expect(initial.length).toBeGreaterThan(0);
  expectUniqueValid(initial);
  await setDoc(page, [
    p("one"),
    { type: "bulletList", content: [{ type: "listItem", content: [p("item")] }] },
    { type: "table", content: [{ type: "tableRow", content: [{ type: "tableCell", content: [p("cell")] }] }] },
    { type: "horizontalRule" },
    p("two"),
  ]);
  const loaded = await blocks(page);
  expect(loaded.map((b) => b.type)).toEqual(["paragraph", "bulletList", "listItem", "paragraph", "table", "tableRow", "tableCell", "paragraph", "horizontalRule", "paragraph"]);
  expectUniqueValid(loaded);
});

test("typing in a block keeps its id", async ({ page }) => {
  await open(page);
  await setDoc(page, [p("alpha"), p("beta")]);
  const before = paragraphs(await blocks(page));
  await cursorAfter(page, "alpha");
  await page.keyboard.type(" more words");
  await page.keyboard.press("Backspace");
  const after = paragraphs(await blocks(page));
  expect(after[0]!.text).toBe("alpha more word");
  expect(after.map((b) => b.id)).toEqual(before.map((b) => b.id));
});

test("splitting keeps the first id and creates a new second id", async ({ page }) => {
  await open(page);
  await setDoc(page, [p("firsthalf"), p("other")]);
  const before = paragraphs(await blocks(page));
  await cursorAfter(page, "first");
  await page.keyboard.press("Enter");
  const after = paragraphs(await blocks(page));
  expect(after.map((b) => b.text)).toEqual(["first", "half", "other"]);
  expect(after[0]!.id).toBe(before[0]!.id);
  expect(after[2]!.id).toBe(before[1]!.id);
  expect(after[1]!.id).not.toBe(before[0]!.id);
  expectUniqueValid(after);
});

test("joining keeps the first id", async ({ page }) => {
  await open(page);
  await setDoc(page, [p("top"), p("bottom")]);
  const before = paragraphs(await blocks(page));
  await page.evaluate(() => {
    const ed = window.nebulaHarness!.editor!;
    let pos = -1;
    ed.state.doc.descendants((n, at) => {
      if (pos < 0 && n.isText && n.text === "bottom") pos = at;
    });
    ed.chain().focus().setTextSelection(pos).run();
  });
  await focused(page);
  await page.keyboard.press("Backspace");
  const after = paragraphs(await blocks(page));
  expect(after.map((b) => b.text)).toEqual(["topbottom"]);
  expect(after[0]!.id).toBe(before[0]!.id);
});

// The clipboard HTML of a copy carries data-id: paste the HTML of the paragraphs whose text starts with
// `prefix` at `at` (a position, or "end" for the last paragraph), as the browser would.
async function pasteCopyOf(page: Page, prefix: string, at: "end" | number) {
  await page.evaluate(
    ({ pre, where }) => {
      const ed = window.nebulaHarness!.editor!;
      const html = Array.from(document.querySelectorAll(".nebula-editor p[data-id]"))
        .filter((el) => (el.textContent ?? "").startsWith(pre))
        .map((el) => el.outerHTML)
        .join("");
      const pos = where === "end" ? ed.state.doc.content.size - 1 : where;
      ed.chain().focus().setTextSelection(pos).run();
      ed.view.pasteHTML(html);
    },
    { pre: prefix, where: at },
  );
}

test("copy and paste gives the pasted blocks new ids", async ({ page }) => {
  await open(page);
  // Pasted before the originals: the originals keep their ids, the copies get new ones.
  await setDoc(page, [{ type: "paragraph" }, p("source one"), p("source two"), p("target")]);
  const before = paragraphs(await blocks(page));
  await pasteCopyOf(page, "source", 1);
  const after = paragraphs(await blocks(page));
  expectUniqueValid(after);
  const sources = before.slice(1).map((b) => b.id);
  expect(after.slice(-3).map((b) => b.id)).toEqual(sources);
  expect(after.slice(-3).map((b) => b.text)).toEqual(["source one", "source two", "target"]);
  const copies = after.slice(0, -3).filter((b) => b.text.startsWith("source"));
  expect(copies.map((b) => b.text)).toEqual(["source one", "source two"]);
  for (const c of copies) expect(sources).not.toContain(c.id);
  // Pasted after them as well.
  await setDoc(page, [p("source one"), p("source two"), p("target"), { type: "paragraph" }]);
  const again = paragraphs(await blocks(page));
  await pasteCopyOf(page, "source", "end");
  const last = paragraphs(await blocks(page));
  expectUniqueValid(last);
  expect(last.slice(0, 3).map((b) => b.id)).toEqual(again.slice(0, 3).map((b) => b.id));
  const tail = last.slice(3).filter((b) => b.text.startsWith("source"));
  expect(tail.length).toBe(2);
  for (const c of tail) expect(again.slice(0, 2).map((b) => b.id)).not.toContain(c.id);
});

test("no two blocks ever share an id", async ({ page }) => {
  await open(page);
  const dup = "dupdup0001";
  await setDoc(page, [
    { type: "paragraph", attrs: { id: dup }, content: [{ type: "text", text: "a" }] },
    { type: "paragraph", attrs: { id: dup }, content: [{ type: "text", text: "b" }] },
    { type: "paragraph", attrs: { id: "BAD-ID" }, content: [{ type: "text", text: "c" }] },
  ]);
  const loaded = paragraphs(await blocks(page));
  expect(loaded[0]!.id).toBe(dup);
  expectUniqueValid(loaded);
  await cursorAfter(page, "a");
  for (let i = 0; i < 5; i++) {
    await page.keyboard.press("Enter");
    await page.keyboard.type("x" + i);
  }
  expectUniqueValid(await blocks(page));
  await pasteCopyOf(page, "", 1);
  await pasteCopyOf(page, "x", "end");
  expectUniqueValid(await blocks(page));
});

test("undo after a split restores the original id", async ({ page }) => {
  await open(page);
  await setDoc(page, [p("keepme"), p("other")]);
  const before = paragraphs(await blocks(page));
  await page.waitForTimeout(700);
  await cursorAfter(page, "keep");
  await page.keyboard.press("Enter");
  const split = paragraphs(await blocks(page));
  expect(split.length).toBe(3);
  await page.waitForTimeout(700);
  await page.evaluate(() => window.nebulaHarness!.editor!.commands.undo());
  const after = paragraphs(await blocks(page));
  expect(after.map((b) => b.text)).toEqual(["keepme", "other"]);
  expect(after.map((b) => b.id)).toEqual(before.map((b) => b.id));
});
