import { expect, test, type Page } from "@playwright/test";
import { toAsciiJson } from "../../client/lib/ascii";
import { displayKeys, SHORTCUTS } from "../../client/lib/shortcuts";
import { config } from "../../sp/lib/config";

type Harness = {
  emptyHead: (t: string) => Record<string, unknown>;
  setHead: (id: number, h: unknown) => void;
  setLockHolder: (id: number, name: string) => void;
};

const B1 = "blockaaa0001";
const B2 = "blockaaa0002";
const T1 = "Alpha beta gamma delta.";
const T2 = "Epsilon zeta eta theta.";
const p = (id: string, text: string) => ({ type: "paragraph", attrs: { id }, content: [{ type: "text", text }] });

// Document 1 with two paragraphs, editable (the harness user holds the lock), comments on.
async function openDoc(page: Page) {
  const body = toAsciiJson({ schemaVersion: config.body.schemaVersion, type: "doc", content: [p(B1, T1), p(B2, T2)] });
  await page.addInitScript(
    ({ b }: { b: string }) => {
      let stored: unknown;
      Object.defineProperty(window, "nebulaHarness", {
        configurable: true,
        get: () => stored,
        set: (v: Harness) => {
          stored = v;
          const head = v.emptyHead("Shortcuts test") as { caps: Record<string, boolean> };
          v.setHead(1, { ...head, body: b });
          v.setLockHolder(1, "You");
          const root = document.getElementById("nebula-root")!;
          root.dataset.docId = "1";
          root.dataset.caps = JSON.stringify(head.caps);
        },
      });
      // Print is stubbed: the test only needs to know it was asked for.
      (window as unknown as { print: () => void }).print = () => {
        (window as unknown as { __printed: boolean }).__printed = true;
      };
    },
    { b: body },
  );
  await page.goto("harness/index.html");
  await page.waitForFunction(() => document.getElementById("nebula-root")?.dataset.nebulaLoaded === "1");
  await page.waitForFunction(() => window.nebulaHarness!.editor!.isEditable);
}

// Selects [from, to) of the plain text of block `id` and focuses the editor.
async function select(page: Page, id: string, from: number, to: number) {
  await page.evaluate(
    ({ id, from, to }) => {
      const ed = window.nebulaHarness!.editor!;
      let at = -1;
      ed.state.doc.descendants((n, pos) => {
        if (n.attrs.id === id) at = pos + 1;
        return at < 0;
      });
      // view.focus() is synchronous (the focus command waits for the next frame).
      ed.view.focus();
      ed.commands.setTextSelection({ from: at + from, to: at + to });
    },
    { id, from, to },
  );
  await expect.poll(() => page.evaluate(() => window.nebulaHarness!.editor!.view.hasFocus())).toBe(true);
}

async function setContent(page: Page, content: unknown[]) {
  await page.evaluate((c) => {
    window.nebulaHarness!.editor!.commands.setContent({ type: "doc", content: c } as never);
  }, content);
}

const press = (page: Page, keys: string) => page.keyboard.press(keys.replace(/^Mod\+/, "Control+").replace(/\+Mod\+/, "+Control+"));
const isActive = (page: Page, name: string, attrs?: Record<string, unknown>) =>
  page.evaluate(({ name, attrs }) => window.nebulaHarness!.editor!.isActive(name, attrs), { name, attrs });
const parentOf = (page: Page) =>
  page.evaluate(() => {
    const $from = window.nebulaHarness!.editor!.state.selection.$from;
    return { type: $from.parent.type.name, level: $from.parent.attrs.level as number | undefined, align: $from.parent.attrs.align as string | undefined };
  });
const count = (page: Page, type: string) =>
  page.evaluate((type) => {
    let n = 0;
    window.nebulaHarness!.editor!.state.doc.descendants((node) => {
      if (node.type.name === type) n += 1;
    });
    return n;
  }, type);
const listDepth = (page: Page) =>
  page.evaluate(() => {
    const $from = window.nebulaHarness!.editor!.state.selection.$from;
    let n = 0;
    for (let d = $from.depth; d > 0; d--) if (/List$/.test($from.node(d).type.name)) n += 1;
    return n;
  });

const MARKS: Record<string, string> = {
  bold: "bold",
  italic: "italic",
  underline: "underline",
  strike: "strike",
  superscript: "superscript",
  subscript: "subscript",
  code: "code",
};

