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

const ANCHOR = { blockId: "abcdefgh0001", start: 0, end: 5, quote: "Hello" };

test("createThread adds an open thread and leaves rev unchanged", async ({ page }) => {
  const result = await page.evaluate(async (anchor) => {
    const s = window.nebulaHarness!.server;
    const before = await s.readHead(1);
    const threads = await s.createThread(1, anchor, "First comment");
    const after = await s.readHead(1);
    return { before: before.rev, after: after.rev, threads, head: after.threads };
  }, ANCHOR);
  expect(result.after).toBe(result.before);
  expect(result.threads.length).toBe(1);
  const t = result.threads[0]!;
  expect(t.open).toBe(true);
  expect(t.anchor).toEqual(ANCHOR);
  expect(t.comments.map((c) => [c.body, c.mine, c.deleted])).toEqual([["First comment", true, false]]);
  expect(result.head).toEqual(result.threads);
});

test("a deleted comment stays as deleted", async ({ page }) => {
  const threads = await page.evaluate(async (anchor) => {
    const h = window.nebulaHarness!;
    const s = h.server;
    let list = await s.createThread(1, anchor, "Opening");
    list = await s.reply(1, list[0]!.id, "A reply");
    const replyId = list[0]!.comments[1]!.id;
    return await s.deleteComment(1, replyId);
  }, ANCHOR);
  expect(threads.length).toBe(1);
  const comments = threads[0]!.comments;
  expect(comments.length).toBe(2);
  expect(comments[1]).toMatchObject({ deleted: true, body: "", canDelete: false });
  expect(comments[0]).toMatchObject({ deleted: false, body: "Opening" });
});

test("deleting a thread's only comment removes the thread", async ({ page }) => {
  const result = await page.evaluate(async (anchor) => {
    const s = window.nebulaHarness!.server;
    const list = await s.createThread(1, anchor, "Only one");
    const after = await s.deleteComment(1, list[0]!.comments[0]!.id);
    return { after, listed: await s.listThreads(1) };
  }, ANCHOR);
  expect(result.after).toEqual([]);
  expect(result.listed).toEqual([]);
});

test("save applies anchor updates to that document's threads only", async ({ page }) => {
  const result = await page.evaluate(async (anchor) => {
    const h = window.nebulaHarness!;
    const s = h.server;
    const two = await s.createDocument("Second", null);
    const mine = await s.createThread(1, anchor, "On doc 1");
    const other = await s.createThread(two.id, anchor, "On doc 2");
    const t1 = mine[0]!.id;
    const t2 = other[0]!.id;
    await s.acquireLock(1);
    const head = await s.readHead(1);
    await s.save(1, head.body.replace('"content":[]', '"content":[{"type":"paragraph"}]'), head.rev, 0, [
      { threadId: t1, start: 2, end: 7 },
      { threadId: t2, start: 9, end: 12 },
    ]);
    return { one: (await s.listThreads(1))[0]!.anchor, two: (await s.listThreads(two.id))[0]!.anchor };
  }, ANCHOR);
  expect(result.one).toEqual({ ...ANCHOR, start: 2, end: 7 });
  expect(result.two).toEqual(ANCHOR);
});

test("setViewer decides mine, canDelete and canResolve", async ({ page }) => {
  const result = await page.evaluate(async (anchor) => {
    const h = window.nebulaHarness!;
    const s = h.server;
    const base = h.emptyHead("x").caps;
    await s.createThread(1, anchor, "Owner's note");
    h.setViewer({ name: "Ines Halloran", caps: { ...base, edit: false, breakLock: false, share: false } });
    const asCommenter = await s.listThreads(1);
    h.setViewer({ name: "Dev Okafor", caps: { ...base, edit: false, comment: false, breakLock: false, share: false } });
    const asViewer = await s.listThreads(1);
    let refused = "";
    try {
      await s.reply(1, asViewer[0]!.id, "Viewer reply");
    } catch (e) {
      refused = (e as { code: string }).code;
    }
    return { asCommenter: asCommenter[0]!, asViewer: asViewer[0]!, refused };
  }, ANCHOR);
  expect(result.asCommenter.comments[0]).toMatchObject({ mine: false, canDelete: false });
  expect(result.asCommenter.canResolve).toBe(false);
  expect(result.asViewer.canResolve).toBe(false);
  expect(result.refused).toBe("forbidden");
});

test("importBody fills a new document and records an import version", async ({ page }) => {
  const result = await page.evaluate(async (body) => {
    const s = window.nebulaHarness!.server;
    const { id } = await s.createDocument("Report", null);
    const before = await s.readHead(id);
    const done = await s.importBody(id, body, 0, "Report.docx");
    const after = await s.readHead(id);
    return { before: before.rev, rev: done.rev, after: after.rev, body: after.body, versions: s.versions(id) };
  }, ENV);
  expect(result.rev).toBe(result.before + 1);
  expect(result.after).toBe(result.rev);
  expect(result.body).toBe(ENV);
  expect(result.versions[result.versions.length - 1]).toEqual({ rev: result.rev, kind: "import", label: "Imported from Report.docx" });
});

test("importBody is refused on a document that already has saves", async ({ page }) => {
  const result = await page.evaluate(async (body) => {
    const s = window.nebulaHarness!.server;
    await s.acquireLock(1);
    const head = await s.readHead(1);
    await s.save(1, body, head.rev, 0, []);
    const saved = await s.readHead(1);
    try {
      await s.importBody(1, body, 0, "Late.docx");
      return { code: "accepted", rev: saved.rev, after: -1, kinds: [] as string[] };
    } catch (e) {
      const after = await s.readHead(1);
      return { code: (e as { code: string }).code, rev: saved.rev, after: after.rev, kinds: s.versions(1).map((v) => v.kind) };
    }
  }, ENV);
  expect(result.code).toBe("not_new");
  expect(result.after).toBe(result.rev);
  expect(result.kinds).not.toContain("import");
});
