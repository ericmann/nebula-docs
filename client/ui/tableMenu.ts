// Tables (docs/SPEC.md 6.4): the Insert Table dialog, and the Table menu shown while the selection is in a table.
import type { Editor } from "@tiptap/core";
import { menu, type Menu } from "./controls";
import { field, openDialog } from "./dialog";

// Rows and columns a new table may have.
const MIN_CELLS = 1;
const MAX_CELLS = 20;

function numberInput(value: number): HTMLInputElement {
  const input = document.createElement("input");
  input.type = "number";
  input.className = "nebula-input nebula-input-number";
  input.min = String(MIN_CELLS);
  input.max = String(MAX_CELLS);
  input.step = "1";
  input.value = String(value);
  return input;
}

function clampCount(raw: string): number | null {
  const n = Number(raw);
  if (!Number.isInteger(n) || n < MIN_CELLS || n > MAX_CELLS) return null;
  return n;
}

export function openTableDialog(editor: Editor): void {
  const rows = numberInput(3);
  const cols = numberInput(3);
  const header = document.createElement("input");
  header.type = "checkbox";
  header.checked = true;
  const dialog = openDialog(
    "Insert table",
    (body) => {
      body.appendChild(field("Rows", rows));
      body.appendChild(field("Columns", cols));
      body.appendChild(field("Header row", header));
    },
    [
      {
        label: "Insert",
        primary: true,
        onPress: () => {
          const r = clampCount(rows.value);
          const c = clampCount(cols.value);
          if (r === null || c === null) {
            dialog.setMessage(`Rows and columns must be whole numbers from ${MIN_CELLS} to ${MAX_CELLS}.`);
            return;
          }
          dialog.close();
          editor.chain().focus().insertTable({ rows: r, cols: c, withHeaderRow: header.checked }).run();
        },
      },
      { label: "Cancel", onPress: () => dialog.close() },
    ],
  );
}

type TableAction = { label: string; run: (e: Editor) => boolean };

const ACTIONS: TableAction[] = [
  { label: "Add row above", run: (e) => e.chain().focus().addRowBefore().run() },
  { label: "Add row below", run: (e) => e.chain().focus().addRowAfter().run() },
  { label: "Add column left", run: (e) => e.chain().focus().addColumnBefore().run() },
  { label: "Add column right", run: (e) => e.chain().focus().addColumnAfter().run() },
  { label: "Delete row", run: (e) => e.chain().focus().deleteRow().run() },
  { label: "Delete column", run: (e) => e.chain().focus().deleteColumn().run() },
  { label: "Delete table", run: (e) => e.chain().focus().deleteTable().run() },
  { label: "Merge cells", run: (e) => e.chain().focus().mergeCells().run() },
  { label: "Split cell", run: (e) => e.chain().focus().splitCell().run() },
  { label: "Toggle header row", run: (e) => e.chain().focus().toggleHeaderRow().run() },
];

export type TableMenu = { menu: Menu; refresh: () => void };

// The Table menu; refresh() shows it only while the selection is inside a table.
export function buildTableMenu(editor: Editor): TableMenu {
  const m = menu(
    "Table",
    "Table",
    ACTIONS.map((a) => ({ label: a.label, onPick: () => a.run(editor) })),
  );
  const refresh = () => {
    const inTable = editor.isActive("table");
    m.root.hidden = !inTable;
    if (!inTable) m.close(false);
  };
  refresh();
  return { menu: m, refresh };
}
