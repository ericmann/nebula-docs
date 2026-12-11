import { describe, expect, it } from "vitest";
import { safeHref } from "../../client/lib/links";

describe("safeHref", () => {
  it("http, https and mailto pass", () => {
    expect(safeHref("http://example.com/a")).toBe("http://example.com/a");
    expect(safeHref("https://example.com/")).toBe("https://example.com/");
    expect(safeHref("mailto:maya@example.com")).toBe("mailto:maya@example.com");
    expect(safeHref("HTTPS://EXAMPLE.COM/")).toBe("HTTPS://EXAMPLE.COM/");
  });
  it("javascript and data are dropped", () => {
    expect(safeHref("javascript:alert(1)")).toBeNull();
    expect(safeHref(" JavaScript:alert(1)")).toBeNull();
    expect(safeHref("data:text/html,hi")).toBeNull();
  });
  it("the href is trimmed", () => {
    expect(safeHref("  https://example.com/x  ")).toBe("https://example.com/x");
  });
  it("a relative href is dropped", () => {
    expect(safeHref("/d/1/")).toBeNull();
    expect(safeHref("page.html")).toBeNull();
    expect(safeHref("")).toBeNull();
  });
  it("a href with a control character is dropped", () => {
    expect(safeHref("https://exa\nmple.com/")).toBeNull();
    expect(safeHref("https://example.com/\u0000x")).toBeNull();
    expect(safeHref("mailto:a\tb@example.com")).toBeNull();
  });
});