// What pressing each shortcut must do.
const EFFECTS: Record<string, (page: Page, keys: string) => Promise<void>> = {
  link: async (page, keys) => {
    await select(page, B1, 0, 5);
    await press(page, keys);
    await expect(page.getByRole("dialog", { name: "Link" })).toBeVisible();
  },
  paragraph: async (page, keys) => {
    await select(page, B1, 0, 0);
    await page.evaluate(() => window.nebulaHarness!.editor!.commands.setHeading({ level: 2 }));
    await press(page, keys);
    expect((await parentOf(page)).type).toBe("paragraph");
  },
  quote: async (page, keys) => {
    await select(page, B1, 0, 0);
    await press(page, keys);
    expect(await isActive(page, "blockquote")).toBe(true);
  },
  codeBlock: async (page, keys) => {
    await select(page, B1, 0, 0);
    await press(page, keys);
    expect((await parentOf(page)).type).toBe("codeBlock");
  },
  orderedList: async (page, keys) => {
    await select(page, B1, 0, 0);
    await press(page, keys);
    expect(await isActive(page, "orderedList")).toBe(true);
  },
  bulletList: async (page, keys) => {
    await select(page, B1, 0, 0);
    await press(page, keys);
    expect(await isActive(page, "bulletList")).toBe(true);
  },
  taskList: async (page, keys) => {
    await select(page, B1, 0, 0);
    await press(page, keys);
    expect(await isActive(page, "taskList")).toBe(true);
  },
  indent: async (page, keys) => {
    await setContent(page, [{ type: "bulletList", content: ["One", "Two"].map((t, i) => ({ type: "listItem", content: [p(`blocklist000${i}`, t)] })) }]);
    await select(page, "blocklist0001", 1, 1);
    expect(await listDepth(page)).toBe(1);
    await press(page, keys);
    expect(await listDepth(page)).toBe(2);
  },
  outdent: async (page, keys) => {
    await setContent(page, [{ type: "bulletList", content: ["One", "Two"].map((t, i) => ({ type: "listItem", content: [p(`blocklist000${i}`, t)] })) }]);
    await select(page, "blocklist0001", 1, 1);
    await press(page, "Tab");
    expect(await listDepth(page)).toBe(2);
    await press(page, keys);
    expect(await listDepth(page)).toBe(1);
  },
  undo: async (page, keys) => {
    await select(page, B1, 0, 0);
    await page.keyboard.type("Q");
    expect(await page.evaluate(() => window.nebulaHarness!.editor!.getText())).toContain("QAlpha");
    await press(page, keys);
    expect(await page.evaluate(() => window.nebulaHarness!.editor!.getText())).not.toContain("QAlpha");
  },
  redo: async (page, keys) => {
    await select(page, B1, 0, 0);
    await page.keyboard.type("Q");
    await press(page, "Mod+Z");
    expect(await page.evaluate(() => window.nebulaHarness!.editor!.getText())).not.toContain("QAlpha");
    await press(page, keys);
    expect(await page.evaluate(() => window.nebulaHarness!.editor!.getText())).toContain("QAlpha");
  },
  find: async (page, keys) => {
    await select(page, B1, 0, 0);
    await press(page, keys);
    await expect(page.getByRole("search", { name: "Find and replace" }).getByRole("textbox", { name: "Find" })).toBeVisible();
    await expect(page.getByRole("textbox", { name: "Replace with" })).toBeHidden();
  },
  replace: async (page, keys) => {
    await select(page, B1, 0, 0);
    await press(page, keys);
    await expect(page.getByRole("textbox", { name: "Replace with" })).toBeVisible();
  },
  comment: async (page, keys) => {
    await select(page, B1, 0, 5);
    await press(page, keys);
    await expect(page.getByRole("form", { name: "New comment" })).toBeVisible();
  },
  footnote: async (page, keys) => {
    await select(page, B1, 5, 5);
    await press(page, keys);
    expect(await count(page, "footnoteRef")).toBe(1);
  },
  pageBreak: async (page, keys) => {
    await select(page, B1, 5, 5);
    await press(page, keys);
    expect(await count(page, "pageBreak")).toBe(1);
    expect(await count(page, "hardBreak")).toBe(0);
  },
  print: async (page, keys) => {
    await select(page, B1, 0, 0);
    await press(page, keys);
    await page.waitForFunction(() => (window as unknown as { __printed?: boolean }).__printed === true);
  },
  save: async (page, keys) => {
    await select(page, B1, 0, 0);
    await page.keyboard.type("S");
    await press(page, keys);
    await page.waitForFunction(() => window.nebulaHarness!.calls().includes("save"));
  },
  shortcuts: async (page, keys) => {
    await select(page, B1, 0, 0);
    await press(page, keys);
    await expect(page.getByRole("dialog", { name: "Keyboard shortcuts" })).toBeVisible();
  },
};

