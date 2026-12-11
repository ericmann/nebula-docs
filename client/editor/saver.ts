// Autosave (docs/SPEC.md 6.4 "Saving"). After config.save.idleMs of quiet, and never more often than
// config.save.minIntervalMs, the saver sends toAsciiJson(doc) with baseRev, the word count and the anchors (an
// empty list until P6-21). One save is in flight at a time. A network or server failure is retried after each
// entry of config.save.retryMs; stale and no_lock are never retried here: they go to the handlers and the saver
// holds until resume(). Timing rules live in client/lib/saveState.ts; time comes from client/platform/clock.ts.
// Every change also writes the unsaved body to the draft buffer (at most once per animation frame), and a save
// that leaves nothing unsaved clears it.
import type { Editor } from "@tiptap/core";
import { config } from "../../sp/lib/config";
import { toAsciiJson } from "../lib/ascii";
import { nextSaveAt, retryDelay, type SaveState } from "../lib/saveState";
import { countWords } from "../lib/words";
import { nowMs } from "../platform/clock";
import { clearDraft, putDraft } from "../platform/draftBuffer";
import { getServer, ServerError } from "../platform/server";

export type SaverHandlers = {
  onState?: (state: SaveState, rev: number) => void;
  onStale?: (error: ServerError) => void;
  onNoLock?: (error: ServerError) => void;
  onGiveUp?: (error: ServerError) => void;
};

export type SaverOptions = { title?: () => string };

export type Saver = {
  saveNow: () => void;
  resume: () => void;
  setBaseRev: (rev: number) => void;
  baseRev: () => number;
  state: () => SaveState;
  dirty: () => boolean;
  dispose: () => void;
};

function wordsOf(editor: Editor): number {
  return countWords(editor.state.doc.textBetween(0, editor.state.doc.content.size, " ", " "));
}

// The body exactly as stored: the envelope first, then the editor's JSON (type, attrs, content).
export function bodyOf(editor: Editor): string {
  const json = editor.getJSON();
  return toAsciiJson({ schemaVersion: config.body.schemaVersion, ...json });
}

function asServerError(e: unknown): ServerError {
  if (e instanceof ServerError) return e;
  return new ServerError(0, "network", e instanceof Error ? e.message : "The save failed.");
}

export function createSaver(
  editor: Editor,
  docId: number,
  startRev: number,
  handlers: SaverHandlers = {},
  options: SaverOptions = {},
): Saver {
  let rev = startRev;
  let state: SaveState = "saved";
  let dirty = false;
  let inFlight = false;
  let held = false;
  let again = false;
  let attempt = 0;
  let lastChangeMs = 0;
  let lastSaveStartMs = Number.NEGATIVE_INFINITY;
  let timer: ReturnType<typeof setTimeout> | null = null;
  let draftFrame: number | null = null;

  // One buffer write per animation frame at most, of the body as it is then.
  const bufferDraft = () => {
    if (draftFrame !== null) return;
    draftFrame = requestAnimationFrame(() => {
      draftFrame = null;
      if (!dirty && !inFlight) return;
      void putDraft(docId, {
        body: bodyOf(editor),
        baseRev: rev,
        title: options.title ? options.title() : "",
        wordCount: wordsOf(editor),
        atMs: nowMs(),
      });
    });
  };

  const setState = (next: SaveState) => {
    state = next;
    handlers.onState?.(state, rev);
  };

  const clear = () => {
    if (timer !== null) clearTimeout(timer);
    timer = null;
  };

  const at = (whenMs: number) => {
    clear();
    timer = setTimeout(fire, Math.max(0, whenMs - nowMs()));
  };

  const schedule = () => {
    if (!dirty || inFlight || held) return;
    at(nextSaveAt(lastChangeMs, lastSaveStartMs, config.save.idleMs, config.save.minIntervalMs));
  };

  function fire(): void {
    timer = null;
    if (!dirty || inFlight || held) return;
    const body = bodyOf(editor);
    const words = wordsOf(editor);
    dirty = false;
    inFlight = true;
    lastSaveStartMs = nowMs();
    setState("saving");
    getServer()
      .save(docId, body, rev, words, [])
      .then((result) => {
        inFlight = false;
        attempt = 0;
        rev = result.rev;
        if (dirty) {
          setState("saving");
          if (again) {
            again = false;
            fire();
          } else schedule();
        } else {
          setState("saved");
          void clearDraft(docId);
        }
      })
      .catch((e: unknown) => {
        inFlight = false;
        again = false;
        dirty = true;
        const error = asServerError(e);
        if (error.code === "stale" || error.code === "no_lock") {
          held = true;
          setState("unsaved");
          if (error.code === "stale") handlers.onStale?.(error);
          else handlers.onNoLock?.(error);
          return;
        }
        const delay = retryDelay(attempt, config.save.retryMs);
        setState("unsaved");
        if (delay === null) {
          attempt = 0;
          handlers.onGiveUp?.(error);
          return;
        }
        attempt = attempt + 1;
        at(nowMs() + delay);
      });
  }

  const onTransaction = ({ transaction }: { transaction: { docChanged: boolean } }) => {
    if (!transaction.docChanged) return;
    dirty = true;
    lastChangeMs = nowMs();
    bufferDraft();
    if (held) return;
    if (attempt > 0 && timer !== null) return; // a retry is already scheduled
    if (!inFlight) setState("saving");
    schedule();
  };
  editor.on("transaction", onTransaction);

  return {
    saveNow: () => {
      if (held || !dirty) return;
      if (inFlight) {
        again = true;
        return;
      }
      clear();
      fire();
    },
    resume: () => {
      held = false;
      attempt = 0;
      schedule();
    },
    setBaseRev: (next: number) => {
      rev = next;
    },
    baseRev: () => rev,
    state: () => state,
    dirty: () => dirty || inFlight,
    dispose: () => {
      clear();
      if (draftFrame !== null) cancelAnimationFrame(draftFrame);
      editor.off("transaction", onTransaction);
    },
  };
}
