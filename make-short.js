#!/usr/bin/env node
/**
 * Usage: node make-short.js <word>
 *
 * Full pipeline:
 *   1. Fetch perfectRhymes / nearRhymes / slantRhymes from rhymeitnow.com API
 *   2. Generate a spoken hook via Anthropic
 *   3. Convert hook to MP3 via Microsoft Edge TTS
 *   4. Detect audio duration with ffprobe
 *   5. Render ShortTemplate with real rhyme data via Remotion
 *   6. Merge audio + video with ffmpeg → out/<word>.mp4
 *
 * Requires:
 *   ANTHROPIC_API_KEY  — set in environment
 *   ffmpeg + ffprobe   — on PATH
 */

import Anthropic from "@anthropic-ai/sdk";
import { MsEdgeTTS, OUTPUT_FORMAT } from "msedge-tts";
import { execFileSync, execSync } from "child_process";
import { existsSync, mkdirSync, statSync, writeFileSync } from "fs";
import { dirname, join } from "path";
import { fileURLToPath } from "url";

// ─── Config ──────────────────────────────────────────────────────────────────

const VOICE              = "en-GB-RyanNeural";
const FPS                = 30;
const PADDING_FRAMES     = 150;   // 5 s end screen after audio ends
const MAX_PER_SECTION    = 3;
const API_URL            = "https://rhymeitnow.com/api/rhymes";

const __dirname = dirname(fileURLToPath(import.meta.url));
const OUT_DIR   = join(__dirname, "out");

// ─── Validation ───────────────────────────────────────────────────────────────

const word = process.argv[2]?.trim().toLowerCase();

if (!word) {
  console.error("Usage: node make-short.js <word>");
  console.error("Example: node make-short.js love");
  process.exit(1);
}

if (!process.env.ANTHROPIC_API_KEY) {
  console.error("Error: ANTHROPIC_API_KEY is not set.");
  process.exit(1);
}

mkdirSync(OUT_DIR, { recursive: true });

const VIDEO_IN   = join(OUT_DIR, "short.mp4");
const VIDEO_OUT  = join(OUT_DIR, `${word}.mp4`);
const PROPS_FILE = join(OUT_DIR, "render-props.json");

// ─── Step 1: Fetch rhymes ─────────────────────────────────────────────────────

console.log(`\n[1/6] Fetching rhymes for "${word}"...`);

let perfectRhymes, nearRhymes, slantRhymes;

let rawResponse;
try {
  const res = await fetch(API_URL, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ word }),
  });

  rawResponse = await res.text();
  console.log(`  Status : ${res.status} ${res.statusText}`);
  console.log(`  Raw    : ${rawResponse}`);

  if (!res.ok) {
    throw new Error(`HTTP ${res.status} ${res.statusText}`);
  }

  const data = JSON.parse(rawResponse);

  // Keys confirmed from live API: "perfect", "near", "slant".
  // Fallbacks handle camelCase / snake_case variants and a nested { rhymes: {...} } envelope.
  const pick = (...keys) => {
    for (const k of keys) {
      const v = data[k] ?? data.rhymes?.[k];
      if (Array.isArray(v) && v.length) return v;
    }
    return [];
  };

  // Entries may be plain strings or objects with a word/rhyme property.
  const toWords = arr =>
    arr.map(r => (typeof r === "string" ? r : (r.word ?? r.rhyme ?? String(r))));

  perfectRhymes = toWords(pick("perfect", "perfectRhymes", "perfect_rhymes")).slice(0, MAX_PER_SECTION);
  nearRhymes    = toWords(pick("near",    "nearRhymes",    "near_rhymes"   )).slice(0, MAX_PER_SECTION);
  slantRhymes   = toWords(pick("slant",   "slantRhymes",   "slant_rhymes"  )).slice(0, MAX_PER_SECTION);

  if (!perfectRhymes.length && !nearRhymes.length && !slantRhymes.length) {
    console.error("No rhymes found in API response — check the raw output above.");
    process.exit(1);
  }
} catch (err) {
  console.error("Error fetching rhymes:", err.message);
  if (rawResponse !== undefined) {
    console.error("Raw response was:", rawResponse);
  }
  process.exit(1);
}

