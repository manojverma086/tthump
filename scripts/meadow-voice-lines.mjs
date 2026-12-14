/* =========================================================
   Meadow Day: the narrator lines to record with Sarvam Bulbul.
   Pure data, no network. Used by scripts/make-meadow-voices.mjs
   and by tests.

   Hindi lines are written in Devanagari so Bulbul pronounces them
   naturally; the game still shows the Roman spelling on screen.
   Lines that include the child's name are recorded without it, and
   the game only uses those clips when no name is set, so a child's
   name is never sent to any service.
   ========================================================= */

import { ANIMALS, FOODS, PHRASES } from "../meadow/js/data.mjs";
import { fillName } from "../meadow/js/logic.mjs";

const ANIMAL_HI = {
  cow: "गाय",
  dog: "कुत्ता",
  cat: "बिल्ली",
  crow: "कौआ",
  parrot: "तोता",
  monkey: "बंदर",
  elephant: "हाथी",
  hen: "मुर्गी"
};

const FOOD_HI = {
  grass: "घास",
  bone: "हड्डी",
  milk: "दूध",
  rice: "चावल",
  apple: "सेब",
  banana: "केला",
  watermelon: "तरबूज़",
  corn: "भुट्टा"
};

const PHRASE_HI = {
  who: "कौन छुपा है?",
  found: "मिल गया!",
  hungry: "मुझे भूख लगी है!",
  yum: "यम यम! मज़ा आ गया!",
  praise: "शाबाश!",
  sunset: "सूरज सो रहा है। सब जानवर सो रहे हैं।",
  goodnight: "शुभ रात्रि!"
};

/** File name for a line key, e.g. "animal:cow:hi" -> "animal-cow-hi.mp3". */
export function clipFileName(key) {
  return key.replace(/:/g, "-") + ".mp3";
}

/**
 * Every line to record: { key, lang, text, file }.
 * Animal calls are only included for animals without a real recorded sound,
 * so the bundled dog, cat, monkey and elephant sounds stay.
 */
export function meadowVoiceLines() {
  const lines = [];
  const add = (key, lang, text) => lines.push({ key, lang, text, file: clipFileName(key) });

  for (const a of ANIMALS) {
    add(`animal:${a.id}:hi`, "hi", ANIMAL_HI[a.id] || a.hi);
    add(`animal:${a.id}:en`, "en", a.en);
    if (!a.sound) add(`call:${a.id}`, "en", a.call);
  }
  for (const f of FOODS) {
    add(`food:${f.id}:hi`, "hi", FOOD_HI[f.id] || f.hi);
    add(`food:${f.id}:en`, "en", f.en);
  }
  for (const [k, p] of Object.entries(PHRASES)) {
    add(`phrase:${k}:hi`, "hi", PHRASE_HI[k] || fillName(p.hi, ""));
    add(`phrase:${k}:en`, "en", fillName(p.en, ""));
  }
  return lines;
}
