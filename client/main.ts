// Entry point of the nebula-editor bundle (docs/SPEC.md section 4). Mounts on every element carrying
// data-nebula-mount, dispatching on its kind: "library" mounts the title filter, "editor" the editor.
import "./ui/editor.css";
import "./ui/fonts.css";
import type { Editor } from "@tiptap/core";
import type { Caps, Head } from "../sp/lib/types";
import { onConverterLoading } from "./convert/converter";
import { exportDocx } from "./convert/exportDocx";
import { importDocx } from "./convert/importDocx";
import { createEditor, loadBody } from "./editor/editor";
import { createLock } from "./editor/lock";
import { createSaver, saveAsCopy, type Saver } from "./editor/saver";
import { documentToHtml, htmlFileName } from "./editor/toHtml";
import { fromAsciiJson } from "./lib/ascii";
import { clearDraft, getDraft } from "./platform/draftBuffer";
import { fontsReady } from "./platform/fonts";
import { getServer, type ServerError } from "./platform/server";
import { buildCommentComposer } from "./ui/commentComposer";
import { buildCommentsMargin } from "./ui/commentsMargin";
import { createConverterProgress } from "./ui/converterProgress";
import { mountImportControl } from "./ui/importControl";
import { applyNarrow, narrowMode } from "./ui/narrow";
import { showConflictNotice, type NoticeHandle } from "./ui/conflictNotice";
import { applyDocType, applyPageSetup, buildFrame, showStatusLine, type Frame } from "./ui/frame";
import { mountLibraryFilter } from "./ui/libraryFilter";
import { showDraftNotice } from "./ui/draftNotice";
import { offerDraft } from "./ui/draftPrompt";
import { buildFindPanel } from "./ui/findPanel";
import { ERROR_TITLE, NOT_FOUND_TITLE, showErrorNotice } from "./ui/errorNotice";
import { downloadFile, showFailureNotice } from "./ui/failureNotice";
import { createLockLine } from "./ui/lockLine";
import { buildOutlineRail } from "./ui/outlineRail";
import { bindSaveStatus, type SaveStatus } from "./ui/saveStatus";
import { mountPreview } from "./ui/preview";
import { buildSetupPanel } from "./ui/setupPanel";
import { buildStatusBar } from "./ui/statusBar";
import { mountThumbnails } from "./ui/thumbs";
import { buildToolbar, type Toolbar } from "./ui/toolbar";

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

function setEditing(editor: Editor, toolbar: Toolbar, on: boolean): void {
  editor.setEditable(on);
  toolbar.setVisible(on);
}

// Acquires the lock (editable only while it is ours; a holder's name and Take over otherwise), then creates the
// saver, which re-acquires once on no_lock, and offers a buffered draft.
function startEditing(
  editor: Editor,
  toolbar: Toolbar,
  frame: Frame,
  docId: number,
  head: Head,
  caps: Caps,
  status: SaveStatus,
): Promise<void> {
  let saver: Saver | null = null;
  let stale: NoticeHandle | null = null;
  let failure: NoticeHandle | null = null;
  const line = createLockLine(frame.desk, frame.sheet, () => {
    void lock.takeOver();
  });
  const lock = createLock(docId, {
    onMine: () => {
      line.hide();
      if (stale !== null) return;
      setEditing(editor, toolbar, true);
      saver?.resume();
    },
    onHeld: (holderName) => {
      setEditing(editor, toolbar, false);
      line.show(holderName, caps.breakLock === true);
    },
  });
  // stale: read-only with the newer-version notice; Reload replaces the text with the head, Save as a copy moves
  // the local text into a new document. The draft stays in the buffer until one of them succeeds or is chosen.
  const onStale = (error: ServerError) => {
    setEditing(editor, toolbar, false);
    stale?.remove();
    stale = showConflictNotice(frame.desk, frame.sheet, error.detail?.editorName ?? "", {
      reload: () => {
        void getServer()
          .readHead(docId)
          .then((fresh) => {
            loadBody(editor, fromAsciiJson(fresh.body));
            saver?.reset(fresh.rev);
            stale?.remove();
            stale = null;
            setEditing(editor, toolbar, lock.mine());
          });
      },
      saveCopy: () => {
        void saveAsCopy(editor, head.title).then((id) => {
          window.location.assign(`/d/${id}/`);
        });
      },
    });
  };
  // After the last retry: a persistent "Not saved" notice with Download a copy, until a save gets through.
  const onGiveUp = () => {
    if (failure !== null) return;
    failure = showFailureNotice(frame.desk, frame.sheet, () => {
      downloadFile(htmlFileName(head.title), documentToHtml(editor, head.title), "text/html");
    });
  };
  saver = createSaver(
    editor,
    docId,
    head.rev,
    {
      onState: (state, rev) => {
        status(state, rev);
        if (state === "saved" && failure !== null) {
          failure.remove();
          failure = null;
        }
      },
      onStale,
      onGiveUp,
      onNoLock: () => {
        void lock.reacquire();
      },
    },
    { title: () => head.title, reacquire: () => lock.reacquire() },
  );
  const ready = saver;
  bindSaveKey(ready);
  return lock.start().then(() => {
    offerBufferedDraft(editor, ready, docId, head.body);
  });
}

function syncDocType(frame: Frame, editor: Editor): void {
  const attrs = editor.state.doc.attrs;
  applyDocType(frame, String(attrs.bodyFont), Number(attrs.bodySizePt));
}

