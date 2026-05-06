#!/usr/bin/env node
/**
 * Usage: node add-voiceover.js <topic>
 *
 * 1. Generates a spoken voiceover script for the topic via Anthropic API
 * 2. Converts it to MP3 via Microsoft Edge TTS (en-GB-RyanNeural, no API key needed)
 * 3. Merges the audio onto out/short.mp4 using ffmpeg
 * 4. Saves the result as out/final.mp4
 *
 * Requires:
 *   ANTHROPIC_API_KEY  — Anthropic API key
 *   ffmpeg             — must be installed and on PATH
 */

import Anthropic from "@anthropic-ai/sdk";
import { MsEdgeTTS, OUTPUT_FORMAT } from "msedge-tts";
import { execFileSync, execSync } from "child_process";
import { existsSync, mkdirSync, statSync, writeFileSync } from "fs";
import { dirname, join } from "path";
import { fileURLToPath } from "url";

// ─── Config ──────────────────────────────────────────────────────────────────

const VOICE = "en-GB-RyanNeural";

const __dirname = dirname(fileURLToPath(import.meta.url));
const VIDEO_IN  = join(__dirname, "out", "short.mp4");
const OUT_DIR   = join(__dirname, "out");
const VIDEO_OUT = join(__dirname, "out", "final.mp4");

// ─── Validation ───────────────────────────────────────────────────────────────

const topic = process.argv[2];

if (!topic) {
  console.error("Usage: node add-voiceover.js <topic>");
  console.error('Example: node add-voiceover.js "sleep deprivation"');
  process.exit(1);
}

if (!process.env.ANTHROPIC_API_KEY) {
  console.error("Error: ANTHROPIC_API_KEY is not set.");
  process.exit(1);
}

mkdirSync(OUT_DIR, { recursive: true });

// ─── Step 1: Generate voiceover script via Anthropic ─────────────────────────

console.log(`\n[1/3] Generating voiceover script for topic: "${topic}"...`);

const client = new Anthropic();

const SYSTEM_PROMPT = `You are a YouTube Shorts voiceover writer. Given a topic, write a natural spoken-word script for a 5-10 second educational Short.

Produce two fields:
- hook: A punchy, surprising opener — under 10 words, spoken aloud naturally
- fact: A fascinating, concrete fact about the topic — 2-3 sentences, written exactly as it would be spoken out loud

Rules:
- No markdown, bullets, brackets, or special characters
- No "Did you know?" — start the hook with something bold and direct
- Fact must include a specific number, comparison, or consequence
- Write for a general audience, zero jargon
- Both fields together should take 8-12 seconds to read at a natural pace`;

let hook, fact;

try {
  const response = await client.messages.create({
    model: "claude-opus-4-7",
    max_tokens: 512,
    system: [
      {
        type: "text",
        text: SYSTEM_PROMPT,
        cache_control: { type: "ephemeral" },
      },
    ],
    messages: [{ role: "user", content: `Topic: ${topic}` }],
    output_config: {
      format: {
        type: "json_schema",
        schema: {
          type: "object",
          properties: {
            hook: { type: "string", description: "Spoken hook, under 10 words" },
            fact: { type: "string", description: "Spoken fact, 2-3 sentences" },
          },
          required: ["hook", "fact"],
          additionalProperties: false,
        },
      },
    },
  });

  const textBlock = response.content.find((b) => b.type === "text");
  if (!textBlock) throw new Error("No text block in Anthropic response.");

  ({ hook, fact } = JSON.parse(textBlock.text));
} catch (err) {
  if (err instanceof Anthropic.AuthenticationError) {
    console.error("Error: Invalid ANTHROPIC_API_KEY.");
  } else if (err instanceof Anthropic.RateLimitError) {
    console.error("Error: Anthropic rate limit hit. Try again shortly.");
  } else if (err instanceof Anthropic.APIError) {
    console.error(`Anthropic API error ${err.status}: ${err.message}`);
  } else {
    console.error("Error generating script:", err.message);
  }
  process.exit(1);
}

const voiceoverText = `${hook}. ${fact}`;

console.log(`  Hook : ${hook}`);
console.log(`  Fact : ${fact}`);
console.log(`  Full : ${voiceoverText}`);

// ─── Step 2: Microsoft Edge TTS ───────────────────────────────────────────────

console.log(`\n[2/4] Converting to speech via Edge TTS (${VOICE})...`);

let audioFilePath;

try {
  const tts = new MsEdgeTTS();

  // Third arg {} is required — omitting it causes a TypeError inside setMetadata
  await tts.setMetadata(VOICE, OUTPUT_FORMAT.AUDIO_24KHZ_96KBITRATE_MONO_MP3, {});

  // Saves to OUT_DIR/audio.mp3 and returns the full path
  ({ audioFilePath } = await tts.toFile(OUT_DIR, voiceoverText));

  tts.close();
} catch (err) {
  if (err.message?.includes("WebSocket") || err.cause?.code === "ENOTFOUND") {
    console.error("Error: Could not connect to Edge TTS service — check internet connection.");
  } else {
    console.error("Error generating audio:", err.message);
  }
  process.exit(1);
}

