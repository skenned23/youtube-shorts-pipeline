#!/usr/bin/env node
/**
 * Usage: node make-directory-short.js <category> [count]
 *
 * Examples:
 *   node make-directory-short.js "nail salons"
 *   node make-directory-short.js "hair salons" 14
 *
 * Before running: save a screenshot of the category page as:
 *   public/<category-slug>.png
 *
 * Examples:
 *   public/nail-salons.png
 *   public/hair-salons.png
 *   public/waxing.png
 *
 * Full pipeline:
 *   1. Accept category + optional business count
 *   2. Check public/<slug>.png exists
 *   3. Copy screenshot to public/category-screenshot.png for Remotion
 *   4. Generate a spoken hook via Anthropic
 *   5. Convert hook to MP3 via Microsoft Edge TTS
 *   6. Detect audio duration with ffprobe
 *   7. Render DirectoryShort Remotion composition
 *   8. Merge audio + video + music with ffmpeg → out-directory/<slug>.mp4
 *
 * Requires:
 *   ANTHROPIC_API_KEY  — set in environment
 *   ffmpeg + ffprobe   — on PATH
 */

import Anthropic from "@anthropic-ai/sdk";
import { MsEdgeTTS, OUTPUT_FORMAT } from "msedge-tts";
import { execFileSync, execSync } from "child_process";
import { copyFileSync, existsSync, mkdirSync, statSync, writeFileSync } from "fs";
import { dirname, join } from "path";
import { fileURLToPath } from "url";

// ─── Config ───────────────────────────────────────────────────────────────────

const VOICE          = "en-US-AriaNeural";
const FPS            = 30;
const PADDING_FRAMES = 150;
const SITE_URL       = "warnerrobinsbeauty.com";
const MUSIC_PATH     = "C:\\Sound Effects\\hinjuku Shadow_ (Instrumental Jazz-Hop + Koto).mp3";

const __dirname  = dirname(fileURLToPath(import.meta.url));
const OUT_DIR    = join(__dirname, "out-directory");
const PUBLIC_DIR = join(__dirname, "public");

// ─── Validation ───────────────────────────────────────────────────────────────

const category = process.argv[2]?.trim().toLowerCase();
const count     = parseInt(process.argv[3]) || null;

if (!category) {
  console.error("Usage: node make-directory-short.js <category> [count]");
  console.error('Example: node make-directory-short.js "nail salons" 12');
  process.exit(1);
}

if (!process.env.ANTHROPIC_API_KEY) {
  console.error("Error: ANTHROPIC_API_KEY is not set.");
  process.exit(1);
}

mkdirSync(OUT_DIR, { recursive: true });
mkdirSync(PUBLIC_DIR, { recursive: true });

const slug           = category.replace(/\s+/g, "-");
const VIDEO_IN       = join(OUT_DIR, "short.mp4");
const VIDEO_OUT      = join(OUT_DIR, `${slug}.mp4`);
const PROPS_FILE     = join(OUT_DIR, "render-props.json");
const screenshotSrc  = join(PUBLIC_DIR, `${slug}.png`);
const screenshotDest = join(PUBLIC_DIR, "category-screenshot.png");

// ─── Step 1: Confirm category ─────────────────────────────────────────────────

console.log(`\n[1/7] Category: "${category}"${count ? ` (${count} listings)` : ""}`);

// ─── Step 2: Check screenshot ─────────────────────────────────────────────────

console.log(`\n[2/7] Checking for screenshot...`);

if (!existsSync(screenshotSrc)) {
  console.error(`\nError: No screenshot found at public/${slug}.png`);
  console.error(`\nTo fix:`);
  console.error(`  1. Open https://www.warnerrobinsbeauty.com/${slug} in your browser`);
  console.error(`  2. Take a screenshot using the Snipping Tool`);
  console.error(`  3. Save it as: public\\${slug}.png`);
  console.error(`  4. Run this script again`);
  process.exit(1);
}

// Copy to category-screenshot.png so Remotion can serve it as a static asset
copyFileSync(screenshotSrc, screenshotDest);
console.log(`  Found  : public/${slug}.png`);

// ─── Step 3: Generate voiceover script via Anthropic ─────────────────────────

