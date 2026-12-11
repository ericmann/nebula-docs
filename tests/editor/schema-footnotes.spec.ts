import { expect, test, type Page } from "@playwright/test";

async function open(page: Page) {
  await page.goto("harness/index.html");
  await page.waitForFunction(() => window.nebulaHarness?.editor != null);
}

type J = { type: string; attrs?: Record<string, unknown>; content?: J[]; text?: string };

async function json(page: Page): Promise<J> {
  return (await page.evaluate(() => window.nebulaHarness!.editor!.getJSON())) as J;
}

function notes(doc: J): string[] {
  const box = (doc.content ?? []).find((n) => n.type === "footnotes");
  if (!box) return [];
  return (box.content ?? []).map((n) => String(n.attrs!.noteId));
}

function refs(doc: J): string[] {
  const out: string[] = [];
  const walk = (n: J) => {
    if (n.type === "footnotes") return;
    if (n.type === "footnoteRef") out.push(String(n.attrs!.noteId));
    for (const c of n.content ?? []) walk(c);
  };
  walk(doc);
  return out;
}

async function setPara(page: Page, text: string) {
  await page.evaluate((t) => {
    const ed = window.nebulaHarness!.editor!;
    ed.commands.setContent({ type: "doc", content: [{ type: "paragraph", content: [{ type: "text", text: t }] }] });
  }, text);
}

// Places the cursor after the first occurrence of `after` and inserts a footnote.
async function footnoteAfter(page: Page, after: string) {
  await page.evaluate((a) => {
    const ed = window.nebulaHarness!.editor!;
    let pos = -1;
    ed.state.doc.descendants((n, at) => {
      if (pos < 0 && n.isText && n.text!.includes(a)) pos = at + n.text!.indexOf(a) + a.length;
    });
    ed.chain().setTextSelection(pos).insertFootnote().run();
  }, after);
}

test("an image round-trips with imageId, alt and widthPx", async ({ page }) => {
  await open(page);
  const back = await page.evaluate(() => {
    const ed = window.nebulaHarness!.editor!;
    ed.commands.setContent({ type: "doc", content: [{ type: "image", attrs: { imageId: 7, alt: "Chart", widthPx: 320 } }, { type: "paragraph" }] });
    return ed.getJSON();
  });
  expect((back as J).content![0]!.attrs).toMatchObject({ imageId: 7, alt: "Chart", widthPx: 320 });
  expect(JSON.stringify(back)).not.toContain("src");
});

test("inserting a footnote creates the container and one note", async ({ page }) => {
  await open(page);
  await setPara(page, "Revenue grew.");
  await footnoteAfter(page, "grew");
  const doc = await json(page);
  expect(refs(doc).length).toBe(1);
  expect(notes(doc)).toEqual(refs(doc));
  expect(doc.content![doc.content!.length - 1]!.type).toBe("footnotes");
});

test("deleting the reference deletes the note", async ({ page }) => {
  await open(page);
  await setPara(page, "Alpha beta gamma.");
  await footnoteAfter(page, "Alpha");
  await footnoteAfter(page, "gamma");
  let doc = await json(page);
  expect(notes(doc).length).toBe(2);
  const first = refs(doc)[0];
  await page.evaluate((id) => {
    const ed = window.nebulaHarness!.editor!;
    ed.state.doc.descendants((n, at) => {
      if (n.type.name === "footnoteRef" && n.attrs.noteId === id) ed.commands.deleteRange({ from: at, to: at + 1 });
    });
  }, first);
  doc = await json(page);
  expect(notes(doc)).toEqual(refs(doc));
  expect(notes(doc)).not.toContain(first);
  expect(notes(doc).length).toBe(1);
});

test("notes are renumbered in reference order", async ({ page }) => {
  await open(page);
  await setPara(page, "One two three.");
  await footnoteAfter(page, "three");
  await footnoteAfter(page, "One");
  const doc = await json(page);
  expect(notes(doc)).toEqual(refs(doc));
  const order = await page.evaluate(() =>
    Array.from(document.querySelectorAll(".nebula-editor ol.footnotes > li")).map((el) => el.getAttribute("data-note-id")),
  );
  expect(order).toEqual(refs(doc));
});

test("the container disappears with the last note", async ({ page }) => {
  await open(page);
  await setPara(page, "Only one.");
  await footnoteAfter(page, "one");
  await page.evaluate(() => {
    const ed = window.nebulaHarness!.editor!;
    ed.state.doc.descendants((n, at) => {
      if (n.type.name === "footnoteRef") ed.commands.deleteRange({ from: at, to: at + 1 });
    });
  });
  const doc = await json(page);
  expect(doc.content!.some((n) => n.type === "footnotes")).toBe(false);
});

test("undo restores a deleted reference and its note together", async ({ page }) => {
  await open(page);
  await setPara(page, "Undo me.");
  await footnoteAfter(page, "Undo");
  const before = await json(page);
  // Separate history events: history groups changes made within its group delay.
  await page.waitForTimeout(700);
  await page.evaluate(() => {
    const ed = window.nebulaHarness!.editor!;
    ed.state.doc.descendants((n, at) => {
      if (n.type.name === "footnoteRef") ed.commands.deleteRange({ from: at, to: at + 1 });
    });
  });
  expect(notes(await json(page))).toEqual([]);
  await page.waitForTimeout(700);
  await page.evaluate(() => window.nebulaHarness!.editor!.commands.undo());
  const after = await json(page);
  expect(refs(after)).toEqual(refs(before));
  expect(notes(after)).toEqual(notes(before));
});
