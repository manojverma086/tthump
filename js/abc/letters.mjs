/* =========================================================
   A to Z: one friend per letter that an Indian toddler of 2 to 3
   already knows, from the yard, the street, the zoo book or the
   kitchen, with its Hindi name beside the English one.
   An animal wherever one fits; a familiar thing (ice cream, jalebi,
   umbrella) where no animal does. Pure data, so tests can check it.

   art     where the picture comes from:
             { ch: id }    a Meadow Day animal (meadow/js/characters.mjs)
             { prop: id }  a rhyme picture (rhymes/js/props.mjs)
             { abc: id }   drawn for this board (js/abc/art.mjs)
   sound   how it sounds:
             { clip: url }   a CC0 recording already in the site (see docs)
             { meadow: id }  a Meadow Day call made in code
             { abc: id }     a call made in code for this board (js/abc/sounds.mjs)
   enHi    the English word written in Devanagari, for the Hindi voice:
           "सी फ़ॉर काउ, गाय!"
   ========================================================= */

export const LETTERS = [
  { letter: "A", id: "ant",        en: "Ant",        hi: "चींटी",     hiLatin: "Cheenti",   enHi: "ऐंट",        art: { abc: "ant" },        sound: { abc: "ant" } },
  { letter: "B", id: "buffalo",    en: "Buffalo",    hi: "भैंस",       hiLatin: "Bhains",    enHi: "बफ़ेलो",      art: { abc: "buffalo" },    sound: { abc: "buffalo" } },
  { letter: "C", id: "cow",        en: "Cow",        hi: "गाय",        hiLatin: "Gaay",      enHi: "काउ",        art: { ch: "cow" },         sound: { clip: "meadow/audio/animals/cow.mp3" } },
  { letter: "D", id: "dog",        en: "Dog",        hi: "कुत्ता",      hiLatin: "Kutta",     enHi: "डॉग",        art: { ch: "dog" },         sound: { meadow: "dog" } },
  { letter: "E", id: "elephant",   en: "Elephant",   hi: "हाथी",       hiLatin: "Haathi",    enHi: "एलिफ़ेंट",     art: { ch: "elephant" },    sound: { meadow: "elephant" } },
  { letter: "F", id: "fish",       en: "Fish",       hi: "मछली",       hiLatin: "Machhli",   enHi: "फ़िश",        art: { prop: "fish" },      sound: { abc: "fish" } },
  { letter: "G", id: "goat",       en: "Goat",       hi: "बकरी",       hiLatin: "Bakri",     enHi: "गोट",        art: { abc: "goat" },       sound: { abc: "goat" } },
  { letter: "H", id: "hen",        en: "Hen",        hi: "मुर्गी",       hiLatin: "Murgi",     enHi: "हेन",        art: { ch: "hen" },         sound: { clip: "meadow/audio/animals/hen.mp3" } },
  { letter: "I", id: "icecream",   en: "Ice cream",  hi: "आइसक्रीम",   hiLatin: "Ice cream", enHi: "आइसक्रीम",   art: { abc: "icecream" },   sound: { abc: "icecream" } },
  { letter: "J", id: "jalebi",     en: "Jalebi",     hi: "जलेबी",       hiLatin: "Jalebi",    enHi: "जलेबी",      art: { abc: "jalebi" },     sound: { abc: "jalebi" } },
  { letter: "K", id: "kitten",     en: "Kitten",     hi: "बिल्ली",       hiLatin: "Billi",     enHi: "किटन",       art: { ch: "cat" },         sound: { meadow: "cat" } },
  { letter: "L", id: "lion",       en: "Lion",       hi: "शेर",         hiLatin: "Sher",      enHi: "लायन",       art: { abc: "lion" },       sound: { abc: "lion" } },
  { letter: "M", id: "monkey",     en: "Monkey",     hi: "बंदर",        hiLatin: "Bandar",    enHi: "मंकी",        art: { ch: "monkey" },      sound: { meadow: "monkey" } },
  { letter: "N", id: "nest",       en: "Nest",       hi: "घोंसला",      hiLatin: "Ghonsla",   enHi: "नेस्ट",        art: { abc: "nest" },       sound: { abc: "nest" } },
  { letter: "O", id: "owl",        en: "Owl",        hi: "उल्लू",        hiLatin: "Ullu",      enHi: "आउल",        art: { abc: "owl" },        sound: { abc: "owl" } },
  { letter: "P", id: "parrot",     en: "Parrot",     hi: "तोता",        hiLatin: "Tota",      enHi: "पैरट",        art: { ch: "parrot" },      sound: { clip: "meadow/audio/animals/parrot.mp3" } },
  { letter: "Q", id: "quilt",      en: "Quilt",      hi: "रज़ाई",        hiLatin: "Razaai",    enHi: "क्विल्ट",      art: { abc: "quilt" },      sound: { abc: "quilt" } },
  { letter: "R", id: "rabbit",     en: "Rabbit",     hi: "खरगोश",      hiLatin: "Khargosh",  enHi: "रैबिट",       art: { abc: "rabbit" },     sound: { abc: "rabbit" } },
  { letter: "S", id: "sheep",      en: "Sheep",      hi: "भेड़",         hiLatin: "Bhed",      enHi: "शीप",        art: { prop: "sheep" },     sound: { abc: "sheep" } },
  { letter: "T", id: "tiger",      en: "Tiger",      hi: "बाघ",         hiLatin: "Baagh",     enHi: "टाइगर",      art: { abc: "tiger" },      sound: { abc: "tiger" } },
  { letter: "U", id: "umbrella",   en: "Umbrella",   hi: "छाता",        hiLatin: "Chhaata",   enHi: "अम्ब्रेला",     art: { abc: "umbrella" },   sound: { abc: "umbrella" } },
  { letter: "V", id: "van",        en: "Van",        hi: "गाड़ी",        hiLatin: "Gaadi",     enHi: "वैन",         art: { abc: "van" },        sound: { abc: "van" } },
  { letter: "W", id: "watermelon", en: "Watermelon", hi: "तरबूज़",       hiLatin: "Tarbooz",   enHi: "वॉटरमेलन",   art: { abc: "watermelon" }, sound: { abc: "watermelon" } },
  { letter: "X", id: "xylophone",  en: "Xylophone",  hi: "ज़ाइलोफ़ोन",    hiLatin: "Xylophone", enHi: "ज़ाइलोफ़ोन",   art: { abc: "xylophone" },  sound: { abc: "xylophone" } },
  { letter: "Y", id: "yogurt",     en: "Yogurt",     hi: "दही",         hiLatin: "Dahi",      enHi: "योगर्ट",       art: { abc: "yogurt" },     sound: { abc: "yogurt" } },
  { letter: "Z", id: "zebra",      en: "Zebra",      hi: "ज़ेबरा",       hiLatin: "Zebra",     enHi: "ज़ेबरा",       art: { abc: "zebra" },      sound: { abc: "zebra" } }
];

