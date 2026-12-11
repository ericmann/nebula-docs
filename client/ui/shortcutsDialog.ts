// The "Keyboard shortcuts" dialog (docs/SPEC.md 6.6). Built from the same map the editor binds
// (client/lib/shortcuts.ts), group by group, with each combination written for this platform (displayKeys). Opened
// with Mod+/ from anywhere on the page and from the toolbar's "More formatting" menu; Escape closes it and focus
// returns where it was (client/ui/dialog.ts). createElement and textContent only (rule 11).
import { displayKeys, SHORTCUTS } from "../lib/shortcuts";
import { openDialog } from "./dialog";

export const SHORTCUTS_TITLE = "Keyboard shortcuts";

/** True on a Mac (or an iPad or iPhone): Mod is Command there. */
export function isMac(): boolean {
  const nav = navigator as Navigator & { userAgentData?: { platform?: string } };
  const platform = nav.userAgentData?.platform ?? navigator.platform ?? "";
  return /mac|iphone|ipad/i.test(platform);
}

export function openShortcutsDialog(): void {
  const mac = isMac();
  const dialog = openDialog(
    SHORTCUTS_TITLE,
    (body) => {
      body.classList.add("nebula-shortcuts");
      let group = "";
      let table: HTMLTableSectionElement | null = null;
      for (const s of SHORTCUTS) {
        if (s.group !== group || table === null) {
          group = s.group;
          const h = document.createElement("h3");
          h.className = "nebula-shortcuts-group";
          h.textContent = group;
          body.appendChild(h);
          const t = document.createElement("table");
          t.className = "nebula-shortcuts-table";
          t.setAttribute("aria-label", group);
          table = document.createElement("tbody");
          t.appendChild(table);
          body.appendChild(t);
        }
        const row = document.createElement("tr");
        row.dataset.shortcut = s.id;
        const label = document.createElement("th");
        label.scope = "row";
        label.textContent = s.label;
        const keys = document.createElement("td");
        s.keys.forEach((k, i) => {
          if (i > 0) keys.appendChild(document.createTextNode(" or "));
          const kbd = document.createElement("kbd");
          kbd.textContent = displayKeys(k, mac);
          keys.appendChild(kbd);
        });
        row.appendChild(label);
        row.appendChild(keys);
        table.appendChild(row);
      }
    },
    [{ label: "Close", primary: true, onPress: () => dialog.close() }],
  );
}

let bound = false;

/** Mod+/ opens the dialog, wherever focus is on the page. Binds once. */
export function bindShortcutsDialog(): void {
  if (bound) return;
  bound = true;
  document.addEventListener("keydown", (e) => {
    if ((e.ctrlKey || e.metaKey) && !e.altKey && !e.shiftKey && e.key === "/") {
      e.preventDefault();
      openShortcutsDialog();
    }
  });
}
