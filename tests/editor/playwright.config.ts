import { defineConfig } from "@playwright/test";

// Run by tools/test-editor.mjs, which serves the harness and sets HARNESS_URL. Headless Chromium only.
export default defineConfig({
  testDir: ".",
  testMatch: /.*\.spec\.ts$/,
  timeout: 60_000,
  fullyParallel: false,
  workers: 1,
  reporter: [["list"]],
  outputDir: "../../test-results",
  use: {
    baseURL: process.env.HARNESS_URL,
    headless: true,
    viewport: { width: 1400, height: 1000 },
  },
  projects: [{ name: "chromium", use: { browserName: "chromium" } }],
});
