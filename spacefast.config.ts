import { defineConfig } from "spacefast/config";

export default defineConfig({
  name: "nebula-docs",
  // The daily cron (docs/SPEC.md 6.3) is added by the task that adds its route. A cron path must be literal.
  security: {
    secrets: {
      // docs/kukulu.json holds fake tokens as fixtures for the no-secrets constraint's self-test.
      allowlist: { paths: ["docs/kukulu.json"] },
    },
  },
});
