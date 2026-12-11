// Offered on opening a document whose buffered draft differs from the head (docs/SPEC.md 6.4 "Draft buffer"):
// "Restore unsaved text" or "Discard". Escape leaves the draft in the buffer and the head in the editor.
import type { Draft } from "../platform/draftBuffer";
import { openDialog } from "./dialog";
import { formatDraftTime } from "./draftNotice";

export type DraftChoice = { restore: () => void; discard: () => void };

export function offerDraft(draft: Draft, choice: DraftChoice): void {
  const dialog = openDialog(
    "Unsaved text on this device",
    (body) => {
      const p = document.createElement("p");
      p.className = "nebula-dialog-text";
      p.textContent = `This document has ${draft.wordCount === 1 ? "1 word" : String(draft.wordCount) + " words"} from ${formatDraftTime(draft.atMs)} that never reached the server.`;
      body.appendChild(p);
    },
    [
      {
        label: "Restore unsaved text",
        primary: true,
        onPress: () => {
          dialog.close();
          choice.restore();
        },
      },
      {
        label: "Discard",
        onPress: () => {
          dialog.close();
          choice.discard();
        },
      },
    ],
  );
}