// Builds the frame, the editor and the toolbar at once (blank, read-only, toolbar hidden), then loads the head:
// the body, the page setup, and, when caps.edit is true, the lock, the saver and the draft offer; editing (with
// the toolbar) is on only while the lock is ours. Without data-doc-id (the bare harness page) there is nothing to
// load and the blank sheet stays editable.
function mountEditor(root: HTMLElement): Editor {
  const frame = buildFrame(root);
  // No page paints before the document fonts are loaded (docs/SPEC.md 6.5 "Fonts").
  frame.sheet.classList.add("nebula-fonts-pending");
  const fonts = fontsReady().then(() => {
    frame.sheet.classList.remove("nebula-fonts-pending");
    root.dataset.nebulaFonts = "1";
  });
  // The document counts as loaded (data-nebula-loaded) only once its fonts are in too.
  const loaded = (value: string) => {
    void fonts.then(() => {
      root.dataset.nebulaLoaded = value;
    });
  };
  const docId = readDocId(root);
  const editor = createEditor(frame.sheet, { editable: docId === null });
  const toolbar = buildToolbar(frame.toolbar, editor);
  toolbar.setVisible(editor.isEditable);
  buildOutlineRail(frame.outline, editor);
  buildStatusBar(frame.status, editor);
  buildFindPanel(frame.desk, editor);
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
      // The page setup panel applies the head's setup (pages and furniture) and opens on data-open-panel="setup".
      const panel = buildSetupPanel({
        frame,
        docId,
        setup: head.setup,
        canEdit: caps.edit === true,
        // "Download Word file" only with caps.exportDoc; nothing is sent to the server.
        exportWord: caps.exportDoc === true ? (setup) => exportDocx(editor, setup, head.title) : undefined,
        pageCount: Number(root.dataset.pageCount ?? "1") || 1,
      });
      watchPageCount(root, panel.setPageCount);
      showConverterProgress(panel.exportBox);
      if (root.dataset.openPanel === "setup") panel.open();
      // Comments: the head's threads are drawn at once; with caps.comment a selection can start a thread, also in
      // a read-only editor.
      const margin = buildCommentsMargin(editor, frame.sheet);
      buildCommentComposer({
        editor,
        onThreads: margin.setThreads,
        sheet: frame.sheet,
        docId,
        canCommentCap: caps.comment === true,
        threads: head.threads,
        toolbarButton: toolbar.comment,
      });
      const status = bindSaveStatus(frame.status);
      status("saved", head.rev);
      // Below 900 px the editor reads and comments only (client/ui/narrow.ts): no editing, no lock.
      const mode = narrowMode();
      const parts = { frame: frame.frame, toolbar: toolbar.element, desk: frame.desk, keep: [toolbar.zoomSlot, toolbar.comment.element], title: head.title };
      let started = false;
      let wasEditable = false;
      const begin = () => {
        started = true;
        return startEditing(editor, toolbar, frame, docId, head, caps, status);
      };
      mode.onChange((narrow) => {
        if (narrow) {
          wasEditable = editor.isEditable;
          setEditing(editor, toolbar, false);
          if (root.dataset.openPanel === "setup" || panel.isOpen()) panel.close();
          applyNarrow(parts, true);
          return;
        }
        applyNarrow(parts, false);
        if (caps.edit !== true) {
          toolbar.setVisible(false);
          return;
        }
        if (!started) void begin();
        else setEditing(editor, toolbar, wasEditable);
      });
      if (caps.edit !== true || mode.narrow()) {
        setEditing(editor, toolbar, false);
        if (mode.narrow()) {
          panel.close();
          applyNarrow(parts, true);
        }
        loaded("1");
        return;
      }
      return begin().then(() => {
        loaded("1");
      });
    })
    .catch((err: unknown) => {
      // Missing and forbidden read the same (docs/SPEC.md 6.3); anything else is the error message.
      const notFound = typeof err === "object" && err !== null && (err as ServerError).code === "not_found";
      showErrorNotice(root, notFound ? "not_found" : "error");
      showStatusLine(frame, notFound ? NOT_FOUND_TITLE : ERROR_TITLE);
      loaded("error");
    });
  return editor;
}

// The converter's one-time loading line, drawn in host while the worker and its binary load.
function showConverterProgress(host: HTMLElement): void {
  const progress = createConverterProgress(host);
  onConverterLoading(progress.set);
}

// Calls fn with the page count each time pagination writes it on the mount root.
function watchPageCount(root: HTMLElement, fn: (n: number) => void): void {
  new MutationObserver(() => fn(Number(root.dataset.pageCount ?? "1") || 1)).observe(root, { attributes: true, attributeFilter: ["data-page-count"] });
}

export function mount(root: HTMLElement): MountHandle {
  const existing = handles.get(root);
  if (existing) return existing;
  const kind = root.dataset.nebulaMount ?? "";
  const handle: MountHandle = { editor: null };
  if (kind === "library") {
    mountLibraryFilter(root);
    // "Import .docx" sits in the page's header controls, outside the mount root.
    if (mountImportControl(document, (file, folderId) => importDocx(file, folderId)) !== null) showConverterProgress(root);
    void showDraftNotice(root);
    void mountThumbnails(root);
  }
  if (kind === "editor") handle.editor = mountEditor(root);
  if (kind === "preview") handle.editor = mountPreview(root)?.editor ?? null;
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
