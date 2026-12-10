// Rules of docs/SPEC.md section 3 that need more than one line of context, checked by reading the repository as text.
// Each test passes vacuously while the files it reads do not exist yet.
import { execFileSync } from "node:child_process";
import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

const root = join(__dirname, "..", "..");

function read(rel: string): string {
  return readFileSync(join(root, rel), "utf8");
}

function tsFiles(relDir: string): string[] {
  const dir = join(root, relDir);
  if (!existsSync(dir)) return [];
  return readdirSync(dir)
    .filter((f) => f.endsWith(".ts") && !f.endsWith(".d.ts") && statSync(join(dir, f)).isFile())
    .sort();
}

function stripComments(src: string): string {
  return src.replace(/\/\*[\s\S]*?\*\//g, "").replace(/(^|[^:])\/\/.*$/gm, "$1");
}

// Names of exported functions: `export function f`, `export async function f`, `export const f = (...) =>`,
// `export const f = async (...) =>`, `export const f = function`.
function exportedFunctions(src: string): string[] {
  const names = new Set<string>();
  const code = stripComments(src);
  for (const m of code.matchAll(/^export\s+(?:async\s+)?function\s*\*?\s*([A-Za-z_$][\w$]*)/gm)) names.add(m[1] as string);
  for (const m of code.matchAll(/^export\s+const\s+([A-Za-z_$][\w$]*)\s*(?::[^=]+)?=\s*(?:async\s+)?(?:function\b|\([^)]*\)\s*(?::[^=]+)?=>|[A-Za-z_$][\w$]*\s*=>)/gm)) {
    names.add(m[1] as string);
  }
  return Array.from(names).sort();
}

function git(args: string[]): string | null {
  try {
    return execFileSync("git", args, { cwd: root, encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] });
  } catch {
    return null;
  }
}

describe("rules read from the repository", () => {
  it("sp/lib is a flat directory", () => {
    const dir = join(root, "sp", "lib");
    if (!existsSync(dir)) return;
    const dirs = readdirSync(dir).filter((f) => statSync(join(dir, f)).isDirectory());
    expect(dirs).toEqual([]);
  });

  it("every core function has a same-named test that calls it", () => {
    const missing: string[] = [];
    const cores: [string, string][] = [
      ["sp/lib", "tests/lib"],
      ["client/lib", "tests/client"],
    ];
    for (const [srcDir, testDir] of cores) {
      for (const file of tsFiles(srcDir)) {
        const fns = exportedFunctions(read(`${srcDir}/${file}`));
        if (fns.length === 0) continue;
        const name = file.replace(/\.ts$/, "");
        const testRel = `${testDir}/${name}.test.ts`;
        if (!existsSync(join(root, testRel))) {
          missing.push(`${srcDir}/${file}: no ${testRel}`);
          continue;
        }
        const test = stripComments(read(testRel));
        for (const fn of fns) {
          const call = new RegExp(`(?<![\\w$.])${fn.replace(/\$/g, "\\$")}\\s*\\(`);
          if (!call.test(test)) missing.push(`${srcDir}/${file}: ${fn} is not called in ${testRel}`);
        }
      }
    }
    expect(missing).toEqual([]);
  });

  it("every table is deny-all", () => {
    const rel = "sp/schema.ts";
    if (!existsSync(join(root, rel))) return;
    const src = stripComments(read(rel));
    const tables = (src.match(/\btable\(/g) ?? []).length;
    const denies = (src.match(/\{\s*access:\s*DENY\s*\}/g) ?? []).length;
    expect(denies).toBe(tables);
  });

  it("admin, manage, share and transfer functions write an audit row", () => {
    const offenders: string[] = [];
    for (const file of tsFiles("sp/data")) {
      const src = stripComments(read(`sp/data/${file}`));
      const starts: { name: string; index: number }[] = [];
      for (const m of src.matchAll(/^export\s+(?:async\s+)?(?:function\s*\*?\s*|const\s+)([A-Za-z_$][\w$]*)/gm)) {
        starts.push({ name: m[1] as string, index: m.index ?? 0 });
      }
      const nextExports = Array.from(src.matchAll(/^export\b/gm)).map((m) => m.index ?? 0);
      for (const s of starts) {
        if (!/^(admin|manage|share|transfer)/.test(s.name)) continue;
        const end = nextExports.find((i) => i > s.index) ?? src.length;
        const body = src.slice(s.index, end);
        if (!/\baudit\.record\(/.test(body)) offenders.push(`sp/data/${file}: ${s.name}`);
      }
    }
    expect(offenders).toEqual([]);
  });

  it("nothing under .flight is tracked", () => {
    const out = git(["ls-files", ".flight"]);
    if (out === null) return;
    expect(out.trim()).toBe("");
  });

  it("no commit on this branch carries an attribution trailer", () => {
    let base: string | null = null;
    for (const ref of ["main", "origin/main"]) {
      const b = git(["merge-base", ref, "HEAD"]);
      if (b !== null && b.trim() !== "") {
        base = b.trim();
        break;
      }
    }
    if (base === null) return;
    const log = git(["log", "--format=%H%n%B%n--end--", `${base}..HEAD`]);
    if (log === null) return;
    const bad = /Co-authored-by|Generated with|https?:\/\/claude\.ai\/(?:code|chat|share)\//i;
    const offenders: string[] = [];
    for (const entry of log.split("--end--")) {
      const text = entry.trim();
      if (text === "") continue;
      if (bad.test(text)) offenders.push(text.split("\n")[0] as string);
    }
    expect(offenders).toEqual([]);
  });
});
