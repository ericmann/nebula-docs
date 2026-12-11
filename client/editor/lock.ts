// The editing lock in the client (docs/SPEC.md 6.4 "Lock"). start() acquires; while the lock is ours a heartbeat
// goes out every config.lock.heartbeatMs; while another person holds it the client asks again on the same
// interval; pagehide releases it. Time comes from client/platform/clock.ts. The server decides; this file only
// reports what it answered (rule 7).
import type { LockView } from "../../sp/lib/types";
import { config } from "../../sp/lib/config";
import { nowMs } from "../platform/clock";
import { getServer } from "../platform/server";

export type LockHandlers = {
  onMine: () => void;
  onHeld: (holderName: string) => void;
};

export type EditLock = {
  start: () => Promise<boolean>;
  reacquire: () => Promise<boolean>;
  takeOver: () => Promise<boolean>;
  release: () => void;
  mine: () => boolean;
  dispose: () => void;
};

export function createLock(docId: number, handlers: LockHandlers): EditLock {
  let mine = false;
  let timer: ReturnType<typeof setTimeout> | null = null;
  let lastAskMs = 0;
  let released = false;

  const stopTimer = () => {
    if (timer !== null) clearTimeout(timer);
    timer = null;
  };

  // Heartbeat while ours, re-ask while held: both on the configured interval from the last answer.
  const scheduleNext = () => {
    stopTimer();
    if (released) return;
    const due = lastAskMs + config.lock.heartbeatMs;
    timer = setTimeout(tick, Math.max(0, due - nowMs()));
  };

  const apply = (view: LockView): boolean => {
    lastAskMs = nowMs();
    const ours = view.state === "mine";
    if (ours !== mine || !ours) {
      mine = ours;
      if (ours) handlers.onMine();
      else handlers.onHeld(view.holderName);
    }
    scheduleNext();
    return ours;
  };

  const ask = (call: Promise<LockView>): Promise<boolean> =>
    call.then(apply, () => {
      // No answer (network): keep the current state and try again on the next interval.
      lastAskMs = nowMs();
      scheduleNext();
      return mine;
    });

  function tick(): void {
    timer = null;
    if (released) return;
    const server = getServer();
    void ask(mine ? server.heartbeat(docId) : server.acquireLock(docId));
  }

  const onPageHide = () => lock.release();

  const lock: EditLock = {
    start: () => {
      released = false;
      window.addEventListener("pagehide", onPageHide);
      return ask(getServer().acquireLock(docId));
    },
    reacquire: () => ask(getServer().acquireLock(docId)),
    takeOver: () => ask(getServer().breakLock(docId)),
    release: () => {
      if (released) return;
      released = true;
      stopTimer();
      if (mine) void getServer().releaseLock(docId).catch(() => undefined);
      mine = false;
    },
    mine: () => mine,
    dispose: () => {
      stopTimer();
      window.removeEventListener("pagehide", onPageHide);
    },
  };
  return lock;
}