console.log(`  Saved: ${audioFilePath}`);

// ─── Step 3: Detect audio duration → re-render Remotion at exact length ───────

console.log("\n[3/4] Detecting audio duration and re-rendering video...");

const FPS = 30;
let durationSeconds;
let durationFrames;

try {
  const probeOutput = execFileSync(
    "ffprobe",
    [
      "-v", "error",
      "-show_entries", "format=duration",
      "-of", "default=noprint_wrappers=1:nokey=1",
      audioFilePath,
    ],
    { stdio: ["ignore", "pipe", "pipe"] }
  );

  durationSeconds = parseFloat(probeOutput.toString().trim());
  if (!isFinite(durationSeconds) || durationSeconds <= 0) {
    throw new Error(`Unexpected ffprobe output: "${probeOutput.toString().trim()}"`);
  }

  durationFrames = Math.max(Math.ceil(durationSeconds * FPS) + 300, 900);
} catch (err) {
  const stderr = err.stderr?.toString() ?? "";
  if (stderr.includes("ffprobe") && stderr.includes("No such file")) {
    console.error("Error: ffprobe not found — it ships with ffmpeg, check your PATH.");
  } else {
    console.error("Error detecting audio duration:", err.message);
  }
  process.exit(1);
}

console.log(`  Detected audio duration : ${durationSeconds.toFixed(3)}s`);
console.log(`  Total durationFrames    : ${durationFrames} (${Math.ceil(durationSeconds * FPS)} audio + 300 padding)`);

// Write totalFrames as a props file so calculateMetadata in Root.tsx sets the
// correct durationInFrames — using a file avoids Windows shell quoting issues.
const propsFilePath = join(OUT_DIR, "render-props.json");
writeFileSync(propsFilePath, JSON.stringify({ totalFrames: durationFrames }));

try {
  execSync(
    `npx remotion render src/index.ts ShortTemplate out/short.mp4 --props=./out/render-props.json`,
    { cwd: __dirname, stdio: "inherit" }
  );
} catch (err) {
  console.error("Error re-rendering video:", err.message);
  process.exit(1);
}

if (!existsSync(VIDEO_IN)) {
  console.error(`Error: Remotion render completed but ${VIDEO_IN} was not produced.`);
  console.error("Check the Remotion output above for errors or warnings.");
  process.exit(1);
}

// Verify the rendered video looks valid (black renders compress to near-zero bytes)
try {
  const { size } = statSync(VIDEO_IN);
  const sizeMB = (size / 1024 / 1024).toFixed(2);

  const probeOut = execFileSync("ffprobe", [
    "-v", "error",
    "-select_streams", "v:0",
    "-show_entries", "stream=codec_name,width,height,nb_frames",
    "-show_entries", "format=duration",
    "-of", "default=noprint_wrappers=1",
    VIDEO_IN,
  ], { stdio: ["ignore", "pipe", "pipe"] }).toString().trim();

  console.log(`  Rendered video : ${sizeMB} MB`);
  console.log(`  Stream info    : ${probeOut.split("\n").join(" | ")}`);

  if (size < 500 * 1024) {
    console.error("  ERROR: rendered file is unusually small — likely a black or blank render.");
    console.error("  Check that composition 'ShortTemplate' exists and the component renders without errors.");
    process.exit(1);
  }
} catch (err) {
  console.warn("  Warning: could not probe rendered video:", err.message);
}

// ─── Step 4: Merge audio + video with ffmpeg ──────────────────────────────────

console.log("\n[4/4] Merging audio onto video with ffmpeg...");

try {
  execFileSync(
    "ffmpeg",
    [
      "-y",                    // overwrite output without prompting
      "-i", VIDEO_IN,          // input: video (no audio track)
      "-i", audioFilePath,     // input: voiceover MP3
      "-map", "0:v:0",         // use video stream from first input
      "-map", "1:a:0",         // use audio stream from second input
      "-c:v", "copy",          // copy video — no re-encode (fast)
      "-c:a", "aac",           // encode audio to AAC for broad compatibility
      "-b:a", "192k",          // audio bitrate
      VIDEO_OUT,
    ],
    { stdio: ["ignore", "pipe", "pipe"] }
  );
} catch (err) {
  const stderr = err.stderr?.toString() ?? "";
  if (stderr.includes("No such file or directory") && stderr.includes("ffmpeg")) {
    console.error("Error: ffmpeg not found. Install it and make sure it's on your PATH.");
    console.error("  Windows: https://ffmpeg.org/download.html");
    console.error("  macOS:   brew install ffmpeg");
  } else if (stderr.includes("Invalid data found")) {
    console.error("Error: ffmpeg could not read the input files. Check that out/short.mp4 is a valid video.");
    console.error(stderr.slice(-500));
  } else {
    console.error("ffmpeg error:");
    console.error(stderr.slice(-500));
  }
  process.exit(1);
}

console.log(`  Saved: ${VIDEO_OUT}`);
console.log("\nDone! Final video with voiceover:");
console.log(`  ${VIDEO_OUT}`);
