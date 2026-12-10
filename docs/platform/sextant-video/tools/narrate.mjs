// Narration (SPEC 6.8 "Narration"): one ElevenLabs with-timestamps call per scene of video/script.json, in the voice,
// model and format named in video/film.config.json and nowhere else. Writes assets/narration/<scene>.mp3 and
// <scene>.json (duration and word timings), and video/narration.lock.json (scene, cache key, duration; nothing that
// names the voice).
//
// Cache: SHA-256 of the spoken text (say, else text, with facts filled in), the voice, the model and the settings; an
// unchanged scene is never synthesized again. Budget: before any call it reads /v1/user/subscription and refuses when
// the characters needed exceed what is left on the plan or what is left of narration.maxSpendChars after the entries
// of .flight/narration-ledger.json; every call is added to that ledger.
//
// The key is read from ELEVENLABS_API_KEY, sent only as the xi-api-key header, and never printed, logged or written.
// No other voice, engine or silence is ever substituted: when ElevenLabs cannot be reached, the tool stops.
//
// Usage: node video/tools/narrate.mjs [--dry-run] [--only <scene id>]
import { createHash } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const videoDir = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const repo = resolve(videoDir, "..");
const narrationDir = join(videoDir, "assets", "narration");
const ledgerPath = join(repo, ".flight", "narration-ledger.json");
const lockPath = join(videoDir, "narration.lock.json");
const API = "https://api.elevenlabs.io";

const args = process.argv.slice(2);
const dryRun = args.includes("--dry-run");
const onlyAt = args.indexOf("--only");
const only = onlyAt >= 0 ? args[onlyAt + 1] : null;

const film = JSON.parse(readFileSync(join(videoDir, "film.config.json"), "utf8"));
const script = JSON.parse(readFileSync(join(videoDir, "script.json"), "utf8"));
const voice = film.voice;
const budgetTotal = film.narration.maxSpendChars;

/** Fixed for the whole film so every scene sounds the same; part of the cache key. */
const VOICE_SETTINGS = { stability: 0.5, similarity_boost: 0.75, style: 0, use_speaker_boost: true };

function die(message, code) {
  console.error(`narrate: ${message}`);
  process.exit(code);
}

const key = process.env.ELEVENLABS_API_KEY || "";
if (key === "") die("ELEVENLABS_API_KEY is not set; narration needs it and nothing else will be used", 2);

/** Counts written by tools/facts.mjs (video/facts.json), filled into {name} tokens. */
function facts() {
  const path = join(videoDir, "facts.json");
  if (!existsSync(path)) return {};
  return JSON.parse(readFileSync(path, "utf8"));
}

function fill(text, values) {
  return text.replace(/\{([a-zA-Z]+)\}/g, (whole, name) => (values[name] !== undefined ? String(values[name]) : whole));
}

function cacheKey(spoken) {
  return createHash("sha256").update(JSON.stringify({ spoken, voice: voice.id, model: voice.model, format: voice.outputFormat, settings: VOICE_SETTINGS })).digest("hex");
}

function readJson(path, fallback) {
  return existsSync(path) ? JSON.parse(readFileSync(path, "utf8")) : fallback;
}

const values = facts();
const scenes = script.scenes.map((s, i) => {
  const spoken = fill(typeof s.say === "string" && s.say.trim() !== "" ? s.say : s.text, values);
  return { id: s.id, index: i, spoken, key: cacheKey(spoken) };
});

function cached(scene) {
  const meta = join(narrationDir, `${scene.id}.json`);
  if (!existsSync(meta) || !existsSync(join(narrationDir, `${scene.id}.mp3`))) return false;
  return readJson(meta, {}).key === scene.key;
}

const wanted = scenes.filter((s) => only === null || s.id === only);
if (only !== null && wanted.length === 0) die(`no scene "${only}" in script.json`, 1);
const todo = wanted.filter((s) => !cached(s));
const needed = todo.reduce((n, s) => n + s.spoken.length, 0);
const cachedChars = wanted.filter((s) => cached(s)).reduce((n, s) => n + s.spoken.length, 0);
const ledger = readJson(ledgerPath, []);
const spent = ledger.reduce((n, e) => n + (e.characters || 0), 0);
const budgetLeft = budgetTotal - spent;

