// Bundles client/main.ts into dist/client/nebula-editor.js and nebula-editor.css (docs/SPEC.md section 4),
// and the harness (tools/harness/) into dist/harness/.
import { build } from "esbuild";
import { copyFileSync, existsSync, mkdirSync, readdirSync, rmSync, statSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const outdir = join(root, "dist", "client");
const harnessDir = join(root, "dist", "harness");
mkdirSync(outdir, { recursive: true });
mkdirSync(harnessDir, { recursive: true });

// Production mode: minified, no source maps in the published files (docs/SPEC.md 7).
const common = {
  bundle: true,
  format: "iife",
  platform: "browser",
  target: ["es2022"],
  minify: true,
  sourcemap: false,
  legalComments: "none",
  logLevel: "warning",
  // client/ui/fonts.css refers to fonts/<file>.woff2 next to the stylesheet; the files are copied below.
  external: ["fonts/*"],
};

await build({
  ...common,
  entryPoints: { "nebula-editor": join(root, "client", "main.ts") },
  outdir,
});

// The document fonts (docs/SPEC.md 6.5 "Fonts"): the latin .woff2 faces from the installed @fontsource packages,
// copied to dist/client/fonts/ (served by the harness, and published under /nebula/fonts/ below).
const FONT_FILES = [
  ["@fontsource/source-serif-4", "source-serif-4-latin-400-normal.woff2"],
  ["@fontsource/source-serif-4", "source-serif-4-latin-400-italic.woff2"],
  ["@fontsource/source-serif-4", "source-serif-4-latin-600-normal.woff2"],
  ["@fontsource/source-serif-4", "source-serif-4-latin-600-italic.woff2"],
  ["@fontsource/geist", "geist-latin-400-normal.woff2"],
  ["@fontsource/geist", "geist-latin-500-normal.woff2"],
  ["@fontsource/geist", "geist-latin-600-normal.woff2"],
  ["@fontsource/geist-mono", "geist-mono-latin-400-normal.woff2"],
];
const fontDir = join(outdir, "fonts");
mkdirSync(fontDir, { recursive: true });
for (const [pkg, file] of FONT_FILES) {
  const src = join(root, "node_modules", pkg, "files", file);
  if (!existsSync(src)) {
    console.error(`build-client: missing font ${pkg}/files/${file}`);
    process.exit(1);
  }
  copyFileSync(src, join(fontDir, file));
}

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
// Static recipe (docs/spikes/7-static-files.md): the Space serves public/ from "/", so the published client files
// are copied to public/nebula/ and load from /nebula/. The directory is generated and git-ignored; sf publish still ships it.
const publicDir = join(root, "public", "nebula");
rmSync(publicDir, { recursive: true, force: true });
mkdirSync(publicDir, { recursive: true });
function copyTree(from, to) {
  for (const name of readdirSync(from)) {
    if (name.endsWith(".map")) continue;
    const src = join(from, name);
    const dst = join(to, name);
    if (statSync(src).isDirectory()) {
      mkdirSync(dst, { recursive: true });
      copyTree(src, dst);
    } else {
      copyFileSync(src, dst);
    }
  }
}
copyTree(outdir, publicDir);
console.log("build-client: ok");
