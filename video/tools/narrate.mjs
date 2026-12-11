#!/usr/bin/env node
// Narration (SPEC 6.9 "Narration", "Owner decisions"). One ElevenLabs with-timestamps call per scene of
// video/script.json, in the voice, model and output format of video/film.config.json and no other. It writes:
//   - assets/narration/<scene>.mp3;
//   - assets/narration/<scene>.json (cache key, duration, word timings);
//   - the tracked video/narration.lock.json (scene, cache key, characters, duration).
// The text sent is `say` when present, else `text`, with {fact:...} tokens filled as build.mjs fills them (or the
// scene's number-free fallback). The neighbours' text goes along as previous_text and next_text.
//
// Cache: the SHA-256 of the sent text, voice, model, format and voice settings. An unchanged scene is never
// synthesized twice.
//
// Spend: each request's characters are added to .flight/narration-ledger.json. A request that would take the
// ledger past narration.maxSpendChars is refused before it is sent.
//
// The key comes from process.env.ELEVENLABS_API_KEY. It is sent only as the xi-api-key header and is never
// printed, logged or written; errors print the HTTP status only. When ElevenLabs cannot be reached, the tool
// stops: no other voice, engine or silence is ever used.
//
// Usage: node video/tools/narrate.mjs [--dry-run] [--only <scene id>]
//   --dry-run lists what would be sent and the spend it would add; it needs no key and sends nothing.
//   Exit 0 done, 1 refused (budget or input), 2 no key, 3 ElevenLabs failed.
import { createHash } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { fillFacts } from "./build.mjs";

const videoDir = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const repo = resolve(videoDir, "..");
const narrationDir = join(videoDir, "assets", "narration");
const ledgerPath = join(repo, ".flight", "narration-ledger.json");
const lockPath = join(videoDir, "narration.lock.json");
const API = "https://api.elevenlabs.io";

/** Fixed for the whole film so every scene sounds alike; part of the cache key. */
export const VOICE_SETTINGS = { stability: 0.5, similarity_boost: 0.75, style: 0, use_speaker_boost: true, speed: 1 };

const readJson = (path, fallback) => (existsSync(path) ? JSON.parse(readFileSync(path, "utf8")) : fallback);

export function cacheKey(voice, sent) {
  return createHash("sha256")
    .update(JSON.stringify({ sent, voice: voice.id, model: voice.model, format: voice.outputFormat, settings: VOICE_SETTINGS }))
    .digest("hex");
}

/** Word timings from the character alignment: a word is a run of non-space characters. */
export function wordsFrom(alignment) {
  const chars = alignment.characters ?? [];
  const starts = alignment.character_start_times_seconds ?? [];
  const ends = alignment.character_end_times_seconds ?? [];
  const out = [];
  let cur = null;
  for (let i = 0; i < chars.length; i++) {
    if (/\s/.test(chars[i])) {
      if (cur) out.push(cur);
      cur = null;
      continue;
    }
    if (!cur) cur = { word: "", start: starts[i], end: ends[i] };
    cur.word += chars[i];
    cur.end = ends[i];
  }
  if (cur) out.push(cur);
  const r = (n) => Math.round(n * 1000) / 1000;
  return out.map((w) => ({ word: w.word, start: r(w.start), end: r(w.end) }));
}