/** How a Hindi voice says each English letter's name. */
export const HINDI_LETTER = {
  A: "ए", B: "बी", C: "सी", D: "डी", E: "ई", F: "एफ़", G: "जी", H: "एच", I: "आई",
  J: "जे", K: "के", L: "एल", M: "एम", N: "एन", O: "ओ", P: "पी", Q: "क्यू", R: "आर",
  S: "एस", T: "टी", U: "यू", V: "वी", W: "डब्ल्यू", X: "एक्स", Y: "वाई", Z: "ज़ेड"
};

/** The friend for a letter (any case), or null. */
export function letterFor(letter) {
  const L = String(letter || "").toUpperCase();
  return LETTERS.find((x) => x.letter === L) || null;
}

/** What the speech bubble says. */
export function bubbleText(item) {
  return `${item.letter} is for ${item.en}!`;
}

/**
 * The lines the narrator says after the friend's sound (a shipped Bulbul
 * clip, else the phone's voice), one language at a time, by the family's
 * Meadow Day language pick. Each has a key for its clip:
 *   en   → "C for Cow!"
 *   hi   → "सी फ़ॉर काउ, गाय!"
 *   both → "C for Cow!" then "गाय!"
 */
export function spokenLines(item, mode = "both") {
  const en = { key: `abc:${item.id}:en`, lang: "en", text: `${item.letter} for ${item.en}!` };
  const sameWord = item.enHi === item.hi;
  const hiFull = { key: `abc:${item.id}:hi`, lang: "hi", text: sameWord ? `${HINDI_LETTER[item.letter]} फ़ॉर ${item.hi}!` : `${HINDI_LETTER[item.letter]} फ़ॉर ${item.enHi}, ${item.hi}!` };
  if (mode === "en") return [en];
  if (mode === "hi") return [hiFull];
  return sameWord ? [en] : [en, { key: `abc:${item.id}:hiname`, lang: "hi", text: `${item.hi}!` }];
}

/** Where the shipped Bulbul clips for the board live (next to index.html). */
export const ABC_CLIP_DIR = "audio/narrator/abc/";

/**
 * The shipped Bulbul clip for a line, from audio/narrator/abc/manifest.json,
 * or null (then the phone's voice says it). Only plain file names count.
 */
export function abcClipUrl(manifest, key) {
  if (!manifest || typeof manifest !== "object" || !key) return null;
  const file = manifest[key];
  if (typeof file !== "string" || !/^[a-z0-9][a-z0-9._-]{0,80}\.mp3$/i.test(file)) return null;
  return ABC_CLIP_DIR + file;
}

/**
 * The same lines, each with the family recordings that can stand in for
 * the phone voice, best first (Meadow Day's own recording of the name
 * where the friend lives in the meadow). `has(key)` says what is recorded.
 *   en line → abc:<id>:en ("C for Cow!")
 *   hi line → abc:<id>:hi, else Meadow Day's animal:<ch>:hi ("गाय")
 * Only keys that are recorded are kept, so a line with none is spoken.
 */
export function voiceLines(item, mode = "both", has = () => false) {
  return spokenLines(item, mode).map((line) => {
    const keys = [`abc:${item.id}:${line.lang}`];
    if (line.lang === "hi" && item.art && item.art.ch) keys.push(`animal:${item.art.ch}:hi`);
    return { ...line, clips: keys.filter((k) => has(k)) };
  });
}

/** The rows a grown-up can record for A to Z: per letter, the English line and the Hindi name. */
export function recordRows() {
  return LETTERS.flatMap((item) => [
    { key: `abc:${item.id}:en`, letter: item.letter, lang: "en", label: `${item.letter} for ${item.en}!` },
    { key: `abc:${item.id}:hi`, letter: item.letter, lang: "hi", label: item.hi }
  ]);
}
