/* =========================================================
   A to Z comes alive (Dec 20, 2026): each friend moves when tapped,
   and says a short, friendly line after its name.

   Moves   one of four (hop, spin, wiggle, squish), a different one on
           every tap, so tapping again always looks new. CSS in style.css
           (.abc-move-*), off with "reduce motion".
   Lines   three short lines per friend, each in Hindi and English with
           the same meaning, said by the phone's own voice after the
           friend's sound and its name (the family's recording, else the
           Bulbul clip). Only voices that work on the phone itself are
           used, so the words never leave it. No clips, no score, no timer.
   Pure data and small helpers, so tests can check them.
   ========================================================= */

/** The moves, in the order they come round. */
export const MOVES = ["hop", "spin", "wiggle", "squish"];
/** The CSS class for each move (style.css). */
export const MOVE_CLASSES = MOVES.map((m) => `abc-move-${m}`);

/** The move for the nth tap on the board (0, 1, 2, ...): never the same twice in a row. */
export function moveFor(tap = 0) {
  const n = Math.max(0, Math.floor(Number(tap) || 0));
  return MOVES[n % MOVES.length];
}

/** One line of each friend's own, with the same meaning in Hindi and English. */
export const FUN_LINES = {
  ant:        { hi: "छोटी सी चींटी!",          en: "A tiny little ant!" },
  buffalo:    { hi: "बड़ी सी भैंस!",            en: "A big, big buffalo!" },
  cow:        { hi: "गाय दूध देती है!",          en: "The cow gives us milk!" },
  dog:        { hi: "भौं भौं! पूँछ हिलाए!",      en: "Woof woof! Wag wag!" },
  elephant:   { hi: "सूँड ऊपर!",               en: "Trunk up high!" },
  fish:       { hi: "मछली तैरे!",              en: "Swim, fish, swim!" },
  goat:       { hi: "में में! बकरी आई!",         en: "Maa maa! Here's the goat!" },
  hen:        { hi: "कुट कुट कुट!",             en: "Cluck cluck cluck!" },
  icecream:   { hi: "ठंडी ठंडी आइसक्रीम!",      en: "Cold, cold ice cream!" },
  jalebi:     { hi: "मीठी मीठी जलेबी!",         en: "Sweet, sweet jalebi!" },
  kitten:     { hi: "म्याऊँ म्याऊँ!",             en: "Meow meow!" },
  lion:       { hi: "शेर राजा आए!",            en: "Here comes King Lion!" },
  monkey:     { hi: "बंदर कूदे!",               en: "Jump, monkey, jump!" },
  nest:       { hi: "घोंसले में अंडे!",          en: "Eggs in the nest!" },
  owl:        { hi: "उल्लू जागे रात को!",        en: "Owls wake up at night!" },
  parrot:     { hi: "मिट्ठू मिट्ठू!",              en: "Mitthu, Mitthu!" },
  quilt:      { hi: "गरम गरम रज़ाई!",           en: "A warm, cosy quilt!" },
  rabbit:     { hi: "खरगोश कूदे!",             en: "Hop, hop, rabbit!" },
  sheep:      { hi: "नरम नरम भेड़!",            en: "Soft, woolly sheep!" },
  tiger:      { hi: "बाघ की धारियाँ!",          en: "The tiger has stripes!" },
  umbrella:   { hi: "बारिश आई, छाता खोलो!",    en: "Rain! Open the umbrella!" },
  van:        { hi: "पों पों गाड़ी!",             en: "Beep beep, van!" },
  watermelon: { hi: "लाल लाल तरबूज़!",          en: "Red, juicy watermelon!" },
  xylophone:  { hi: "टिन टिन टिन!",            en: "Ting ting ting!" },
  yogurt:     { hi: "ठंडा ठंडा दही!",           en: "Cold, yummy yogurt!" },
  zebra:      { hi: "काली सफ़ेद धारियाँ!",       en: "Black and white stripes!" }
};

/**
 * The Hindi name as it is said before "को" ("कुत्ते को", not "कुत्ता को"),
 * for the names that change there.
 */
export const HI_BEFORE_KO = { dog: "कुत्ते", parrot: "तोते", nest: "घोंसले", umbrella: "छाते" };

