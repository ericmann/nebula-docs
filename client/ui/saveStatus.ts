// The save state in the title bar (docs/SPEC.md 6.4 "Saving"): exactly one of "Saved · version N", "Saving",
// "Not saved", written as text into the page's [data-nebula-save-state] element. A page without one (the
// harness) gets one in `fallbackHost`.
import { saveLabel, type SaveState } from "../lib/saveState";

export type SaveStatus = (state: SaveState, rev: number) => void;

export function bindSaveStatus(fallbackHost: HTMLElement): SaveStatus {
  let target = document.querySelector<HTMLElement>("[data-nebula-save-state]");
  if (target === null) {
    target = document.createElement("span");
    target.className = "nebula-save-state";
    target.setAttribute("data-nebula-save-state", "");
    target.setAttribute("aria-live", "polite");
    fallbackHost.appendChild(target);
  }
  const el = target;
  return (state: SaveState, rev: number) => {
    el.textContent = saveLabel(state, rev);
    el.dataset.state = state;
  };
}
