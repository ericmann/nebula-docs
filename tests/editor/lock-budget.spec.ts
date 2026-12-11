import { expect, test, type Page } from "@playwright/test";
import { toAsciiJson } from "../../client/lib/ascii";
import { config } from "../../sp/lib/config";
import { lockState } from "../../sp/lib/locks";

// The lock's two timings against the rate limits (docs/tuning.md "lock.heartbeatMs", "lock.ttlMs"), on the harness
// with Playwright's clock. Every limit is read from config.
type Harness = { emptyHead: (t: string) => Record<string, unknown>; setHead: (id: number, h: unknown) => void; setLockHolder: (id: number, name: string | null) => void };

const MINUTE_MS = 60_000;
const WRITE_CALLS = ["acquireLock", "heartbeat", "breakLock", "releaseLock", "rename", "saveSetup"];

// "30/min" -> 30 per minute.
function perMinute(limit: string): number {
  const m = /^(\d+)\/(min|minute|hour|h|sec|s)$/.exec(limit);
  if (!m) throw new Error(`unreadable rate limit ${limit}`);
  const n = Number(m[1]);
  if (m[2] === "hour" || m[2] === "h") return n / 60;
  if (m[2] === "sec" || m[2] === "s") return n * 60;
  return n;
}

async function openDoc(page: Page) {
  const body = toAsciiJson({ schemaVersion: config.body.schemaVersion, type: "doc", content: [{ type: "paragraph", content: [{ type: "text", text: "Start" }] }] });
  await page.clock.install();
  await page.addInitScript((b: string) => {
    let stored: unknown;
    Object.defineProperty(window, "nebulaHarness", {
      configurable: true,
      get: () => stored,
      set: (v: Harness) => {
        stored = v;
        const head = v.emptyHead("Lock budget") as { caps: Record<string, boolean> };
        v.setHead(1, { ...head, body: b });
        v.setLockHolder(1, null);
        const root = document.getElementById("nebula-root")!;
        root.dataset.docId = "1";
        root.dataset.caps = JSON.stringify(head.caps);
      },
    });
  }, body);
  await page.goto("harness/index.html");
  await page.waitForFunction(() => document.getElementById("nebula-root")?.dataset.nebulaLoaded === "1");
}

const calls = (page: Page) => page.evaluate(() => window.nebulaHarness!.calls());
const countOf = (list: string[], names: string[]) => list.filter((c) => names.includes(c)).length;

test("an idle editor stays under the write rate limit", async ({ page }) => {
  await openDoc(page);
  const before = countOf(await calls(page), WRITE_CALLS);
  const minutes = 5;
  for (let i = 0; i < minutes; i++) await page.clock.runFor(MINUTE_MS);
  const used = countOf(await calls(page), WRITE_CALLS) - before;
  const rate = used / minutes;
  test.info().annotations.push({ type: "measured", description: `idle: ${rate} write calls per minute (limit ${perMinute(config.rate.write)})` });
  console.log(`idle: ${rate} write calls per minute (limit ${perMinute(config.rate.write)})`);
  expect(used).toBeGreaterThan(0);
  expect(rate).toBeLessThanOrEqual(perMinute(config.rate.write));
});

test("a typing editor stays under the save rate limit", async ({ page }) => {
  await openDoc(page);
  await page.evaluate(() => {
    const ed = window.nebulaHarness!.editor!;
    ed.view.focus();
    ed.commands.setTextSelection(ed.state.doc.content.size - 1);
  });
  const before = await calls(page);
  // Typing in short bursts with just enough quiet after each for a save (config.save.idleMs): the most saves a
  // person can cause, since a save waits for quiet and never comes sooner than config.save.minIntervalMs.
  const cycleMs = config.save.idleMs + 100;
  const cycles = Math.ceil((2 * MINUTE_MS) / cycleMs);
  for (let i = 0; i < cycles; i++) {
    await page.keyboard.type("x");
    await page.clock.runFor(cycleMs);
  }
  const after = await calls(page);
  const saves = countOf(after, ["save"]) - countOf(before, ["save"]);
  const writes = countOf(after, WRITE_CALLS) - countOf(before, WRITE_CALLS);
  test.info().annotations.push({ type: "measured", description: `typing: ${saves / 2} saves and ${writes / 2} write calls per minute` });
  console.log(`typing: ${saves / 2} saves and ${writes / 2} write calls per minute`);
  expect(saves).toBeGreaterThan(0);
  expect(saves / 2).toBeLessThanOrEqual(perMinute(config.rate.save));
  expect(writes / 2).toBeLessThanOrEqual(perMinute(config.rate.write));
});

test("the lock survives two missed heartbeats", () => {
  const me = 7;
  const lockAtSec = 1_000;
  const lastBeatMs = lockAtSec * 1000;
  // Two heartbeats missed: the third arrives a little late.
  const late = lastBeatMs + 2 * config.lock.heartbeatMs + config.lock.heartbeatMs / 2;
  expect(lockState(late, me, lockAtSec, me, config.lock.ttlMs)).toBe("mine");
  // How many whole intervals the ttl covers: the misses tolerated is that minus one.
  const tolerated = Math.ceil(config.lock.ttlMs / config.lock.heartbeatMs) - 1;
  expect(tolerated).toBeGreaterThanOrEqual(2);
  // After the ttl the lock is free to take.
  expect(lockState(lastBeatMs + config.lock.ttlMs, me, lockAtSec, me, config.lock.ttlMs)).toBe("expired");
});
