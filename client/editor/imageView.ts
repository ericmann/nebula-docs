// The image node view (docs/SPEC.md 6.4 `image` with imageId, alt, widthPx; 6.2 "Images"). It renders an img
// whose src is getServer().imageUrl(imageId), never a data URL. While the node is selected it shows a width
// handle (drag it, or use the arrow keys on it) and an "Alt text" field. createElement only (rule 11).
import type { Editor } from "@tiptap/core";
import type { Node as PMNode } from "@tiptap/pm/model";
import type { EditorView, NodeView, NodeViewConstructor } from "@tiptap/pm/view";
import { getServer } from "../platform/server";

// Arrow keys move the handle by this many pixels; an image is never narrower than MIN_WIDTH_PX.
const KEY_STEP_PX = 10;
const MIN_WIDTH_PX = 32;

// The widest an image may be: the text width of the sheet (the editor's content box).
export function textWidthOf(view: EditorView): number {
  const el = view.dom as HTMLElement;
  const cs = getComputedStyle(el);
  return Math.floor(el.clientWidth - parseFloat(cs.paddingLeft || "0") - parseFloat(cs.paddingRight || "0"));
}

function clampWidth(view: EditorView, width: number): number {
  return Math.max(MIN_WIDTH_PX, Math.min(Math.round(width), textWidthOf(view)));
}

class ImageView implements NodeView {
  dom: HTMLElement;
  private img: HTMLImageElement;
  private controls: HTMLElement;
  private handle: HTMLElement;
  private alt: HTMLInputElement;
  private node: PMNode;

  constructor(
    node: PMNode,
    private view: EditorView,
    private getPos: () => number | undefined,
  ) {
    this.node = node;
    this.dom = document.createElement("figure");
    this.dom.className = "nebula-image";
    this.dom.contentEditable = "false";
    Object.assign(this.dom.style, { position: "relative", margin: "0 0 0.5em", display: "inline-block", maxWidth: "100%" });

    this.img = document.createElement("img");
    this.img.className = "doc-image";
    this.img.draggable = false;
    Object.assign(this.img.style, { display: "block", maxWidth: "100%", height: "auto" });

    this.handle = document.createElement("span");
    this.handle.className = "nebula-image-handle";
    this.handle.tabIndex = 0;
    this.handle.setAttribute("role", "slider");
    this.handle.setAttribute("aria-label", "Image width");
    this.handle.setAttribute("aria-valuemin", String(MIN_WIDTH_PX));
    Object.assign(this.handle.style, {
      position: "absolute",
      right: "-6px",
      bottom: "-6px",
      width: "12px",
      height: "12px",
      boxSizing: "border-box",
      background: "#FFFFFF",
      border: "2px solid #3D4EE8",
      borderRadius: "2px",
      cursor: "ew-resize",
    });

    this.alt = document.createElement("input");
    this.alt.type = "text";
    this.alt.className = "nebula-image-alt";
    this.alt.setAttribute("aria-label", "Alt text");
    this.alt.placeholder = "Alt text";
    Object.assign(this.alt.style, {
      height: "28px",
      boxSizing: "border-box",
      width: "100%",
      marginTop: "6px",
      padding: "0 8px",
      border: "1px solid #E4E6EA",
      borderRadius: "6px",
      font: "13px Geist, sans-serif",
    });

    this.controls = document.createElement("div");
    this.controls.className = "nebula-image-controls";
    this.controls.hidden = true;
    this.controls.appendChild(this.alt);

    this.dom.appendChild(this.img);
    this.dom.appendChild(this.handle);
    this.dom.appendChild(this.controls);
    this.handle.hidden = true;

    this.alt.addEventListener("input", () => this.setAttrs({ alt: this.alt.value }));
    this.alt.addEventListener("keydown", (e) => {
      if (e.key === "Enter" || e.key === "Escape") {
        e.preventDefault();
        this.view.focus();
      }
    });
    this.handle.addEventListener("keydown", (e) => {
      const now = this.width();
      let next: number | null = null;
      if (e.key === "ArrowLeft" || e.key === "ArrowDown") next = now - KEY_STEP_PX;
      else if (e.key === "ArrowRight" || e.key === "ArrowUp") next = now + KEY_STEP_PX;
      else if (e.key === "Home") next = MIN_WIDTH_PX;
      else if (e.key === "End") next = textWidthOf(this.view);
      if (next === null) return;
      e.preventDefault();
      this.setAttrs({ widthPx: clampWidth(this.view, next) });
    });
    this.handle.addEventListener("pointerdown", (e) => this.drag(e));

    this.render(node);
  }

  private width(): number {
    const w = Number(this.node.attrs.widthPx);
    return w > 0 ? w : this.img.getBoundingClientRect().width;
  }

  private render(node: PMNode): void {
    this.node = node;
    const id = node.attrs.imageId;
    const src = id === null || id === undefined ? "" : getServer().imageUrl(Number(id));
    if (this.img.getAttribute("src") !== src) this.img.setAttribute("src", src);
    this.img.alt = String(node.attrs.alt ?? "");
    this.img.dataset.imageId = id === null || id === undefined ? "" : String(id);
    const w = Number(node.attrs.widthPx);
    if (w > 0) this.img.style.width = `${w}px`;
    else this.img.style.removeProperty("width");
    this.handle.setAttribute("aria-valuenow", String(Math.round(this.width())));
    this.handle.setAttribute("aria-valuemax", String(textWidthOf(this.view)));
    if (document.activeElement !== this.alt) this.alt.value = String(node.attrs.alt ?? "");
  }

  private setAttrs(attrs: Record<string, unknown>): void {
    const pos = this.getPos();
    if (pos === undefined || !this.view.editable) return;
    const tr = this.view.state.tr.setNodeMarkup(pos, undefined, { ...this.node.attrs, ...attrs });
    this.view.dispatch(tr);
  }

  // Dragging previews the width on the img and commits it once, on release.
  private drag(start: PointerEvent): void {
    if (!this.view.editable) return;
    start.preventDefault();
    const startX = start.clientX;
    const startW = this.width();
    let w = startW;
    const move = (e: PointerEvent) => {
      w = clampWidth(this.view, startW + (e.clientX - startX));
      this.img.style.width = `${w}px`;
    };
    const up = () => {
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", up);
      if (w !== startW) this.setAttrs({ widthPx: w });
    };
    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", up);
  }

  update(node: PMNode): boolean {
    if (node.type !== this.node.type) return false;
    this.render(node);
    return true;
  }

  selectNode(): void {
    this.dom.classList.add("ProseMirror-selectednode");
    this.img.style.outline = "2px solid #3D4EE8";
    const editable = this.view.editable;
    this.handle.hidden = !editable;
    this.controls.hidden = !editable;
  }

  deselectNode(): void {
    this.dom.classList.remove("ProseMirror-selectednode");
    this.img.style.removeProperty("outline");
    this.handle.hidden = true;
    this.controls.hidden = true;
  }

  // Typing in the alt field and dragging the handle belong to the controls, not to the editor.
  stopEvent(event: Event): boolean {
    const t = event.target;
    return t instanceof Node && (this.controls.contains(t) || this.handle.contains(t));
  }

  ignoreMutation(): boolean {
    return true;
  }
}

// Adds the image node view to the editor's view, keeping the node views the extensions already registered.
export function installImageView(editor: Editor): void {
  const view = editor.view;
  const existing = (view.props.nodeViews ?? {}) as Record<string, NodeViewConstructor>;
  const image: NodeViewConstructor = (node, v, getPos) => new ImageView(node, v, getPos);
  view.setProps({ nodeViews: { ...existing, image } });
}
