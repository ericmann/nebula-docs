// Hides library rows whose data-title does not match the "Filter by title" input, and says how many are shown.
// DOM calls and textContent only (rule 11).
import { matchesTitle } from "../lib/titleFilter";

export function mountLibraryFilter(root: HTMLElement): void {
  const input = document.querySelector<HTMLInputElement>('input[aria-label="Filter by title"]');
  if (!input) return;
  const status = document.createElement("span");
  status.className = "visually-hidden";
  status.setAttribute("role", "status");
  status.setAttribute("aria-live", "polite");
  status.id = "filter-status";
  root.appendChild(status);
  const apply = () => {
    const rows = Array.from(root.querySelectorAll<HTMLElement>("[data-title]"));
    let shown = 0;
    for (const row of rows) {
      const ok = matchesTitle(row.dataset.title ?? "", input.value);
      row.hidden = !ok;
      if (ok) shown++;
    }
    status.textContent = input.value.trim() === "" ? "" : `${shown} of ${rows.length} shown`;
  };
  input.addEventListener("input", apply);
  apply();
}
