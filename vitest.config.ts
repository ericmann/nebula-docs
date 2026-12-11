import { configDefaults, defineConfig } from "vitest/config";

// tests/editor/ holds Playwright specs run by npm run test:editor, not Vitest.
export default defineConfig({
  test: {
    exclude: [...configDefaults.exclude, "tests/editor/**"],
  },
});
