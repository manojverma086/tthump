/* =========================================================
   Meadow Day: the narrator lines to record with Sarvam Bulbul.
   Pure data, no network. Used by scripts/make-meadow-voices.mjs
   and by tests.

   Hindi lines are written in Devanagari (HINDI_SPEECH in data.mjs) so
   Bulbul pronounces them naturally; the phone's own voice reads the same
   Devanagari, and the game still shows the Roman spelling on screen.
   Lines that include the child's name are recorded without it, and
   the game only uses those clips when no name is set, so a child's
   name is never sent to any service.
   ========================================================= */

import { ANIMALS, ANIMAL_SAYS, COPY_MOVES, FOODS, PHRASES, HINDI_SPEECH } from "../meadow/js/data.mjs";
import { fillName } from "../meadow/js/logic.mjs";

/** File name for a line key, e.g. "animal:cow:hi" -> "animal-cow-hi.mp3". */
export function clipFileName(key) {
  return key.replace(/:/g, "-") + ".mp3";
}

/**
 * Every line to record: { key, lang, text, file }.
 * Animal calls (moo, woof...) are not narrator lines: each animal makes its
 * own sound (a bundled clip or a call made in code, see meadow/js/sounds.mjs),
 * so the narrator never says "Moo moo!" for it.
 */
export function meadowVoiceLines() {
  const lines = [];
  const add = (key, lang, text) => lines.push({ key, lang, text, file: clipFileName(key) });

  for (const a of ANIMALS) {
    add(`animal:${a.id}:hi`, "hi", HINDI_SPEECH.animal[a.id] || a.hi);
    add(`animal:${a.id}:en`, "en", a.en);
    add(`says:${a.id}:hi`, "hi", HINDI_SPEECH.says[a.id]);
    add(`says:${a.id}:en`, "en", ANIMAL_SAYS[a.id].en);
  }
  for (const a of ANIMALS) {
    add(`copy:${a.id}:hi`, "hi", HINDI_SPEECH.copy[a.id]);
    add(`copy:${a.id}:en`, "en", COPY_MOVES[a.id].en);
  }
  for (const f of FOODS) {
    add(`food:${f.id}:hi`, "hi", HINDI_SPEECH.food[f.id] || f.hi);
    add(`food:${f.id}:en`, "en", f.en);
  }
  for (const [k, p] of Object.entries(PHRASES)) {
    add(`phrase:${k}:hi`, "hi", fillName(HINDI_SPEECH.phrase[k] || p.hi, ""));
    add(`phrase:${k}:en`, "en", fillName(p.en, ""));
  }
  return lines;
}
