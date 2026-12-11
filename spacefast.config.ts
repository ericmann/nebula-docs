import { defineConfig } from "spacefast/config";

export default defineConfig({
  name: "nebula-docs",
  // A build from Git (a push to the Space's repository, or a remix) starts from a clean checkout, where
  // public/nebula/ does not exist: it is written by the client build. The app itself is the repository root.
  build: { buildCommand: "npm run build:client", outputDirectory: "." },
  // The daily cron (docs/SPEC.md 6.3) is added by the task that adds its route. A cron path must be literal.
  security: {
    secrets: {
      // docs/kukulu.json (archived with its flight under docs/flights/) holds fake tokens as fixtures for the no-secrets constraint's self-test.
      allowlist: { paths: ["docs/kukulu.json", "docs/flights/nebula-docs/kukulu.json"] },
    },
  },
});
