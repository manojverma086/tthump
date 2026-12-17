/* =========================================================
   Meadow Day — content
   8 everyday animals a child in India meets first, each with a
   Hindi name, an English name, its call and its favourite food.
   Pure data: no DOM, so tests can import it under Node.
   ========================================================= */

/** Languages the grown-up can pick. "both" = Hindi first, then English. */
export const LANGUAGE_MODES = ["hi", "en", "both"];

/** Play-time choices in minutes. The timer is always on. */
export const SESSION_MINUTES = [5, 10, 15, 20, 30];
/** 10 minutes: most 2-year-olds stay with one game for 5 to 10, so the sunset comes before they tire. */
export const DEFAULT_MINUTES = 10;

/** Each animal's favourite food, for Feed the Friends. */
export const FOODS = [
  { id: "grass",      emoji: "🌿", hi: "Ghaas",   en: "Grass" },
  { id: "bone",       emoji: "🦴", hi: "Haddi",   en: "Bone" },
  { id: "milk",       emoji: "🥛", hi: "Doodh",   en: "Milk" },
  { id: "rice",       emoji: "🍚", hi: "Chawal",  en: "Rice" },
  { id: "apple",      emoji: "🍎", hi: "Seb",     en: "Apple" },
  { id: "banana",     emoji: "🍌", hi: "Kela",    en: "Banana" },
  { id: "watermelon", emoji: "🍉", hi: "Tarbooz", en: "Watermelon" },
  { id: "corn",       emoji: "🌽", hi: "Bhutta",  en: "Corn" }
];

/** `sound` is a real recorded call; paths are relative to meadow/index.html.
 *  Cow, crow, parrot and hen are CC0 (public domain) BigSoundBank recordings in
 *  audio/animals/; dog, cat, monkey and elephant reuse the main site's clips.
 *  Sources and licences are in docs/MEADOW_DAY.md. A family recording of the
 *  call comes first; if a clip can't load, the call made in code plays
 *  (ANIMAL_CALLS in sounds.mjs). `call` is the word for the grown-ups panel. */
export const ANIMALS = [
  { id: "cow",      emoji: "🐄", hi: "Gaay",   en: "Cow",      call: "Moo moo!",       sound: "audio/animals/cow.mp3",    food: "grass" },
  { id: "dog",      emoji: "🐕", hi: "Kutta",  en: "Dog",      call: "Bhow bhow!",     sound: "../sounds/d-dog.mp3",      food: "bone" },
  { id: "cat",      emoji: "🐈", hi: "Billi",  en: "Cat",      call: "Meow meow!",     sound: "../sounds/c-cat.mp3",      food: "milk" },
  // No reliable crow emoji on older phones, so a bird drawn dark in CSS.
  { id: "crow",     emoji: "🐦", hi: "Kauva",  en: "Crow",     call: "Kaa kaa!",       sound: "audio/animals/crow.mp3",   food: "rice", tint: "dark" },
  { id: "parrot",   emoji: "🦜", hi: "Tota",   en: "Parrot",   call: "Mitthu mitthu!", sound: "audio/animals/parrot.mp3", food: "apple" },
  { id: "monkey",   emoji: "🐒", hi: "Bandar", en: "Monkey",   call: "Oo oo aa aa!",   sound: "../sounds/m-monkey.mp3",   food: "banana" },
  { id: "elephant", emoji: "🐘", hi: "Haathi", en: "Elephant", call: "Paaoo!",         sound: "../sounds/e-elephant.mp3", food: "watermelon" },
  { id: "hen",      emoji: "🐔", hi: "Murgi",  en: "Hen",      call: "Kuk kuk kuk!",   sound: "audio/animals/hen.mp3",    food: "corn" }
];

/**
 * One warm narrator line per animal, said when a found animal is tapped
 * again. Short "X says Y" words a 2-year-old hears every day, so the
 * grown-up can join in ("Moo moo!"). Roman Hindi here for the screen and
 * the phone's voice; the Devanagari for Bulbul is in scripts/meadow-voice-lines.mjs.
 */
