#!/usr/bin/env node
/**
 * Usage: node batch-shorts.js
 *
 * Runs make-short.js sequentially for each word in the list.
 * Failed words are logged and skipped; the batch continues.
 */

import { spawnSync } from "child_process";
import { dirname } from "path";
import { fileURLToPath } from "url";

const __dirname = dirname(fileURLToPath(import.meta.url));

const WORDS = [
  "pain",
  "soul",
  "time",
  "life",
  "lost",
  "free",
  "dark",
  "light",
  "hope",
  "rise",
  "fall",
  "cold",
  "gold",
  "real",
  "fake",
  "grind",
  "shine",
  "fly",
  "run",
  "win",
];

const failed = [];

for (let i = 0; i < WORDS.length; i++) {
  const word = WORDS[i];
  console.log(`\n${"─".repeat(60)}`);
  console.log(`[${i + 1}/${WORDS.length}] Starting: ${word}`);
  console.log(`${"─".repeat(60)}`);

  const result = spawnSync("node", ["make-short.js", word], {
    cwd: __dirname,
    stdio: "inherit",
    env: process.env,
  });

  if (result.status !== 0) {
    console.error(`\n  FAILED: "${word}" exited with code ${result.status}`);
    failed.push(word);
  } else {
    console.log(`\n  OK: out/${word}.mp4`);
  }
}

console.log(`\n${"═".repeat(60)}`);
console.log(`Batch complete: ${WORDS.length - failed.length}/${WORDS.length} succeeded`);

if (failed.length) {
  console.log(`Failed words: ${failed.join(", ")}`);
  process.exit(1);
}