for (const s of SHORTCUTS) {
  test(`${s.label} is bound to ${s.keys.join(" and ")}`, async ({ page }) => {
    for (const keys of s.keys) {
      await openDoc(page);
      const mark = MARKS[s.id];
      const level = /^heading(\d)$/.exec(s.id)?.[1];
      const align = /^align(\w+)$/.exec(s.id)?.[1]?.toLowerCase();
      if (mark !== undefined) {
        await select(page, B1, 0, 5);
        await press(page, keys);
        expect(await isActive(page, mark)).toBe(true);
      } else if (level !== undefined) {
        await select(page, B1, 0, 0);
        await press(page, keys);
        expect(await parentOf(page)).toMatchObject({ type: "heading", level: Number(level) });
      } else if (align !== undefined) {
        await select(page, B1, 0, 0);
        // Start from another alignment so "left" is a change too.
        if (align === "left") await page.evaluate(() => window.nebulaHarness!.editor!.commands.updateAttributes("paragraph", { align: "center" }));
        await press(page, keys);
        expect((await parentOf(page)).align).toBe(align);
      } else {
        const effect = EFFECTS[s.id];
        expect(effect, `no effect written for ${s.id}`).toBeDefined();
        await effect!(page, keys);
      }
    }
  });
}

test("the dialog lists every shortcut in the map", async ({ page }) => {
  await openDoc(page);
  await page.getByRole("button", { name: "More formatting" }).click();
  await page.getByRole("menuitem", { name: "Keyboard shortcuts" }).click();
  const dialog = page.getByRole("dialog", { name: "Keyboard shortcuts" });
  await expect(dialog).toBeVisible();
  const rows = await dialog.locator("tr[data-shortcut]").evaluateAll((trs) =>
    trs.map((tr) => ({ id: tr.getAttribute("data-shortcut"), label: tr.querySelector("th")?.textContent, keys: Array.from(tr.querySelectorAll("kbd")).map((k) => k.textContent) })),
  );
  expect(rows).toEqual(SHORTCUTS.map((s) => ({ id: s.id, label: s.label, keys: s.keys.map((k) => displayKeys(k, false)) })));
  const groups = await dialog.locator("h3").allTextContents();
  expect(groups).toEqual(SHORTCUTS.map((s) => s.group).filter((g, i, a) => a.indexOf(g) === i));
});

test("Mod+/ opens the dialog and Escape closes it", async ({ page }) => {
  await openDoc(page);
  await select(page, B2, 2, 2);
  await press(page, "Mod+/");
  const dialog = page.getByRole("dialog", { name: "Keyboard shortcuts" });
  await expect(dialog).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(dialog).toBeHidden();
  await expect.poll(() => page.evaluate(() => window.nebulaHarness!.editor!.view.hasFocus())).toBe(true);
});

test("Alt+F10 focuses the toolbar and Escape returns to the text", async ({ page }) => {
  await openDoc(page);
  await select(page, B2, 2, 2);
  await page.keyboard.press("Alt+F10");
  await expect.poll(() => page.evaluate(() => document.activeElement?.closest("[role=toolbar]") !== null)).toBe(true);
  await page.keyboard.press("ArrowRight");
  await expect.poll(() => page.evaluate(() => document.activeElement?.closest("[role=toolbar]") !== null)).toBe(true);
  await page.keyboard.press("Escape");
  await expect.poll(() => page.evaluate(() => window.nebulaHarness!.editor!.view.hasFocus())).toBe(true);
});

test("F6 cycles the regions", async ({ page }) => {
  await openDoc(page);
  await select(page, B1, 0, 0);
  const region = () =>
    page.evaluate(() => {
      const a = document.activeElement;
      if (a === null) return "none";
      if (a.closest(".nebula-toolbar")) return "toolbar";
      if (a.closest(".nebula-outline")) return "outline";
      if (a.closest(".nebula-comment-margin")) return "comments";
      if (a.closest(".nebula-status")) return "status";
      if (a.closest(".ProseMirror")) return "pages";
      return a.className || a.tagName;
    });
  expect(await region()).toBe("pages");
  const seen: string[] = [];
  for (let i = 0; i < 5; i++) {
    await page.keyboard.press("F6");
    seen.push(await region());
  }
  expect(seen).toEqual(["comments", "status", "toolbar", "outline", "pages"]);
  await page.keyboard.press("Shift+F6");
  expect(await region()).toBe("outline");
});
