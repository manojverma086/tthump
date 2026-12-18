/* =========================================================
   A to Z and Rhymes: the narrator lines to record with Sarvam Bulbul.
   Pure data, no network. Used by scripts/make-meadow-voices.mjs and
   by tests.

   A to Z: every line the board can say (js/abc/letters.mjs
   spokenLines), in every language mode, each once.
   Rhymes: the lines of the Hindi and English rhymes that have no
   recording of their own, so the phone's voice used to read them.
   Rhymes left out of the page (LEFT_OUT) are never recorded.
   ========================================================= */

import { readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { LETTERS, spokenLines } from "../js/abc/letters.mjs";
import { LEFT_OUT, rhymeLineKey } from "../rhymes/js/logic.mjs";
import { clipFileName } from "./meadow-voice-lines.mjs";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

/** Every A to Z line to record: { key, lang, text, file }. */
export function abcVoiceLines() {
  const seen = new Map();
  for (const item of LETTERS) {
    for (const mode of ["en", "hi", "both"]) {
      for (const l of spokenLines(item, mode)) {
        if (!seen.has(l.key)) seen.set(l.key, { key: l.key, lang: l.lang, text: l.text, file: clipFileName(l.key) });
      }
    }
  }
  return [...seen.values()];
}

/** The rhyme packs as shipped (stories/hi.json, stories/en.json). */
export function loadRhymePacks() {
  const read = (f) => JSON.parse(readFileSync(path.join(root, f), "utf8")).rhymes || [];
  return { hi: read("stories/hi.json"), en: read("stories/en.json") };
}

/** Every line of the rhymes that have no recording: { key, lang, text, file }. */
export function rhymeVoiceLines(packs = loadRhymePacks()) {
  const lines = [];
  for (const [lang, list] of Object.entries(packs)) {
    for (const r of list) {
      if (!r || r.audio || LEFT_OUT.has(r.id) || !Array.isArray(r.segments)) continue;
      r.segments.forEach((s, i) => {
        const text = String(s.text || "").trim();
        if (!text) return;
        const key = rhymeLineKey(r.id, i, lang);
        lines.push({ key, lang, text, file: clipFileName(key) });
      });
    }
  }
  return lines;
}