console.log(`  Perfect : ${perfectRhymes.join(", ") || "(none)"}`);
console.log(`  Near    : ${nearRhymes.join(", ")    || "(none)"}`);
console.log(`  Slant   : ${slantRhymes.join(", ")   || "(none)"}`);

// ─── Step 2: Generate voiceover script via Anthropic ─────────────────────────

console.log(`\n[2/6] Generating voiceover script...`);

const client = new Anthropic();

const SYSTEM_PROMPT = `You are a YouTube Shorts voiceover writer for RhymeItNow, a rhyme-finding tool.
Given a search word and its rhymes, write a spoken script for a 15-25 second Short.

Produce two fields:
- hook: A punchy opener under 10 words — bold and direct, no "Did you know?"
- body: 1-2 sentences that name the search word and at least 2 of its rhymes shown on screen, ending with a natural mention of rhymeitnow.com

Rules:
- Written exactly as it will be spoken aloud — no markdown, bullets, or special characters
- Fact must name the specific word being searched and specific rhymes visible on screen
- Together hook + body should take 12-20 seconds to read at a natural pace`;

let hook, body;

try {
  const response = await client.messages.create({
    model: "claude-opus-4-7",
    max_tokens: 300,
    system: [{
      type: "text",
      text: SYSTEM_PROMPT,
      cache_control: { type: "ephemeral" },
    }],
    messages: [{
      role: "user",
      content: [
        `Word: ${word}`,
        `Perfect rhymes: ${perfectRhymes.join(", ") || "none"}`,
        `Near rhymes: ${nearRhymes.join(", ")    || "none"}`,
        `Slant rhymes: ${slantRhymes.join(", ")   || "none"}`,
      ].join("\n"),
    }],
    output_config: {
      format: {
        type: "json_schema",
        schema: {
          type: "object",
          properties: {
            hook: { type: "string", description: "Spoken hook, under 10 words" },
            body: { type: "string", description: "Spoken body, 1-2 sentences mentioning rhymes and rhymeitnow.com" },
          },
          required: ["hook", "body"],
          additionalProperties: false,
        },
      },
    },
  });

  const textBlock = response.content.find(b => b.type === "text");
  if (!textBlock) throw new Error("No text block in Anthropic response.");
  ({ hook, body } = JSON.parse(textBlock.text));
} catch (err) {
  if (err instanceof Anthropic.AuthenticationError) {
    console.error("Error: Invalid ANTHROPIC_API_KEY.");
  } else if (err instanceof Anthropic.RateLimitError) {
    console.error("Error: Rate limit hit. Try again shortly.");
  } else if (err instanceof Anthropic.APIError) {
    console.error(`Anthropic API error ${err.status}: ${err.message}`);
  } else {
    console.error("Error generating script:", err.message);
  }
  process.exit(1);
}

const voiceoverText = `${hook}. ${body}`;
console.log(`  Hook : ${hook}`);
console.log(`  Body : ${body}`);

// ─── Step 3: Text-to-speech via Edge TTS ─────────────────────────────────────

console.log(`\n[3/6] Converting to speech (${VOICE})...`);

let audioFilePath;

try {
  const tts = new MsEdgeTTS();
  // Third arg {} is required — omitting causes TypeError inside setMetadata
  await tts.setMetadata(VOICE, OUTPUT_FORMAT.AUDIO_24KHZ_96KBITRATE_MONO_MP3, {});
  ({ audioFilePath } = await tts.toFile(OUT_DIR, voiceoverText));
  tts.close();
} catch (err) {
  if (err.message?.includes("WebSocket") || err.cause?.code === "ENOTFOUND") {
    console.error("Error: Cannot reach Edge TTS — check internet connection.");
  } else {
    console.error("Error generating audio:", err.message);
  }
  process.exit(1);
}

