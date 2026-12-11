#!/usr/bin/env node
// Runs the HyperFrames CLI the way its skill says to: through the skill's plugin launcher, never `npx hyperframes`
// in the project. The release is pinned, since the job has no TTY (hyperframes-cli "unattended"). Refuses the
// commands SPEC 6.9 forbids, so a later tool cannot reach them through this wrapper.
import { spawnSync } from "node:child_process";
import { existsSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";

export const HYPERFRAMES_VERSION = "0.10.34";
const FORBIDDEN = new Set(["preview", "publish", "cloud", "feedback", "open", "events", "share", "auth:login"]);

export function launcherPath() {
  const fromEnv = process.env.HYPERFRAMES_LAUNCHER;
  if (fromEnv) return fromEnv;
  return join(homedir(), ".claude", "skills", "hyperframes", "scripts", "plugin-cli.mjs");
}

export function refused(args) {
  const [cmd, sub] = args;
  if (!cmd) return null;
  if (FORBIDDEN.has(cmd)) return cmd;
  if (FORBIDDEN.has(`${cmd}:${sub}`)) return `${cmd} ${sub}`;
  return null;
}

/** Runs one CLI command; returns spawnSync's result. stdio defaults to inherit. */
export function hyperframes(args, options = {}) {
  const bad = refused(args);
  if (bad) throw new Error(`hf: refusing "hyperframes ${bad}" (SPEC 6.9)`);
  const launcher = launcherPath();
  if (!existsSync(launcher)) throw new Error(`hf: HyperFrames launcher not found at ${launcher}`);
  return spawnSync(process.execPath, [launcher, "--cli-version", HYPERFRAMES_VERSION, ...args], {
    stdio: "inherit",
    ...options,
  });
}

if (import.meta.url === `file://${process.argv[1]}`) {
  try {
    const res = hyperframes(process.argv.slice(2));
    process.exit(res.status ?? 1);
  } catch (err) {
    console.error(String(err.message ?? err));
    process.exit(2);
  }
}
