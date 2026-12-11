import { describe, expect, it } from "vitest";
import { displayKeys, SHORTCUTS } from "../../client/lib/shortcuts";

describe("SHORTCUTS", () => {
  it("no two shortcuts share a key combination", () => {
    const all = SHORTCUTS.flatMap((s) => s.keys);
    expect(new Set(all).size).toBe(all.length);
    const ids = SHORTCUTS.map((s) => s.id);
    expect(new Set(ids).size).toBe(ids.length);
  });
  it("every shortcut has a label and a group", () => {
    for (const s of SHORTCUTS) {
      expect(s.label.trim()).not.toBe("");
      expect(s.group.trim()).not.toBe("");
      expect(s.keys.length).toBeGreaterThan(0);
      for (const k of s.keys) expect(k).toMatch(/^((Mod|Shift|Alt)\+)*[^+]+$/);
    }
  });
  it("the map lists the thirty-odd commands in a stable order", () => {
    expect(SHORTCUTS.length).toBe(34);
    expect(SHORTCUTS.map((s) => s.label)).toEqual([
      "Bold", "Italic", "Underline", "Strikethrough", "Superscript", "Subscript", "Inline code", "Link",
      "Body text", "Heading 1", "Heading 2", "Heading 3", "Heading 4", "Quote", "Code block",
      "Numbered list", "Bulleted list", "Checklist", "Indent", "Outdent",
      "Align left", "Align center", "Align right", "Justify",
      "Undo", "Redo", "Find", "Find and replace",
      "Comment", "Footnote", "Page break",
      "Print", "Save now", "Keyboard shortcuts",
    ]);
    expect(SHORTCUTS.find((s) => s.id === "redo")?.keys).toEqual(["Mod+Shift+Z", "Mod+Y"]);
    // Groups are contiguous, so the dialog can list them in this order.
    const groups = SHORTCUTS.map((s) => s.group).filter((g, i, a) => i === 0 || a[i - 1] !== g);
    expect(new Set(groups).size).toBe(groups.length);
  });
});

describe("displayKeys", () => {
  it("displayKeys writes Ctrl on other systems and the Command sign on a Mac", () => {
    expect(displayKeys("Mod+Shift+X", false)).toBe("Ctrl+Shift+X");
    expect(displayKeys("Mod+Shift+X", true)).toBe("⌘+Shift+X");
    expect(displayKeys("Mod+Alt+1", true)).toBe("⌘+Option+1");
    expect(displayKeys("Mod+Alt+1", false)).toBe("Ctrl+Alt+1");
    expect(displayKeys("Shift+Tab", true)).toBe("Shift+Tab");
    expect(displayKeys("Mod+/", false)).toBe("Ctrl+/");
  });
});
