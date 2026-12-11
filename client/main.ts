// Entry point of the nebula-editor bundle (docs/SPEC.md section 4). Mounts on every element carrying
// data-nebula-mount, dispatching on its kind: "library" mounts the title filter, "editor" the editor.
import "./ui/editor.css";
import type { Editor } from "@tiptap/core";
import type { Caps } from "../sp/lib/types";
import { createEditor, loadBody } from "./editor/editor";
import { createSaver, type Saver } from "./editor/saver";
import { fromAsciiJson } from "./lib/ascii";
import { clearDraft, getDraft } from "./platform/draftBuffer";
import { getServer } from "./platform/server";
import { applyDocType, applyPageSetup, buildFrame, showStatusLine, type Frame } from "./ui/frame";
import { mountLibraryFilter } from "./ui/libraryFilter";
import { showDraftNotice } from "./ui/draftNotice";
import { offerDraft } from "./ui/draftPrompt";
import { bindSaveStatus } from "./ui/saveStatus";
import { buildToolbar } from "./ui/toolbar";

export type MountHandle = { editor: Editor | null };

const handles = new WeakMap<HTMLElement, MountHandle>();

// The page passes Caps as JSON in data-caps (docs/SPEC.md 6.4 "Capabilities"); null when absent or unreadable.
function readCaps(root: HTMLElement): Caps | null {
  const raw = root.dataset.caps;
  if (raw === undefined || raw === "") return null;
  try {
    const parsed = JSON.parse(raw) as unknown;
    return typeof parsed === "object" && parsed !== null ? (parsed as Caps) : null;
  } catch {
    return null;
  }
}

function readDocId(root: HTMLElement): number | null {
  const id = Number(root.dataset.docId ?? "");
  return Number.isInteger(id) && id > 0 ? id : null;
}

// Mod+S saves now, wherever focus is on the page.
function bindSaveKey(saver: Saver): void {
  document.addEventListener("keydown", (e) => {
    if ((e.ctrlKey || e.metaKey) && !e.altKey && e.key.toLowerCase() === "s") {
      e.preventDefault();
      saver.saveNow();
    }
  });
}

// A buffered draft that differs from the head is offered back. Restoring loads it with its own baseRev, so a draft
// older than the head meets the stale flow on its next save; a draft equal to the head is simply cleared.
function offerBufferedDraft(editor: Editor, saver: Saver, docId: number, headBody: string): void {
  void getDraft(docId).then((draft) => {
    if (draft === null) return;
    if (draft.body === headBody) {
      void clearDraft(docId);
      return;
    }
    offerDraft(draft, {
      restore: () => {
        saver.setBaseRev(draft.baseRev);
        loadBody(editor, fromAsciiJson(draft.body));
      },
      discard: () => {
        void clearDraft(docId);
      },
    });
  });
}

function syncDocType(frame: Frame, editor: Editor): void {
  const attrs = editor.state.doc.attrs;
  applyDocType(frame, String(attrs.bodyFont), Number(attrs.bodySizePt));
}

// Builds the frame, the editor and the toolbar at once (blank, read-only, toolbar hidden), then loads the head:
// the body, the page setup, and editing (with the toolbar) only when caps.edit is true. Without data-doc-id (the
// bare harness page) there is nothing to load and the blank sheet stays editable.
function mountEditor(root: HTMLElement): Editor {
  const frame = buildFrame(root);
  const docId = readDocId(root);
  const editor = createEditor(frame.sheet, { editable: docId === null });
  const toolbar = buildToolbar(frame.toolbar, editor);
  toolbar.setVisible(editor.isEditable);
  syncDocType(frame, editor);
  editor.on("transaction", ({ transaction }) => {
    if (transaction.docChanged) syncDocType(frame, editor);
  });
  if (docId === null) return editor;
  getServer()
    .readHead(docId)
    .then((head) => {
      loadBody(editor, fromAsciiJson(head.body));
      applyPageSetup(frame, head.setup.page);
      syncDocType(frame, editor);
      const caps = readCaps(root) ?? head.caps;
      editor.setEditable(caps.edit === true);
      toolbar.setVisible(caps.edit === true);
      const status = bindSaveStatus(frame.status);
      status("saved", head.rev);
      if (caps.edit === true) {
        const saver = createSaver(editor, docId, head.rev, { onState: status }, { title: () => head.title });
        bindSaveKey(saver);
        offerBufferedDraft(editor, saver, docId, head.body);
      }
      root.dataset.nebulaLoaded = "1";
    })
    .catch(() => {
      showStatusLine(frame, "This document could not be loaded. Reload the page to try again.");
      root.dataset.nebulaLoaded = "error";
    });
  return editor;
}

export function mount(root: HTMLElement): MountHandle {
  const existing = handles.get(root);
  if (existing) return existing;
  const kind = root.dataset.nebulaMount ?? "";
  const handle: MountHandle = { editor: null };
  if (kind === "library") {
    mountLibraryFilter(root);
    void showDraftNotice(root);
  }
  if (kind === "editor") handle.editor = mountEditor(root);
  handles.set(root, handle);
  root.dataset.nebulaReady = "1";
  return handle;
}

function mountAll(): void {
  const roots = document.querySelectorAll<HTMLElement>("[data-nebula-mount]");
  for (const root of Array.from(roots)) mount(root);
}

if (typeof document !== "undefined") {
  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", mountAll);
  } else {
    mountAll();
  }
}
