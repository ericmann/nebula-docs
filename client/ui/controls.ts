// Small DOM builders every UI file reuses (docs/SPEC.md 6.6: controls 28 px high in toolbars, every control has
// an accessible name). createElement and textContent only (rule 11); icons are inline SVG.
const SVG_NS = "http://www.w3.org/2000/svg";

// A 16 px stroked icon from path data, hidden from assistive technology (the control carries the name).
export function icon(paths: string[]): SVGSVGElement {
  const svg = document.createElementNS(SVG_NS, "svg");
  svg.setAttribute("aria-hidden", "true");
  svg.setAttribute("width", "16");
  svg.setAttribute("height", "16");
  svg.setAttribute("viewBox", "0 0 16 16");
  svg.setAttribute("fill", "none");
  svg.setAttribute("stroke", "currentColor");
  svg.setAttribute("stroke-width", "1.5");
  svg.setAttribute("stroke-linecap", "round");
  svg.setAttribute("stroke-linejoin", "round");
  for (const d of paths) {
    const path = document.createElementNS(SVG_NS, "path");
    path.setAttribute("d", d);
    svg.appendChild(path);
  }
  return svg;
}

export type ButtonSpec = {
  label: string;
  icon?: string[];
  text?: string;
  textClass?: string;
  toggle?: boolean;
  onPress: () => void;
};

// A toolbar button. A toggle carries aria-pressed. Pressing it with the pointer does not take focus from the
// editor, so the selection stays where it was.
export function button(spec: ButtonSpec): HTMLButtonElement {
  const b = document.createElement("button");
  b.type = "button";
  b.className = "nebula-control nebula-button";
  b.setAttribute("aria-label", spec.label);
  b.title = spec.label;
  if (spec.toggle) b.setAttribute("aria-pressed", "false");
  if (spec.icon) b.appendChild(icon(spec.icon));
  if (spec.text !== undefined) {
    const span = document.createElement("span");
    span.textContent = spec.text;
    if (spec.textClass) span.className = spec.textClass;
    b.appendChild(span);
  }
  b.addEventListener("mousedown", (e) => e.preventDefault());
  b.addEventListener("click", () => {
    if (b.getAttribute("aria-disabled") === "true") return;
    spec.onPress();
  });
  return b;
}

export function setPressed(b: HTMLElement, pressed: boolean): void {
  b.setAttribute("aria-pressed", pressed ? "true" : "false");
}

export function setDisabled(b: HTMLElement, disabled: boolean): void {
  if (disabled) b.setAttribute("aria-disabled", "true");
  else b.removeAttribute("aria-disabled");
}

export type SelectOption = { value: string; label: string };

export function select(label: string, options: SelectOption[], onChange: (value: string) => void): HTMLSelectElement {
  const s = document.createElement("select");
  s.className = "nebula-control nebula-select";
  s.setAttribute("aria-label", label);
  for (const o of options) {
    const opt = document.createElement("option");
    opt.value = o.value;
    opt.textContent = o.label;
    s.appendChild(opt);
  }
  s.addEventListener("change", () => onChange(s.value));
  return s;
}

export function separator(): HTMLElement {
  const d = document.createElement("div");
  d.className = "nebula-separator";
  d.setAttribute("role", "separator");
  d.setAttribute("aria-orientation", "vertical");
  return d;
}

export type MenuItemSpec = { label: string; checkable?: boolean; onPick: () => void };

export type Menu = {
  root: HTMLElement;
  trigger: HTMLButtonElement;
  list: HTMLElement;
  items: HTMLElement[];
  open: () => void;
  close: (refocus: boolean) => void;
};

// A menu button with a popup list (the menu button pattern): Enter, Space or ArrowDown opens it, ArrowUp and
// ArrowDown move, Enter or Space picks, Escape closes and returns focus to the trigger.
export function menu(label: string, text: string, specs: MenuItemSpec[]): Menu {
  const root = document.createElement("span");
  root.className = "nebula-menu";
  const trigger = document.createElement("button");
  trigger.type = "button";
  trigger.className = "nebula-control nebula-button nebula-menu-trigger";
  trigger.setAttribute("aria-label", label);
  trigger.title = label;
  trigger.setAttribute("aria-haspopup", "menu");
  trigger.setAttribute("aria-expanded", "false");
  const span = document.createElement("span");
  span.textContent = text;
  trigger.appendChild(span);
  trigger.addEventListener("mousedown", (e) => e.preventDefault());

  const list = document.createElement("div");
  list.className = "nebula-menu-list";
  list.setAttribute("role", "menu");
  list.setAttribute("aria-label", label);
  list.hidden = true;

  const items: HTMLElement[] = [];
  const m: Menu = {
    root,
    trigger,
    list,
    items,
    open: () => {
      list.hidden = false;
      trigger.setAttribute("aria-expanded", "true");
      items[0]?.focus();
    },
    close: (refocus: boolean) => {
      list.hidden = true;
      trigger.setAttribute("aria-expanded", "false");
      if (refocus) trigger.focus();
    },
  };

  for (const s of specs) {
    const item = document.createElement("div");
    item.className = "nebula-menu-item";
    item.setAttribute("role", s.checkable ? "menuitemcheckbox" : "menuitem");
    if (s.checkable) item.setAttribute("aria-checked", "false");
    item.tabIndex = -1;
    item.textContent = s.label;
    item.addEventListener("mousedown", (e) => e.preventDefault());
    item.addEventListener("click", () => {
      m.close(false);
      s.onPick();
    });
    item.addEventListener("keydown", (e) => {
      const at = items.indexOf(item);
      if (e.key === "ArrowDown") items[(at + 1) % items.length]?.focus();
      else if (e.key === "ArrowUp") items[(at - 1 + items.length) % items.length]?.focus();
      else if (e.key === "Home") items[0]?.focus();
      else if (e.key === "End") items[items.length - 1]?.focus();
      else if (e.key === "Escape" || e.key === "Tab") m.close(e.key === "Escape");
      else if (e.key === "Enter" || e.key === " ") {
        m.close(false);
        s.onPick();
      } else return;
      if (e.key !== "Tab") e.preventDefault();
      e.stopPropagation();
    });
    items.push(item);
    list.appendChild(item);
  }

  trigger.addEventListener("click", () => {
    if (list.hidden) m.open();
    else m.close(true);
  });
  trigger.addEventListener("keydown", (e) => {
    if (e.key === "ArrowDown") {
      e.preventDefault();
      m.open();
    }
  });
  root.addEventListener("focusout", (e) => {
    const next = e.relatedTarget;
    if (!(next instanceof Node) || !root.contains(next)) m.close(false);
  });

  root.appendChild(trigger);
  root.appendChild(list);
  return m;
}

export function setChecked(item: HTMLElement, checked: boolean): void {
  item.setAttribute("aria-checked", checked ? "true" : "false");
}
