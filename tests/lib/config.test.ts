import { describe, expect, it } from "vitest";
import { config } from "../../sp/lib/config";

describe("config", () => {
  it("names the product", () => {
    expect(config.labels.product).toBe("Nebula Docs");
  });
});