console.log(`\n[3/7] Generating voiceover script...`);

const client = new Anthropic();

const SYSTEM_PROMPT = `You are a Facebook Reels voiceover writer for the Warner Robins Beauty Directory — a free local directory at ${SITE_URL} listing beauty businesses in Warner Robins, GA.

Given a beauty category (and optionally a business count), write a short spoken script for a 15-20 second Reel targeting local Warner Robins residents.

Produce two fields:
- hook: A punchy location-specific opener under 10 words. No "Did you know?" Use "Warner Robins" naturally.
- body: 1-2 sentences that mention the category, tease value (free, local, easy to find), and end with a natural callout to ${SITE_URL}

Rules:
- Written exactly as it will be spoken — no markdown, bullets, or special characters
- Friendly and local in tone, not corporate
- If a count is provided, work it into the script naturally (e.g. "over a dozen nail salons")
- Hook + body together should read in 12-18 seconds at a natural pace`;

let hook, body;

try {
  const userContent = [
    `Category: ${category}`,
    count ? `Business count: ${count}` : "Business count: unknown",
  ].join("\n");

  const response = await client.messages.create({
    model: "claude-opus-4-7",
    max_tokens: 300,
    system: [{
      type: "text",
      text: SYSTEM_PROMPT,
      cache_control: { type: "ephemeral" },
    }],
    messages: [{ role: "user", content: userContent }],
    output_config: {
      format: {
        type: "json_schema",
        schema: {
          type: "object",
          properties: {
            hook: { type: "string", description: "Spoken hook, under 10 words" },
            body: { type: "string", description: "Spoken body, 1-2 sentences" },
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

// ─── Step 4: Text-to-speech via Edge TTS ─────────────────────────────────────

console.log(`\n[4/7] Converting to speech (${VOICE})...`);

let audioFilePath;

try {
  const tts = new MsEdgeTTS();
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

// ─── Step 5: Detect audio duration ───────────────────────────────────────────

console.log(`\n[5/7] Detecting audio duration...`);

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
  durationFrames    = voiceoverEndFrame + PADDING_FRAMES;
} catch (err) {
  const stderr = err.stderr?.toString() ?? "";
  if (stderr.includes("ffprobe") && stderr.includes("No such file")) {
    console.error("Error: ffprobe not found — it ships with ffmpeg, check your PATH.");
  } else {
    console.error("Error detecting audio duration:", err.message);
  }
  process.exit(1);
}

console.log(`  Audio  : ${durationSeconds.toFixed(2)}s`);
console.log(`  Frames : ${durationFrames} (${(durationFrames / FPS).toFixed(1)}s total)`);

// ─── Step 6: Render Remotion video ───────────────────────────────────────────

console.log(`\n[6/7] Rendering video...`);

writeFileSync(PROPS_FILE, JSON.stringify({
  category,
  count: count ?? null,
  hook,
  body,
  siteUrl: SITE_URL,
  totalFrames: durationFrames,
  voiceoverEndFrame,
}));

try {
  execSync(
    `npx remotion render src/index.ts DirectoryShort out-directory/short.mp4 --props=./out-directory/render-props.json`,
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
  console.error("  Verify that composition 'DirectoryShort' exists in src/index.ts.");
  process.exit(1);
}

// ─── Step 7: Merge audio + video + music ─────────────────────────────────────

console.log(`\n[7/7] Merging audio onto video...`);

try {
  execFileSync("ffmpeg", [
    "-y",
    "-nostdin",
    "-i", VIDEO_IN,
    "-i", audioFilePath,
    "-i", MUSIC_PATH,
    "-filter_complex", "[1:a]volume=1.0[vo];[2:a]volume=0.25,atrim=0,asetpts=PTS-STARTPTS[bg];[vo][bg]amix=inputs=2:duration=longest[aout]",
    "-map", "0:v:0",
    "-map", "[aout]",
    "-c:v", "libx264",
"-profile:v", "high",
"-level", "4.0",
"-pix_fmt", "yuv420p",
"-movflags", "+faststart",
    "-c:a", "aac",
    "-b:a", "192k",
    "-shortest",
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