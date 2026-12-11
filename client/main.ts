// Entry point of the nebula-editor bundle (docs/SPEC.md section 4). Mounts on every element carrying
// data-nebula-mount, dispatching on its kind: "library" mounts the title filter; other kinds only mark the root ready.
import "./ui/editor.css";
import { mountLibraryFilter } from "./ui/libraryFilter";

export function mount(root: HTMLElement): void {
  if (root.dataset.nebulaReady === "1") return;
  const kind = root.dataset.nebulaMount ?? "";
  if (kind === "library") mountLibraryFilter(root);
  root.dataset.nebulaReady = "1";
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
