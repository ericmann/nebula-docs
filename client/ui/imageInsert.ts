// Inserting images (docs/SPEC.md 6.4, 6.2 "Images"): Insert, then Image opens a file chooser limited to
// config.image.types; pasting or dropping an image file takes the same path. A file of another type or over
// config.image.maxBytes is refused with a sentence before any upload. Otherwise the bytes go to
// getServer().putImage and an image node is inserted with the returned imageId, the natural width capped at the
// text width, and an empty alt. No image is ever embedded as a data URL.
import type { Editor } from "@tiptap/core";
import { Plugin, PluginKey } from "@tiptap/pm/state";
import { config } from "../../sp/lib/config";
import { installImageView, textWidthOf } from "../editor/imageView";
import { getServer } from "../platform/server";
import { openDialog } from "./dialog";

const TYPE_NAMES: Record<string, string> = { "image/png": "PNG", "image/jpeg": "JPEG", "image/webp": "WebP", "image/gif": "GIF" };

function typeList(): string {
  const names = config.image.types.map((t) => TYPE_NAMES[t] ?? t);
  if (names.length < 2) return names.join("");
  return names.slice(0, -1).join(", ") + " or " + names[names.length - 1];
}

function megabytes(bytes: number): string {
  const mb = Math.round((bytes / 1_000_000) * 10) / 10;
  return `${mb} MB`;
}

// The sentence that refuses a file, or null when it may be uploaded.
export function refusal(file: { type: string; size: number }): string | null {
  if (!config.image.types.includes(file.type)) return `That file cannot be added as an image. Use a ${typeList()} file.`;
  if (file.size > config.image.maxBytes) return `That image is too large. Images can be up to ${megabytes(config.image.maxBytes)}.`;
  return null;
}

function tell(message: string): void {
  const dialog = openDialog(
    "Image not added",
    (body) => {
      const p = document.createElement("p");
      p.className = "nebula-dialog-text";
      p.setAttribute("role", "alert");
      p.textContent = message;
      body.appendChild(p);
    },
    [{ label: "OK", primary: true, onPress: () => dialog.close() }],
  );
}

function naturalWidth(file: Blob): Promise<number | null> {
  if (typeof createImageBitmap !== "function") return Promise.resolve(null);
  return createImageBitmap(file).then(
    (bitmap) => {
      const w = bitmap.width;
      bitmap.close();
      return w;
    },
    () => null,
  );
}

// Uploads one file and inserts it at `pos` (the selection when omitted). Resolves true when an image was added.
export function insertImageFile(editor: Editor, docId: number, file: File, pos?: number): Promise<boolean> {
  const why = refusal(file);
  if (why !== null) {
    tell(why);
    return Promise.resolve(false);
  }
  return Promise.all([file.arrayBuffer(), naturalWidth(file)])
    .then(([buffer, natural]) =>
      getServer()
        .putImage(docId, file.type, new Uint8Array(buffer))
        .then(({ imageId }) => {
          const max = textWidthOf(editor.view);
          const widthPx = natural === null ? max : Math.min(natural, max);
          const node = { type: "image", attrs: { imageId, alt: "", widthPx } };
          const chain = editor.chain().focus();
          if (pos === undefined) chain.insertContent(node);
          else chain.insertContentAt(pos, node);
          return chain.run();
        }),
    )
    .catch(() => {
      tell("The image could not be uploaded. Check the connection and try again.");
      return false;
    });
}

// The open document's id, from the mount root's data-doc-id; null on a page without one.
export function docIdOf(editor: Editor): number | null {
  const root = (editor.view.dom as HTMLElement).closest<HTMLElement>("[data-doc-id]");
  const id = Number(root?.dataset.docId ?? "");
  return Number.isInteger(id) && id > 0 ? id : null;
}

// Opens the file chooser for Insert, then Image.
export function chooseImage(editor: Editor): void {
  const docId = docIdOf(editor);
  if (docId === null) {
    tell("Images can be added once the document is open from the server.");
    return;
  }
  const input = document.createElement("input");
  input.type = "file";
  input.accept = config.image.types.join(",");
  input.hidden = true;
  input.addEventListener("change", () => {
    const file = input.files?.[0];
    input.remove();
    if (file) void insertImageFile(editor, docId, file);
  });
  document.body.appendChild(input);
  input.click();
}

function imageFiles(list: FileList | null | undefined): File[] {
  return list ? Array.from(list) : [];
}

// The image node view, and paste and drop of image files (left to the editor on a page without a document id).
export function enableImages(editor: Editor): void {
  const docId = () => docIdOf(editor);
  installImageView(editor);
  editor.registerPlugin(
    new Plugin({
      key: new PluginKey("nebulaImageFiles"),
      props: {
        handlePaste: (_view, event) => {
          const files = imageFiles(event.clipboardData?.files);
          const id = docId();
          if (files.length === 0 || id === null || !editor.isEditable) return false;
          event.preventDefault();
          for (const f of files) void insertImageFile(editor, id, f);
          return true;
        },
        handleDrop: (view, event) => {
          const files = imageFiles(event.dataTransfer?.files);
          const id = docId();
          if (files.length === 0 || id === null || !editor.isEditable) return false;
          event.preventDefault();
          const at = view.posAtCoords({ left: event.clientX, top: event.clientY });
          for (const f of files) void insertImageFile(editor, id, f, at?.pos);
          return true;
        },
      },
    }),
  );
}
