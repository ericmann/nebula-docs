// Entry point of the nebula-editor bundle (docs/SPEC.md section 4). Mounts on every element carrying data-nebula-mount.
export function mount(root: HTMLElement): void {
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
