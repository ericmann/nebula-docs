// Bundles client/main.ts into dist/client/nebula-editor.js and nebula-editor.css (docs/SPEC.md section 4),
// and the harness (tools/harness/) into dist/harness/.
import { build } from "esbuild";
import { copyFileSync, existsSync, mkdirSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const outdir = join(root, "dist", "client");
const harnessDir = join(root, "dist", "harness");
mkdirSync(outdir, { recursive: true });
mkdirSync(harnessDir, { recursive: true });

const common = {
  bundle: true,
  format: "iife",
  platform: "browser",
  target: ["es2022"],
  logLevel: "warning",
};

await build({
  ...common,
  entryPoints: { "nebula-editor": join(root, "client", "main.ts") },
  outdir,
});

await build({
  ...common,
  entryPoints: { harness: join(root, "tools", "harness", "harness.ts") },
  outdir: harnessDir,
});
copyFileSync(join(root, "tools", "harness", "index.html"), join(harnessDir, "index.html"));

const css = join(outdir, "nebula-editor.css");
if (!existsSync(css)) writeFileSync(css, "");
for (const f of [join(outdir, "nebula-editor.js"), css, join(harnessDir, "harness.js"), join(harnessDir, "index.html")]) {
  if (!existsSync(f)) {
    console.error(`build-client: missing ${f}`);
    process.exit(1);
  }
}
console.log("build-client: ok");
