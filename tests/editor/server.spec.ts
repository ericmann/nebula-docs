import { expect, test } from "@playwright/test";

const ENV = '{"schemaVersion":1,"type":"doc","content":[{"type":"paragraph"}]}';

test.beforeEach(async ({ page }) => {
  await page.goto("harness/index.html");
  await page.waitForFunction(() => window.nebulaHarness?.mounted === true);
});

test("the in-memory server saves and returns the next revision", async ({ page }) => {
  const result = await page.evaluate(async (body) => {
    const s = window.nebulaHarness!.server;
    await s.acquireLock(1);
    const head = await s.readHead(1);
    const saved = await s.save(1, body, head.rev, 0, []);
    const after = await s.readHead(1);
    return { before: head.rev, saved: saved.rev, after: after.rev, body: after.body };
  }, ENV);
  expect(result.saved).toBe(result.before + 1);
  expect(result.after).toBe(result.saved);
  expect(result.body).toBe(ENV);
});

test("a stale baseRev is refused with the head revision and editor name", async ({ page }) => {
  const result = await page.evaluate(async (body) => {
    const h = window.nebulaHarness!;
    h.setLockHolder(1, "Ines Halloran");
    h.setLockHolder(1, "You");
    const head = await h.server.readHead(1);
    try {
      await h.server.save(1, body, head.rev - 1, 0, []);
      return null;
    } catch (e) {
      const err = e as { name: string; code: string; detail: { headRev: number; editorName: string } | null };
      return { name: err.name, code: err.code, detail: err.detail, rev: head.rev };
    }
  }, ENV);
  expect(result).not.toBeNull();
  expect(result!.name).toBe("ServerError");
  expect(result!.code).toBe("stale");
  expect(result!.detail).toEqual({ headRev: result!.rev, editorName: "Ines Halloran" });
});

test("a save without the lock is refused as no_lock", async ({ page }) => {
  const code = await page.evaluate(async (body) => {
    const s = window.nebulaHarness!.server;
    const head = await s.readHead(1);
    try {
      await s.save(1, body, head.rev, 0, []);
      return "saved";
    } catch (e) {
      return (e as { code: string }).code;
    }
  }, ENV);
  expect(code).toBe("no_lock");
});

test("failNext makes exactly one call fail", async ({ page }) => {
  const codes = await page.evaluate(async () => {
    const h = window.nebulaHarness!;
    h.failNext("readHead", "network");
    const out: string[] = [];
    for (let i = 0; i < 2; i++) {
      try {
        await h.server.readHead(1);
        out.push("ok");
      } catch (e) {
        out.push((e as { code: string }).code);
      }
    }
    return out;
  });
  expect(codes).toEqual(["network", "ok"]);
});

test("saveSetup stores the setup and readHead returns it", async ({ page }) => {
  const result = await page.evaluate(async () => {
    const s = window.nebulaHarness!.server;
    const head = await s.readHead(1);
    const setup = {
      ...head.setup,
      page: { ...head.setup.page, orientation: "landscape" as const, marginLeftMil: head.setup.page.marginLeftMil + 250 },
      headerText: "Walk header",
    };
    await s.saveSetup(1, setup);
    const after = await s.readHead(1);
    return { sent: setup, got: after.setup };
  });
  expect(result.got).toEqual(result.sent);
});

test("saveSetup refuses a margin under the minimum", async ({ page }) => {
  const result = await page.evaluate(async () => {
    const s = window.nebulaHarness!.server;
    const head = await s.readHead(1);
    const setup = { ...head.setup, page: { ...head.setup.page, marginTopMil: 0 } };
    try {
      await s.saveSetup(1, setup);
      return { code: "saved", codes: [] as string[], kept: false };
    } catch (e) {
      const err = e as { code: string; codes: string[] };
      const after = await s.readHead(1);
      return { code: err.code, codes: err.codes, kept: after.setup.page.marginTopMil === head.setup.page.marginTopMil };
    }
  });
  expect(result.code).toBe("invalid_input");
  expect(result.codes.length).toBeGreaterThan(0);
  expect(result.kept).toBe(true);
});

test("readSnapshot returns the body saved at that revision", async ({ page }) => {
  const result = await page.evaluate(async () => {
    const s = window.nebulaHarness!.server;
    await s.acquireLock(1);
    const head = await s.readHead(1);
    const one = '{"schemaVersion":1,"type":"doc","content":[{"type":"paragraph","content":[{"type":"text","text":"first"}]}]}';
    const two = '{"schemaVersion":1,"type":"doc","content":[{"type":"paragraph","content":[{"type":"text","text":"second"}]}]}';
    const a = await s.save(1, one, head.rev, 1, []);
    const b = await s.save(1, two, a.rev, 1, []);
    return { a: await s.readSnapshot(1, a.rev), b: await s.readSnapshot(1, b.rev), first: await s.readSnapshot(1, head.rev), revs: [head.rev, a.rev, b.rev], one, two, original: head.body };
  });
  expect(result.a.body).toBe(result.one);
  expect(result.a.rev).toBe(result.revs[1]);
  expect(result.b.body).toBe(result.two);
  expect(result.first.body).toBe(result.original);
  expect(result.a.title).toBe("Harness document");
  expect(result.a.setup.page.paper).toBe("letter");
});

test("an unknown revision is not_found", async ({ page }) => {
  const code = await page.evaluate(async () => {
    try {
      await window.nebulaHarness!.server.readSnapshot(1, 999);
      return "found";
    } catch (e) {
      return (e as { code: string }).code;
    }
  });
  expect(code).toBe("not_found");
});