function die(message, code) {
  console.error(`narrate: ${message}`);
  process.exit(code);
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const args = process.argv.slice(2);
  const dryRun = args.includes("--dry-run");
  const only = args.indexOf("--only") >= 0 ? args[args.indexOf("--only") + 1] : null;
  const film = JSON.parse(readFileSync(join(videoDir, "film.config.json"), "utf8"));
  const script = JSON.parse(readFileSync(join(videoDir, "script.json"), "utf8"));
  const facts = readJson(join(videoDir, "facts.json"), {});
  const voice = film.voice;
  const limit = film.narration.maxSpendChars;

  const scenes = script.map((s, index) => {
    const { text, usedFallback } = fillFacts(s, facts);
    const sent = usedFallback ? text : (s.say ?? text);
    return { id: s.id, index, sent, key: cacheKey(voice, sent) };
  });
  const cached = (sc) => {
    const meta = readJson(join(narrationDir, `${sc.id}.json`), null);
    return meta !== null && meta.key === sc.key && existsSync(join(narrationDir, `${sc.id}.mp3`));
  };
  const wanted = scenes.filter((s) => only === null || s.id === only);
  if (only !== null && wanted.length === 0) die(`no scene "${only}" in script.json`, 1);
  const todo = wanted.filter((s) => !cached(s));
  const needed = todo.reduce((n, s) => n + s.sent.length, 0);
  const ledger = readJson(ledgerPath, []);
  const spent = ledger.reduce((n, e) => n + (e.characters ?? 0), 0);

  if (dryRun) {
    for (const s of wanted) console.log(`${cached(s) ? "cached" : "send  "} ${s.id.padEnd(18)} ${String(s.sent.length).padStart(4)} characters`);
    console.log(`narrate --dry-run: ${todo.length} of ${wanted.length} scenes to send, ${needed} characters; spent ${spent}; total ${spent + needed} of narration.maxSpendChars ${limit} (${spent + needed <= limit ? "under" : "OVER"} the limit)`);
    process.exit(spent + needed <= limit ? 0 : 1);
  }

  const key = process.env.ELEVENLABS_API_KEY ?? "";
  if (key === "") die("ELEVENLABS_API_KEY is not set; narration needs it and no other voice is used", 2);

  async function api(path, init) {
    let res;
    try {
      res = await fetch(API + path, { ...init, headers: { "xi-api-key": key, ...(init.headers ?? {}) } });
    } catch {
      die("ElevenLabs cannot be reached; no other voice is used", 3);
    }
    if (!res.ok) die(`ElevenLabs answered ${res.status}`, 3);
    return await res.json();
  }

  mkdirSync(narrationDir, { recursive: true });
  mkdirSync(dirname(ledgerPath), { recursive: true });
  let total = spent;
  for (const sc of todo) {
    if (total + sc.sent.length > limit) die(`${sc.id} would take the spend to ${total + sc.sent.length}, past narration.maxSpendChars ${limit}`, 1);
    const prev = scenes[sc.index - 1];
    const next = scenes[sc.index + 1];
    const body = {
      text: sc.sent,
      model_id: voice.model,
      voice_settings: VOICE_SETTINGS,
      ...(prev ? { previous_text: prev.sent } : {}),
      ...(next ? { next_text: next.sent } : {}),
    };
    // Counted before the answer: a request that fails after being sent may still be billed.
    ledger.push({ scene: sc.id, characters: sc.sent.length, key: sc.key, at: new Date().toISOString() });
    total += sc.sent.length;
    writeFileSync(ledgerPath, JSON.stringify(ledger, null, 2) + "\n");
    const result = await api(`/v1/text-to-speech/${encodeURIComponent(voice.id)}/with-timestamps?output_format=${encodeURIComponent(voice.outputFormat)}`, {
      method: "POST",
      headers: { "content-type": "application/json", accept: "application/json" },
      body: JSON.stringify(body),
    });
    const alignment = result.alignment ?? result.normalized_alignment ?? {};
    const ends = alignment.character_end_times_seconds ?? [];
    const duration = ends.length ? Math.round(ends[ends.length - 1] * 1000) / 1000 : 0;
    writeFileSync(join(narrationDir, `${sc.id}.mp3`), Buffer.from(result.audio_base64, "base64"));
    writeFileSync(join(narrationDir, `${sc.id}.json`), JSON.stringify({ id: sc.id, key: sc.key, duration, words: wordsFrom(alignment) }, null, 2) + "\n");
    console.log(`ok   ${sc.id} ${sc.sent.length} characters, ${duration} s`);
  }

  const lock = { scenes: [] };
  for (const sc of scenes) {
    const meta = readJson(join(narrationDir, `${sc.id}.json`), null);
    if (meta && meta.key === sc.key) lock.scenes.push({ id: sc.id, key: sc.key, characters: sc.sent.length, duration: meta.duration });
  }
  writeFileSync(lockPath, JSON.stringify(lock, null, 2) + "\n");
  console.log(`narrate: ${todo.length} sent, ${lock.scenes.length} of ${scenes.length} scenes narrated, ${total} of ${limit} characters spent`);
}
