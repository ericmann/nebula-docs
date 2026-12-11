// Entry point of the nebula-editor bundle (docs/SPEC.md section 4). Mounts on every element carrying
// data-nebula-mount, dispatching on its kind: "library" mounts the title filter, "editor" the editor.
import "./ui/editor.css";
import type { Editor } from "@tiptap/core";
import { createEditor } from "./editor/editor";
import { mountLibraryFilter } from "./ui/libraryFilter";

export type MountHandle = { editor: Editor | null };

const handles = new WeakMap<HTMLElement, MountHandle>();

export function mount(root: HTMLElement): MountHandle {
  const existing = handles.get(root);
  if (existing) return existing;
  const kind = root.dataset.nebulaMount ?? "";
  const handle: MountHandle = { editor: null };
  if (kind === "library") mountLibraryFilter(root);
  if (kind === "editor") {
    const host = document.createElement("div");
    host.className = "nebula-sheet";
    root.appendChild(host);
    handle.editor = createEditor(host);
  }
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
