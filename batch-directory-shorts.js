#!/usr/bin/env node
/**
 * Usage: node batch-directory-shorts.js
 *
 * Runs make-directory-short.js for every category in sequence.
 * Each video outputs to out-directory/<slug>.mp4
 */

import { execSync } from "child_process";
import { dirname } from "path";
import { fileURLToPath } from "url";

const __dirname = dirname(fileURLToPath(import.meta.url));

const CATEGORIES = [
  "barber shops",
  "brazilian wax",
  "hair extensions",
  "hair removal",
  "hair salons",
  "lash extensions",
  "massage therapy",
  "medical spas",
  "nail salons",
  "spas",
  "tanning salons",
  "tattoo shops",
  "waxing",
];

console.log(`\nBatch Directory Shorts — ${CATEGORIES.length} videos\n`);
console.log("=".repeat(50));

let completed = 0;
let failed = [];

for (const category of CATEGORIES) {
  console.log(`\n► [${completed + 1}/${CATEGORIES.length}] "${category}"`);
  console.log("=".repeat(50));

  try {
    execSync(`node make-directory-short.js "${category}"`, {
      cwd: __dirname,
      stdio: "inherit",
    });
    completed++;
    console.log(`✓ Done: ${category}`);
  } catch (err) {
    console.error(`✗ Failed: ${category}`);
    failed.push(category);
  }
}

console.log("\n" + "=".repeat(50));
console.log(`\nBatch complete!`);
console.log(`  ✓ Completed : ${completed}`);
console.log(`  ✗ Failed    : ${failed.length}`);
if (failed.length) {
  console.log(`\nFailed categories:`);
  failed.forEach(c => console.log(`  - ${c}`));
}