export const ANIMAL_SAYS = {
  cow:      { hi: "Gaay kehti hai, moo moo!", en: "The cow says moo moo!" },
  dog:      { hi: "Kutta kehta hai, bhow bhow!", en: "The dog says woof woof!" },
  cat:      { hi: "Billi kehti hai, meow meow!", en: "The cat says meow meow!" },
  crow:     { hi: "Kauva kehta hai, kaanv kaanv!", en: "The crow says caw caw!" },
  parrot:   { hi: "Tota kehta hai, mitthu mitthu!", en: "The parrot says mitthu mitthu!" },
  monkey:   { hi: "Bandar kehta hai, oo oo aa aa!", en: "The monkey says oo oo aa aa!" },
  elephant: { hi: "Haathi kehta hai, paaoo!", en: "The elephant says paaoo!" },
  hen:      { hi: "Murgi kehti hai, kuk kuk kuk!", en: "The hen says cluck cluck!" }
};

/**
 * Copy me moves: now and then a found friend does a big move and invites
 * the child (and the grown-up) to copy it. One whole-body move per animal
 * that a 2-year-old can do. `move` names the friend's own animation
 * (characters.css, .copy-<move>). Nothing checks whether the child did it.
 */
export const COPY_MOVES = {
  cow:      { move: "shake",   hi: "Gaay ki tarah sar hilao!",       en: "Shake your head like the cow!" },
  dog:      { move: "wag",     hi: "Kutte ki tarah poonch hilao!",   en: "Wag your tail like the dog!" },
  cat:      { move: "stretch", hi: "Billi ki tarah angdaai lo!",     en: "Stretch like the cat!" },
  crow:     { move: "hop",     hi: "Kauve ki tarah phudko!",         en: "Hop like the crow!" },
  parrot:   { move: "flap",    hi: "Tote ki tarah pankh phadphadao!", en: "Flap your wings like the parrot!" },
  monkey:   { move: "jump",    hi: "Bandar ki tarah koodo!",         en: "Jump like the monkey!" },
  elephant: { move: "stomp",   hi: "Haathi ki tarah dhamm dhamm!",   en: "Stomp like the elephant!" },
  hen:      { move: "peck",    hi: "Murgi ki tarah daana chugo!",    en: "Peck like the hen!" }
};

/**
 * What the narrator *speaks* in Hindi, in Devanagari. A Hindi voice
 * (Lekha on iPhone, Google's on Android, Bulbul clips) reads Devanagari
 * naturally but stumbles over Roman spellings like "Seb" or "Gaay", so the
 * screen shows the Roman words and the voice gets these.
 * {name} is the child's name and is dropped when none is set.
 */
export const HINDI_SPEECH = {
  animal: {
    cow: "गाय",
    dog: "कुत्ता",
    cat: "बिल्ली",
    crow: "कौआ",
    parrot: "तोता",
    monkey: "बंदर",
    elephant: "हाथी",
    hen: "मुर्गी"
  },
  // "X says Y": one warm line per animal (see ANIMAL_SAYS above).
  says: {
    cow: "गाय कहती है, मू मू!",
    dog: "कुत्ता कहता है, भौं भौं!",
    cat: "बिल्ली कहती है, म्याऊँ म्याऊँ!",
    crow: "कौआ कहता है, काँव काँव!",
    parrot: "तोता कहता है, मिट्ठू मिट्ठू!",
    monkey: "बंदर कहता है, ऊ ऊ आ आ!",
    elephant: "हाथी कहता है, पाऊँ!",
    hen: "मुर्गी कहती है, कुक कुक कुक!"
  },
  // Copy me moves (see COPY_MOVES above).
  copy: {
    cow: "गाय की तरह सिर हिलाओ!",
    dog: "कुत्ते की तरह पूँछ हिलाओ!",
    cat: "बिल्ली की तरह अंगड़ाई लो!",
    crow: "कौवे की तरह फुदको!",
    parrot: "तोते की तरह पंख फड़फड़ाओ!",
    monkey: "बंदर की तरह कूदो!",
    elephant: "हाथी की तरह धम्म धम्म!",
    hen: "मुर्गी की तरह दाना चुगो!"
  },
  food: {
    grass: "घास",
    bone: "हड्डी",
    milk: "दूध",
    rice: "चावल",
    apple: "सेब",
    banana: "केला",
    watermelon: "तरबूज़",
    corn: "भुट्टा"
  },
  phrase: {
    who: "कौन छुपा है?",
    found: "मिल गया!",
    hungry: "मुझे भूख लगी है!",
    yum: "यम यम! मज़ा आ गया!",
    praise: "शाबाश {name}!",
    sunset: "सूरज सो रहा है। सब जानवर सो रहे हैं।",
    goodnight: "शुभ रात्रि {name}!",
    byebye: "बाय बाय {name}, फिर मिलेंगे!",
    rain: "बारिश आई!",
    rainbow: "देखो, इंद्रधनुष!"
  }
};

