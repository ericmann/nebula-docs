// The narrow mode (docs/SPEC.md 2: "Below 900 px the app reads and comments; pages pan and zoom"). The one place the
// viewport is consulted, and only to choose a mode: a matchMedia query (rule 22: pages, margins and fonts never
// come from the window). In narrow mode the editor is read-only whatever the capabilities, the toolbar gives way to
// a bar with the title, the zoom control and Comment, the outline and the setup panel are closed, and a line says
// why. Pages keep their exact size and pan inside the desk. createElement and textContent only (rule 11).

// "screen": printing lays the page out at paper width, which must not switch the mode.
export const NARROW_QUERY = "screen and (max-width: 899px)";
export const NARROW_TEXT = "Editing needs a wider window. You can read and comment here.";

export type NarrowMode = { narrow: () => boolean; onChange: (fn: (narrow: boolean) => void) => void };

/** The narrow-mode query; without matchMedia (never in a browser) the mode is wide. */
export function narrowMode(): NarrowMode {
  const query = typeof matchMedia === "function" ? matchMedia(NARROW_QUERY) : null;
  return {
    narrow: () => query?.matches === true,
    onChange: (fn) => {
      query?.addEventListener("change", (e) => fn(e.matches));
    },
  };
}

export type NarrowParts = {
  frame: HTMLElement;
  toolbar: HTMLElement;
  desk: HTMLElement;
  // Controls the narrow bar keeps: the zoom control and Comment.
  keep: HTMLElement[];
  title: string;
};

/** Switches the frame into or out of narrow mode (the presentation only; the caller decides editing and the lock). */
export function applyNarrow(parts: NarrowParts, on: boolean): void {
  const { frame, toolbar } = parts;
  frame.classList.toggle("nebula-narrow", on);
  for (const el of parts.keep) {
    if (on) el.dataset.narrowKeep = "1";
    else delete el.dataset.narrowKeep;
  }
  let title = toolbar.querySelector<HTMLElement>(":scope > .nebula-narrow-title");
  if (title === null) {
    title = document.createElement("span");
    title.className = "nebula-narrow-title";
    toolbar.prepend(title);
  }
  title.textContent = parts.title;
  let line = frame.querySelector<HTMLElement>(".nebula-narrow-line");
  if (line === null) {
    line = document.createElement("p");
    line.className = "nebula-narrow-line";
    line.setAttribute("role", "status");
    toolbar.after(line);
  }
  line.textContent = on ? NARROW_TEXT : "";
  line.hidden = !on;
  // The bar is the toolbar in narrow mode, shown even while the text is read-only.
  if (on) toolbar.hidden = false;
}
