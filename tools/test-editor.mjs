// npm run test:editor: build the client, serve the harness on an ephemeral port (two worktrees may run this at once),
// run the Playwright specs under tests/editor/ against it in headless Chromium, and exit with Playwright's code.
// Extra arguments are passed to `playwright test` (for example a spec file or --grep).
import { spawnSync, spawn } from "node:child_process";
import { startServer } from "./harness/serve.mjs";

const built = spawnSync("node", ["tools/build-client.mjs"], { stdio: "inherit" });
if (built.status !== 0) process.exit(built.status ?? 1);

const { server, url } = await startServer(0);
const child = spawn("npx", ["playwright", "test", "-c", "tests/editor/playwright.config.ts", ...process.argv.slice(2)], {
  stdio: "inherit",
  env: { ...process.env, HARNESS_URL: url },
});
child.on("exit", (code) => {
  server.close();
  process.exit(code ?? 1);
});