/** Places an animal can hide in Peekaboo Meadow. */
export const HIDING_SPOTS = [
  { id: "tree",      emoji: "🌳", hi: "Ped",     en: "Tree" },
  { id: "hay",       emoji: "🌾", hi: "Ghaas",   en: "Haystack" },
  { id: "house",     emoji: "🏡", hi: "Ghar",    en: "House" },
  { id: "flower",    emoji: "🌻", hi: "Phool",   en: "Flower" },
  { id: "bush",      emoji: "🌲", hi: "Jhaadi",  en: "Bush" }
];

/**
 * Spoken lines. {name} is the child's name and is dropped cleanly when
 * no name is set. A grown-up can record any line in parent mode; the
 * recording then replaces the narrator for that line and language.
 */
export const PHRASES = {
  who:       { hi: "Kaun chhupa hai?",     en: "Who is hiding?" },
  found:     { hi: "Mil gaya!",            en: "Found you!" },
  hungry:    { hi: "Mujhe bhookh lagi hai!", en: "I'm hungry!" },
  yum:       { hi: "Yum yum! Mazaa aa gaya!", en: "Yum yum! So tasty!" },
  praise:    { hi: "Shabaash {name}!",     en: "Well done {name}!" },
  sunset:    { hi: "Suraj so raha hai. Sab janwar so rahe hain.", en: "The sun is going to sleep. All the animals are sleepy." },
  goodnight: { hi: "Shubh ratri {name}!",  en: "Good night {name}!" },
  // The daytime ending: "good night" at 11 in the morning sounded wrong.
  byebye:    { hi: "Bye bye {name}, phir milenge!", en: "Bye bye {name}, see you soon!" },
  // Rain and rainbow: three taps on a cloud bring a shower, then a rainbow.
  rain:      { hi: "Baarish aayi!",        en: "Here comes the rain!" },
  rainbow:   { hi: "Dekho, indradhanush!", en: "Look, a rainbow!" }
};

/** Labels for the grown-ups panel (shown to adults only). */
export const PHRASE_LABELS = {
  who: "Who is hiding?",
  found: "Found you!",
  hungry: "I'm hungry!",
  yum: "Yum yum!",
  praise: "Well done (with name)",
  sunset: "Sunset",
  goodnight: "Good night (with name)",
  byebye: "Bye bye, daytime ending (with name)",
  rain: "Here comes the rain!",
  rainbow: "Look, a rainbow!"
};

export const animalById = Object.fromEntries(ANIMALS.map((a) => [a.id, a]));
export const foodById = Object.fromEntries(FOODS.map((f) => [f.id, f]));

/**
 * Every line a family member can record, as storage keys.
 *   animal:<id>:hi / animal:<id>:en  — the animal's name
 *   call:<id>                        — the animal's sound (any language)
 *   says:<id>:hi / says:<id>:en      — its narrator line ("The cow says moo moo!")
 *   food:<id>:hi / food:<id>:en      — a food's name
 *   phrase:<key>:hi / phrase:<key>:en
 */
export function recordableKeys() {
  const keys = [];
  for (const a of ANIMALS) {
    keys.push(`animal:${a.id}:hi`, `animal:${a.id}:en`, `call:${a.id}`, `says:${a.id}:hi`, `says:${a.id}:en`, `copy:${a.id}:hi`, `copy:${a.id}:en`);
  }
  for (const f of FOODS) {
    keys.push(`food:${f.id}:hi`, `food:${f.id}:en`);
  }
  for (const p of Object.keys(PHRASES)) {
    keys.push(`phrase:${p}:hi`, `phrase:${p}:en`);
  }
  return keys;
}
