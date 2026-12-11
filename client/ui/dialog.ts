// The one modal helper (docs/SPEC.md 6.6): role="dialog" with a label, focus moves in, Tab stays inside, Escape
// closes, and focus returns to where it was. createElement and textContent only (rule 11).
export type DialogButton = { label: string; primary?: boolean; onPress: () => void };

export type Dialog = {
  element: HTMLElement;
  body: HTMLElement;
  close: () => void;
  setMessage: (text: string) => void;
};

let open: Dialog | null = null;

function focusables(root: HTMLElement): HTMLElement[] {
  const all = root.querySelectorAll<HTMLElement>("button, input, select, textarea, [tabindex]:not([tabindex='-1'])");
  return Array.from(all).filter((el) => !el.hidden && !(el as HTMLButtonElement).disabled);
}

// Opens a dialog titled `title`. `fill` adds the fields to the body; `buttons` go in the footer, in order. The
// first field (or button) takes focus. Enter in a text field presses the primary button.
export function openDialog(title: string, fill: (body: HTMLElement) => void, buttons: DialogButton[]): Dialog {
  if (open) open.close();
  // Focus goes back where it was on close; a dialog opened from a menu item goes back to the menu's button,
  // since the item is hidden by then.
  let returnTo = document.activeElement instanceof HTMLElement ? document.activeElement : null;
  const menuRoot = returnTo?.closest("[role=menu]")?.parentElement ?? null;
  const menuButton = menuRoot?.querySelector<HTMLElement>(":scope > [aria-haspopup=menu]") ?? null;
  if (menuButton !== null) returnTo = menuButton;

  const backdrop = document.createElement("div");
  backdrop.className = "nebula-dialog-backdrop";
  const box = document.createElement("div");
  box.className = "nebula-dialog";
  box.setAttribute("role", "dialog");
  box.setAttribute("aria-modal", "true");
  const heading = document.createElement("h2");
  heading.className = "nebula-dialog-title";
  heading.textContent = title;
  heading.id = "nebula-dialog-title";
  box.setAttribute("aria-labelledby", heading.id);
  const body = document.createElement("div");
  body.className = "nebula-dialog-body";
  const message = document.createElement("p");
  message.className = "nebula-dialog-message";
  message.setAttribute("role", "alert");
  message.hidden = true;
  const footer = document.createElement("div");
  footer.className = "nebula-dialog-footer";

  box.appendChild(heading);
  box.appendChild(body);
  box.appendChild(message);
  box.appendChild(footer);
  backdrop.appendChild(box);

  let closed = false;
  const dialog: Dialog = {
    element: box,
    body,
    close: () => {
      if (closed) return;
      closed = true;
      backdrop.remove();
      if (open === dialog) open = null;
      if (returnTo && returnTo.isConnected) returnTo.focus();
    },
    setMessage: (text: string) => {
      message.textContent = text;
      message.hidden = text === "";
    },
  };

  let primary: DialogButton | null = null;
  for (const spec of buttons) {
    const b = document.createElement("button");
    b.type = "button";
    b.className = spec.primary ? "nebula-dialog-button nebula-dialog-primary" : "nebula-dialog-button";
    b.textContent = spec.label;
    b.addEventListener("click", () => spec.onPress());
    footer.appendChild(b);
    if (spec.primary) primary = spec;
  }

  fill(body);

  box.addEventListener("keydown", (e) => {
    if (e.key === "Escape") {
      e.preventDefault();
      e.stopPropagation();
      dialog.close();
      return;
    }
    if (e.key === "Enter" && primary && e.target instanceof HTMLInputElement && e.target.type !== "checkbox") {
      e.preventDefault();
      primary.onPress();
      return;
    }
    if (e.key === "Tab") {
      const list = focusables(box);
      if (list.length === 0) return;
      const first = list[0]!;
      const last = list[list.length - 1]!;
      if (e.shiftKey && document.activeElement === first) {
        e.preventDefault();
        last.focus();
      } else if (!e.shiftKey && document.activeElement === last) {
        e.preventDefault();
        first.focus();
      }
    }
  });
  backdrop.addEventListener("mousedown", (e) => {
    if (e.target === backdrop) dialog.close();
  });

  document.body.appendChild(backdrop);
  open = dialog;
  focusables(box)[0]?.focus();
  return dialog;
}

// A labelled field for a dialog body.
export function field(label: string, input: HTMLInputElement): HTMLElement {
  const wrap = document.createElement("label");
  wrap.className = input.type === "checkbox" ? "nebula-field nebula-field-check" : "nebula-field";
  const text = document.createElement("span");
  text.textContent = label;
  if (input.type === "checkbox") {
    wrap.appendChild(input);
    wrap.appendChild(text);
  } else {
    wrap.appendChild(text);
    wrap.appendChild(input);
  }
  return wrap;
}
