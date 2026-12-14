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
export const DEFAULT_MINUTES = 15;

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

/** `sound` reuses the main site's bundled clips (Pixabay, royalty-free);
 *  paths are relative to meadow/index.html. Animals without a clip use a
 *  family recording of the call if there is one, else the narrator says it. */
export const ANIMALS = [
  { id: "cow",      emoji: "🐄", hi: "Gaay",   en: "Cow",      call: "Moo moo!",       sound: null,                       food: "grass" },
  { id: "dog",      emoji: "🐕", hi: "Kutta",  en: "Dog",      call: "Bhow bhow!",     sound: "../sounds/d-dog.mp3",      food: "bone" },
  { id: "cat",      emoji: "🐈", hi: "Billi",  en: "Cat",      call: "Meow meow!",     sound: "../sounds/c-cat.mp3",      food: "milk" },
  // No reliable crow emoji on older phones, so a bird drawn dark in CSS.
  { id: "crow",     emoji: "🐦", hi: "Kauva",  en: "Crow",     call: "Kaa kaa!",       sound: null,                       food: "rice", tint: "dark" },
  { id: "parrot",   emoji: "🦜", hi: "Tota",   en: "Parrot",   call: "Mitthu mitthu!", sound: null,                       food: "apple" },
  { id: "monkey",   emoji: "🐒", hi: "Bandar", en: "Monkey",   call: "Oo oo aa aa!",   sound: "../sounds/m-monkey.mp3",   food: "banana" },
  { id: "elephant", emoji: "🐘", hi: "Haathi", en: "Elephant", call: "Paaoo!",         sound: "../sounds/e-elephant.mp3", food: "watermelon" },
  { id: "hen",      emoji: "🐔", hi: "Murgi",  en: "Hen",      call: "Kuk kuk kuk!",   sound: null,                       food: "corn" }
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
  goodnight: { hi: "Shubh ratri {name}!",  en: "Good night {name}!" }
};

/** Labels for the grown-ups panel (shown to adults only). */
export const PHRASE_LABELS = {
  who: "Who is hiding?",
  found: "Found you!",
  hungry: "I'm hungry!",
  yum: "Yum yum!",
  praise: "Well done (with name)",
  sunset: "Sunset",
  goodnight: "Good night (with name)"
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
    keys.push(`animal:${a.id}:hi`, `animal:${a.id}:en`, `call:${a.id}`, `says:${a.id}:hi`, `says:${a.id}:en`);
  }
  for (const f of FOODS) {
    keys.push(`food:${f.id}:hi`, `food:${f.id}:en`);
  }
  for (const p of Object.keys(PHRASES)) {
    keys.push(`phrase:${p}:hi`, `phrase:${p}:en`);
  }
  return keys;
}
