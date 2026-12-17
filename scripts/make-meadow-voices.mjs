#!/usr/bin/env node
/* =========================================================
   Make Meadow Day's narrator clips with Sarvam Bulbul.

   On GitHub: Actions > "Narrator clips (Sarvam Bulbul)" > Run workflow
   makes the missing clips with the SARVAM_KEY secret and pushes them to a
   new branch; then run `npm run level-narrator` on that branch.

   Or on your own computer:
     cp .env.example .env        # then put your SARVAM_API_KEY in .env
     npm run meadow-voices -- --dry-run   # see what will be recorded
     npm run meadow-voices               # make the clips

   Writes meadow/audio/narrator/*.mp3 and manifest.json. Run
   `npm run level-narrator` to even out the new clips, then commit and
   push; every phone then hears these voices, even offline. Your key is
   only read from .env or the environment and is never written anywhere.

   Options:
     --dry-run       list the lines, call nothing
     --force         remake clips that already exist
     --only=PREFIX   only lines whose key starts with PREFIX (e.g. phrase:)
   ========================================================= */

import { readFile, writeFile, mkdir, access } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import {
  convertTextToSpeech,
  resolveLanguageCode,
  resolveSpeaker,
  sniffAudioMime,
  DEFAULT_PACE
} from "../lib/sarvam-tts.mjs";
import { meadowVoiceLines } from "./meadow-voice-lines.mjs";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const outDir = path.join(root, "meadow/audio/narrator");

/** Read KEY=value lines from .env without printing or storing them. */
async function loadDotEnv() {
  try {
    const raw = await readFile(path.join(root, ".env"), "utf8");
    for (const line of raw.split(/\r?\n/)) {
      const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*?)\s*$/);
      if (!m || line.trim().startsWith("#")) continue;
      const value = m[2].replace(/^["']|["']$/g, "");
      if (!(m[1] in process.env)) process.env[m[1]] = value;
    }
  } catch {
    /* no .env: fine, the environment may have the key */
  }
}

const exists = (p) => access(p).then(() => true, () => false);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function main() {
  const args = process.argv.slice(2);
  const dryRun = args.includes("--dry-run");
  const force = args.includes("--force");
  const only = (args.find((a) => a.startsWith("--only=")) || "").slice(7);

  await loadDotEnv();
  const pace = Number(process.env.SARVAM_PACE) || DEFAULT_PACE;
  const speakers = {
    hi: resolveSpeaker("hi-IN", process.env.SARVAM_SPEAKER_HI),
    en: resolveSpeaker("en-IN", process.env.SARVAM_SPEAKER_EN)
  };

  const all = meadowVoiceLines();
  const todo = all.filter((l) => !only || l.key.startsWith(only));

  if (dryRun) {
    console.log(`${todo.length} lines (Hindi voice: ${speakers.hi}, English voice: ${speakers.en}, pace ${pace}):`);
    for (const l of todo) console.log(`  ${l.file.padEnd(28)} ${l.text}`);
    return;
  }

  const apiKey = process.env.SARVAM_API_KEY;
  if (!apiKey) {
    console.error("SARVAM_API_KEY is not set. Copy .env.example to .env and add your key from dashboard.sarvam.ai.");
    process.exitCode = 1;
    return;
  }

  await mkdir(outDir, { recursive: true });
  let made = 0;
  let skipped = 0;
  const failed = [];
  for (const l of todo) {
    const out = path.join(outDir, l.file);
    if (!force && (await exists(out))) {
      skipped++;
      continue;
    }
    try {
      const audio = await convertTextToSpeech({
        apiKey,
        text: l.text,
        languageCode: resolveLanguageCode(l.lang),
        speaker: speakers[l.lang],
        pace
      });
      if (sniffAudioMime(audio) !== "audio/mpeg") throw new Error("not an mp3");
      await writeFile(out, audio);
      made++;
      console.log(`  made ${l.file}  (${l.text})`);
      await sleep(250); // stay gentle on the API
    } catch (err) {
      failed.push(l.file);
      console.error(`  failed ${l.file}: ${err.message}`);
      // A refused key fails every line the same way: stop instead of trying them all.
      if (/\((401|403)\)/.test(err.message)) {
        console.error("Sarvam refused the key, so stopping here.");
        break;
      }
    }
  }

  // The manifest lists every clip that exists, so partial runs still work.
  const manifest = {};
  for (const l of all) {
    if (await exists(path.join(outDir, l.file))) manifest[l.key] = l.file;
  }
  await writeFile(path.join(outDir, "manifest.json"), JSON.stringify(manifest, null, 2) + "\n");

  console.log(`\nMade ${made}, kept ${skipped} existing, ${failed.length} failed. Manifest lists ${Object.keys(manifest).length} of ${all.length} lines.`);
  if (failed.length) {
    console.log("Run the same command again to retry the failed ones.");
    process.exitCode = 1;
  } else {
    console.log("Listen in the game, then commit meadow/audio/narrator and push.");
  }
}

main();
