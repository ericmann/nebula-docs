// Bundles client/main.ts into dist/client/nebula-editor.js and nebula-editor.css (docs/SPEC.md section 4).
import { build } from "esbuild";
import { existsSync, mkdirSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const outdir = join(root, "dist", "client");
mkdirSync(outdir, { recursive: true });

await build({
  entryPoints: { "nebula-editor": join(root, "client", "main.ts") },
  outdir,
  bundle: true,
  format: "iife",
  platform: "browser",
  target: ["es2022"],
  logLevel: "warning",
});

const css = join(outdir, "nebula-editor.css");
if (!existsSync(css)) writeFileSync(css, "");
for (const f of ["nebula-editor.js", "nebula-editor.css"]) {
  if (!existsSync(join(outdir, f))) {
    console.error(`build-client: missing ${f}`);
    process.exit(1);
  }
}
console.log("build-client: ok");