async function api(path, init) {
  let response;
  try {
    response = await fetch(API + path, Object.assign({}, init, { headers: Object.assign({ "xi-api-key": key }, (init && init.headers) || {}) }));
  } catch (error) {
    die(`ElevenLabs cannot be reached (${error && error.code ? error.code : "network error"}); no other voice is used`, 3);
  }
  if (!response.ok) {
    let detail = "";
    try {
      const body = await response.json();
      detail = body && body.detail ? (typeof body.detail === "string" ? body.detail : body.detail.status || body.detail.message || "") : "";
    } catch {
      detail = "";
    }
    die(`ElevenLabs answered ${response.status}${detail ? ` (${String(detail).slice(0, 120)})` : ""}`, 3);
  }
  return await response.json();
}

const subscription = await api("/v1/user/subscription", { method: "GET" });
const planLeft = Number(subscription.character_limit) - Number(subscription.character_count);

console.log(`characters needed: ${needed} (${todo.length} of ${wanted.length} scenes)`);
console.log(`characters cached: ${cachedChars}`);
console.log(`plan remaining: ${planLeft}`);
console.log(`budget remaining: ${budgetLeft} of narration.maxSpendChars`);

const unresolved = todo.filter((s) => /\{[a-zA-Z]+\}/.test(s.spoken));
if (dryRun) {
  if (unresolved.length > 0) console.log(`unfilled facts in: ${unresolved.map((s) => s.id).join(", ")} (run video/tools/facts.mjs first)`);
  process.exit(0);
}
if (unresolved.length > 0) die(`unfilled facts in ${unresolved.map((s) => s.id).join(", ")}; run video/tools/facts.mjs first`, 1);
if (needed > planLeft) die(`needs ${needed} characters but the plan has ${planLeft} left`, 1);
if (needed > budgetLeft) die(`needs ${needed} characters but narration.maxSpendChars has ${budgetLeft} left`, 1);

/** Word timings from the character alignment: a word is a run of non-space characters. */
function words(alignment) {
  const chars = alignment.characters || [];
  const starts = alignment.character_start_times_seconds || [];
  const ends = alignment.character_end_times_seconds || [];
  const out = [];
  let current = null;
  for (let i = 0; i < chars.length; i++) {
    if (/\s/.test(chars[i])) {
      if (current) out.push(current);
      current = null;
      continue;
    }
    if (!current) current = { word: "", start: starts[i], end: ends[i] };
    current.word += chars[i];
    current.end = ends[i];
  }
  if (current) out.push(current);
  return out.map((w) => ({ word: w.word, start: Math.round(w.start * 1000) / 1000, end: Math.round(w.end * 1000) / 1000 }));
}

mkdirSync(narrationDir, { recursive: true });
mkdirSync(dirname(ledgerPath), { recursive: true });

for (const scene of todo) {
  const previous = scenes[scene.index - 1];
  const next = scenes[scene.index + 1];
  const body = {
    text: scene.spoken,
    model_id: voice.model,
    voice_settings: VOICE_SETTINGS,
    previous_text: previous ? previous.spoken : undefined,
    next_text: next ? next.spoken : undefined,
  };
  const result = await api(`/v1/text-to-speech/${encodeURIComponent(voice.id)}/with-timestamps?output_format=${encodeURIComponent(voice.outputFormat)}`, {
    method: "POST",
    headers: { "content-type": "application/json", accept: "application/json" },
    body: JSON.stringify(body),
  });
  ledger.push({ scene: scene.id, characters: scene.spoken.length, key: scene.key, at: new Date().toISOString() });
  writeFileSync(ledgerPath, JSON.stringify(ledger, null, 2) + "\n");
  const alignment = result.alignment || result.normalized_alignment || {};
  const timed = words(alignment);
  const ends = alignment.character_end_times_seconds || [];
  const duration = ends.length ? Math.round(ends[ends.length - 1] * 1000) / 1000 : 0;
  writeFileSync(join(narrationDir, `${scene.id}.mp3`), Buffer.from(result.audio_base64, "base64"));
  writeFileSync(join(narrationDir, `${scene.id}.json`), JSON.stringify({ id: scene.id, key: scene.key, duration, words: timed }, null, 2) + "\n");
  console.log(`ok   ${scene.id} ${scene.spoken.length} characters, ${duration} s`);
}

// The lock lists every scene that has narration now: id, cache key, duration.
const lock = { scenes: [] };
for (const scene of scenes) {
  const meta = readJson(join(narrationDir, `${scene.id}.json`), null);
  if (meta && meta.key === scene.key) lock.scenes.push({ id: scene.id, key: scene.key, duration: meta.duration });
}
writeFileSync(lockPath, JSON.stringify(lock, null, 2) + "\n");
console.log(`narrate: ${todo.length} synthesized, ${lock.scenes.length} of ${scenes.length} scenes narrated`);
