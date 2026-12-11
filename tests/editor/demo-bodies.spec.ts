import { expect, test, type Page } from "@playwright/test";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

// The demo bodies and threads tools/gen-demo.mjs writes (docs/fixtures/demo-docs/bodies.json, the same data as
// sp/data/demoContent.ts), loaded into the harness editor.
type Json = { type: string; attrs?: Record<string, unknown>; content?: Json[]; text?: string; marks?: { type: string }[] };
type Thread = { authorKey: string; open: boolean; anchor: { blockId: string; start: number; end: number; quote: string }; expect: string };
type Demo = Record<string, { body: Json & { schemaVersion: number }; threads: Thread[] }>;

const at = (rel: string) => fileURLToPath(new URL(rel, import.meta.url));
const DEMO = JSON.parse(readFileSync(at("../../docs/fixtures/demo-docs/bodies.json"), "utf8")) as Demo;
const ID = /^[a-z0-9]{8,32}$/;

// Types, ids, texts and mark names in document order: what "without loss" compares.
function canon(node: Json, out: string[] = []): string[] {
  const id = typeof node.attrs?.id === "string" ? `#${node.attrs.id}` : "";
  const marks = (node.marks ?? []).map((m) => m.type).join("+");
  out.push(node.type === "text" ? `text[${marks}]:${node.text ?? ""}` : `${node.type}${id}`);
  for (const c of node.content ?? []) canon(c, out);
  return out;
}

async function open(page: Page) {
  await page.goto("harness/index.html");
  await page.waitForFunction(() => window.nebulaHarness?.mounted === true);
}

test("every demo body loads under the schema without loss", async ({ page }) => {
  await open(page);
  expect(Object.keys(DEMO).length).toBe(10);
  for (const [key, demo] of Object.entries(DEMO)) {
    const loaded = await page.evaluate((body) => {
      const ed = window.nebulaHarness!.editor!;
      const node = ed.schema.nodeFromJSON(body);
      node.check();
      return node.toJSON() as unknown;
    }, demo.body);
    expect(canon(loaded as Json), key).toEqual(canon(demo.body));
    expect(demo.body.schemaVersion, key).toBe(1);
  }
});

test("every block id is unique and matches the anchor pattern", () => {
  const seen = new Set<string>();
  for (const [key, demo] of Object.entries(DEMO)) {
    const ids: string[] = [];
    const walk = (n: Json) => {
      if (n.type !== "doc" && n.type !== "text" && n.type !== "footnoteRef" && n.type !== "hardBreak") {
        expect(typeof n.attrs?.id, `${key} ${n.type}`).toBe("string");
        ids.push(String(n.attrs?.id));
      }
      for (const c of n.content ?? []) walk(c);
    };
    walk(demo.body);
    for (const id of ids) {
      expect(id, key).toMatch(ID);
      expect(seen.has(id), `${key} ${id}`).toBe(false);
      seen.add(id);
    }
  }
});

test("every thread declared exact resolves as exact", async ({ page }) => {
  await open(page);
  let exact = 0;
  for (const [key, demo] of Object.entries(DEMO)) {
    if (demo.threads.length === 0) continue;
    const states = await page.evaluate(
      ({ body, threads }) => {
        const ed = window.nebulaHarness!.editor!;
        ed.commands.setContent(body as never);
        ed.commands.setCommentThreads(
          threads.map((t, i) => ({
            id: i + 1,
            anchor: t.anchor,
            open: true,
            authorName: t.authorKey,
            createdAt: 1,
            canResolve: true,
            comments: [{ id: i + 1, authorName: t.authorKey, body: "x", createdAt: 1, edited: false, deleted: false, mine: false, canDelete: false }],
          })),
        );
        const plugin = ed.state.plugins.find((pl) => (pl as unknown as { key: string }).key.startsWith("nebulaComments"));
        const st = plugin?.getState(ed.state) as { anchors: { threadId: number; state: string }[] } | undefined;
        const byId = new Map((st?.anchors ?? []).map((a) => [a.threadId, a.state]));
        return threads.map((_, i) => byId.get(i + 1) ?? "missing");
      },
      { body: demo.body, threads: demo.threads },
    );
    demo.threads.forEach((t, i) => {
      if (t.expect === "exact") {
        exact += 1;
        expect(states[i], `${key} thread ${i + 1}: "${t.anchor.quote}"`).toBe("exact");
      } else expect(states[i], `${key} thread ${i + 1}`).toBe(t.expect === "block" ? "block" : "detached");
    });
  }
  expect(exact).toBeGreaterThan(20);
});

test("the generated module is ASCII", () => {
  const text = readFileSync(at("../../sp/data/demoContent.ts"), "utf8");
  const bad: number[] = [];
  for (let i = 0; i < text.length; i++) {
    const c = text.charCodeAt(i);
    if (c > 0x7e || (c < 0x20 && c !== 0x0a)) bad.push(i);
  }
  expect(bad).toEqual([]);
  expect(text).toContain("export const DEMO_CONTENT: DemoContent[]");
});