console.log(`  Saved : ${audioFilePath}`);

// ─── Step 4: Detect audio duration ───────────────────────────────────────────

console.log(`\n[4/6] Detecting audio duration...`);

let durationSeconds, durationFrames, voiceoverEndFrame;

try {
  const probe = execFileSync("ffprobe", [
    "-v", "error",
    "-show_entries", "format=duration",
    "-of", "default=noprint_wrappers=1:nokey=1",
    audioFilePath,
  ], { stdio: ["ignore", "pipe", "pipe"] });

  durationSeconds = parseFloat(probe.toString().trim());
  if (!isFinite(durationSeconds) || durationSeconds <= 0) {
    throw new Error(`Unexpected ffprobe output: "${probe.toString().trim()}"`);
  }

  voiceoverEndFrame = Math.ceil(durationSeconds * FPS);
  durationFrames = voiceoverEndFrame + PADDING_FRAMES;
} catch (err) {
  const stderr = err.stderr?.toString() ?? "";
  if (stderr.includes("ffprobe") && stderr.includes("No such file")) {
    console.error("Error: ffprobe not found — it ships with ffmpeg, check your PATH.");
  } else {
    console.error("Error detecting audio duration:", err.message);
  }
  process.exit(1);
}

console.log(`  Audio    : ${durationSeconds.toFixed(2)}s`);
console.log(`  Frames   : ${durationFrames} (${(durationFrames / FPS).toFixed(1)}s total)`);

// ─── Step 5: Render Remotion video ───────────────────────────────────────────

console.log(`\n[5/6] Rendering video...`);

writeFileSync(PROPS_FILE, JSON.stringify({
  word,
  perfectRhymes,
  nearRhymes,
  slantRhymes,
  hook,
  totalFrames: durationFrames,
  voiceoverEndFrame,
}));

try {
  execSync(
    `npx remotion render src/index.ts ShortTemplate out/short.mp4 --props=./out/render-props.json`,
    { cwd: __dirname, stdio: "inherit" }
  );
} catch (err) {
  console.error("Error rendering video:", err.message);
  process.exit(1);
}

if (!existsSync(VIDEO_IN)) {
  console.error(`Error: Remotion finished but ${VIDEO_IN} was not created.`);
  console.error("Check the output above for Remotion errors.");
  process.exit(1);
}

const { size: renderedSize } = statSync(VIDEO_IN);
console.log(`  Rendered : ${(renderedSize / 1024 / 1024).toFixed(2)} MB`);
if (renderedSize < 500 * 1024) {
  console.error("  ERROR: rendered file is suspiciously small — likely a blank render.");
  console.error("  Verify that composition 'ShortTemplate' exists and the component renders without errors.");
  process.exit(1);
}

// ─── Step 6: Merge audio + video ─────────────────────────────────────────────

console.log(`\n[6/6] Merging audio onto video...`);

try {
  execFileSync("ffmpeg", [
    "-y",
    "-i", VIDEO_IN,
    "-i", audioFilePath,
    "-map", "0:v:0",
    "-map", "1:a:0",
    "-c:v", "copy",
    "-c:a", "aac",
    "-b:a", "192k",
    VIDEO_OUT,
  ], { stdio: ["ignore", "pipe", "pipe"] });
} catch (err) {
  const stderr = err.stderr?.toString() ?? "";
  if (stderr.includes("No such file") && stderr.includes("ffmpeg")) {
    console.error("Error: ffmpeg not found. Install it and add it to your PATH.");
  } else {
    console.error("ffmpeg error:", stderr.slice(-500));
  }
  process.exit(1);
}

console.log(`\nDone! → ${VIDEO_OUT}`);