/** Things you don't wave to get a line of their own in place of the wave. */
export const WAVE_LINES = {
  icecream:   { hi: "मज़ेदार आइसक्रीम!",  en: "Yummy ice cream!" },
  jalebi:     { hi: "गोल गोल जलेबी!",     en: "Round and round jalebi!" },
  yogurt:     { hi: "मज़ेदार दही!",        en: "Yummy yogurt!" },
  watermelon: { hi: "गोल मटोल तरबूज़!",    en: "A big, round watermelon!" },
  quilt:      { hi: "रज़ाई ओढ़ लो!",        en: "Snuggle in the quilt!" },
  umbrella:   { hi: "छाते के नीचे आओ!",    en: "Come under the umbrella!" },
  xylophone:  { hi: "चलो बजाएँ!",         en: "Let's play a tune!" },
  nest:       { hi: "चिड़िया का घर!",      en: "A home for birds!" }
};

/** Lines stay short: a toddler hears the whole thing before the next tap. */
export const MAX_LINE_CHARS = 32;

/** Three lines per friend: hello, its own line, and a wave (or, for a thing, one more line). */
export function friendLines(item) {
  if (!item || !item.id) return [];
  const fun = FUN_LINES[item.id];
  const lines = [
    { hi: `${item.hi}! नमस्ते!`, en: `${item.en} says hello!` },
    fun,
    WAVE_LINES[item.id] || { hi: `${HI_BEFORE_KO[item.id] || item.hi} को हाथ हिलाओ!`, en: `Wave to the ${item.en.toLowerCase()}!` }
  ];
  return lines.filter(Boolean);
}

/** The line for a friend's nth tap (0, 1, 2, ...), going round its lines. */
export function friendLine(item, count = 0) {
  const lines = friendLines(item);
  if (!lines.length) return null;
  const n = Math.max(0, Math.floor(Number(count) || 0));
  return lines[n % lines.length];
}

/**
 * Which language a friend's line is in, by the family's Meadow Day pick:
 * "hi" Hindi, "en" English, "both" Hindi one tap and English the next.
 * A phone with no Hindi voice says it in English, so a child never hears
 * Hindi read out by an English voice.
 */
export function lineLanguage(mode, count = 0, hindiOk = true) {
  if (!hindiOk || mode === "en") return "en";
  if (mode === "hi") return "hi";
  return Math.max(0, Math.floor(Number(count) || 0)) % 2 === 0 ? "hi" : "en";
}

const langOf = (v) => String((v && v.lang) || "").toLowerCase().replace("_", "-");

/**
 * Only voices that work on the phone itself. An online voice (like
 * Chrome's "Google हिन्दी" on a computer) sends the words to a server,
 * so a friend never uses one: no voice on the phone, no line.
 */
export function onPhoneVoices(voices) {
  return (voices || []).filter((v) => v && v.localService !== false);
}

/** Does this phone have its own Hindi voice? */
export function hasHindiVoice(voices) {
  return onPhoneVoices(voices).some((v) => langOf(v).startsWith("hi"));
}

/**
 * The phone's own voice for a line: the family's pick (Meadow Day
 * settings) when it is on the phone and fits, else Indian English before
 * other English. Null when the phone has none: then the friend just moves.
 */
export function pickFriendVoice(voices, lang, preferredId) {
  const list = onPhoneVoices(voices);
  const fitsLang = lang === "hi" ? (v) => langOf(v).startsWith("hi") : (v) => langOf(v).startsWith("en");
  if (preferredId) {
    const chosen = list.find((v) => (v.voiceURI === preferredId || v.name === preferredId) && fitsLang(v));
    if (chosen) return chosen;
  }
  const fits = lang === "hi" ? [fitsLang] : [(v) => langOf(v) === "en-in", fitsLang];
  for (const ok of fits) {
    const v = list.find(ok);
    if (v) return v;
  }
  return null;
}

/** A friendly, slightly bright voice, a little slower than normal talk. */
export const FRIEND_VOICE_RATE = 0.95;
export const FRIEND_VOICE_PITCH = 1.15;
/** A short breath between the name and the friend's line. */
export const LINE_GAP_MS = 250;
/** If a phone never says a line has ended, stop waiting after this. */
export function lineTimeoutMs(text) {
  return 1200 + String(text || "").length * 110;
}
