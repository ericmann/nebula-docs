// The Link dialog (docs/SPEC.md 6.4 "Links"): one URL field; the href passes through safeHref and an unsafe one
// is refused with a sentence. Remove link appears when the selection has a link.
import type { Editor } from "@tiptap/core";
import { safeHref } from "../lib/links";
import { field, openDialog } from "./dialog";

export const UNSAFE_LINK_MESSAGE = "Links must start with http://, https:// or mailto:.";

export function openLinkDialog(editor: Editor): void {
  const existing = editor.isActive("link") ? String(editor.getAttributes("link").href ?? "") : "";
  const input = document.createElement("input");
  input.type = "text";
  input.className = "nebula-input";
  input.value = existing;
  input.autocomplete = "off";
  input.spellcheck = false;

  const buttons = [
    {
      label: "Apply",
      primary: true,
      onPress: () => {
        const href = safeHref(input.value);
        if (href === null) {
          dialog.setMessage(UNSAFE_LINK_MESSAGE);
          input.setAttribute("aria-invalid", "true");
          input.focus();
          return;
        }
        dialog.close();
        const { empty } = editor.state.selection;
        if (empty && !editor.isActive("link")) {
          editor.chain().focus().insertContent({ type: "text", text: href, marks: [{ type: "link", attrs: { href } }] }).run();
        } else {
          editor.chain().focus().extendMarkRange("link").setLink({ href }).run();
        }
      },
    },
  ];
  if (existing !== "") {
    buttons.push({
      label: "Remove link",
      primary: false,
      onPress: () => {
        dialog.close();
        editor.chain().focus().extendMarkRange("link").unsetLink().run();
      },
    });
  }
  buttons.push({ label: "Cancel", primary: false, onPress: () => dialog.close() });

  const dialog = openDialog("Link", (body) => body.appendChild(field("Link address", input)), buttons);
}
