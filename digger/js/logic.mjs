/* =========================================================
   Digger yard (खुदाई वाली गाड़ी): the rules, as pure data and functions
   Manoj said "Build all three" (Dec 20) to the team's top ideas; this is
   the third, a new scene of its own.

   How the yard works:
     - Each tap on the digger (or on the sand pile) is one scoop: the arm
       swings down, fills its bucket with sand and tips it into the truck.
       The scoops are counted out loud: "एक, दो, तीन!" / "One, two, three!".
     - Three scoops fill the truck. It honks and drives off to the
       building site, then comes back empty.
     - Each load builds a little more of a house for the animals: first
       the floor, then the walls, then the roof. With the roof on, three
       Meadow Day friends look out of the windows: the animals' house is
       ready. The next load starts a new house, in a new colour.
     - The truck honks and the mixer spins when tapped, any time.
     - Nothing is ever wrong: a tap while the arm is busy or the truck is
       away only makes the digger give a happy little bounce.
   No timers on screen, no scores, no failure sounds. No DOM and no audio
   here, so tests can check it all. Nothing leaves the phone.
   ========================================================= */

/** Scoops that fill the truck. */
export const SCOOPS_PER_LOAD = 3;
/** Loads that build one house: the floor, the walls, the roof. */
export const LOADS_PER_HOUSE = 3;

/** How long one scoop takes, from the tap to the sand landing in the truck and the arm back up. */
export const SCOOP_MS = 1700;
/** When, in a scoop, the sand lands in the truck (the count is said then). */
export const SAND_LANDS_MS = 1150;
/** The full truck waits a moment for its honk, then drives off ... */
export const TRUCK_WAIT_MS = 500;
/** ... takes this long to drive off and come back. */
export const TRUCK_TRIP_MS = 3400;
/** The house grows when the truck gets there, halfway through its trip. */
export const HOUSE_GROWS_MS = 1700;

/** The game's start: an empty truck and an empty building plot. */
export function newYard() {
  return { scoops: 0, loads: 0, houses: 0 };
}

/**
 * What one scoop does to the yard. Returns the new yard and what happens:
 * `count` is the scoop's number in the truck (1 to 3), `full` is true when
 * the truck is full and drives off, `stage` the house's new stage once
 * that load arrives (1 floor, 2 walls, 3 roof: done), `newHouse` true when
 * this load starts a new house after a finished one.
 */
export function scoop(yard) {
  const y = { ...newYard(), ...(yard || {}) };
  const scoops = y.scoops + 1;
  const count = scoops;
  if (scoops < SCOOPS_PER_LOAD) return { yard: { ...y, scoops }, count, full: false };
  const newHouse = y.loads >= LOADS_PER_HOUSE;
  const loads = newHouse ? 1 : y.loads + 1;
  const houses = loads === LOADS_PER_HOUSE ? y.houses + 1 : y.houses;
  return { yard: { scoops: 0, loads, houses }, count, full: true, stage: loads, newHouse, done: loads === LOADS_PER_HOUSE };
}

/** The house's colours, one after another: a new colour for every new house. */
export const HOUSE_COLOURS = [
  { wall: "#ffe8b8", roof: "#ef6f6c" },
  { wall: "#d8f0ff", roof: "#5aa9e6" },
  { wall: "#ffe0ef", roof: "#b49be0" },
  { wall: "#e2f7d4", roof: "#f4a259" }
];
export const houseColour = (n) => HOUSE_COLOURS[((Math.floor(Number(n) || 0) % HOUSE_COLOURS.length) + HOUSE_COLOURS.length) % HOUSE_COLOURS.length];

/** Who moves into each house, three at a time, round all eight Meadow Day friends. */
export const HOUSE_FRIENDS = ["cow", "dog", "cat", "monkey", "hen", "elephant", "parrot", "crow"];
export function friendsFor(house) {
  const n = Math.max(0, Math.floor(Number(house) || 0));
  return [0, 1, 2].map((i) => HOUSE_FRIENDS[(n * 3 + i) % HOUSE_FRIENDS.length]);
}

/* ---------------- words, in Hindi and English ---------------- */

/** Which languages to say, from Meadow Day's setting: Hindi, English, or both (Hindi first). */
export function langOrder(lang) {
  if (lang === "hi") return ["hi"];
  if (lang === "en") return ["en"];
  return ["hi", "en"];
}

const NUMBERS = { hi: ["एक", "दो", "तीन"], en: ["One", "Two", "Three"] };

/** The count for a scoop: "एक!" / "One!". */
export function countLines(n, lang) {
  const i = Math.floor(Number(n) || 0) - 1;
  if (i < 0 || i >= NUMBERS.hi.length) return [];
  return langOrder(lang).map((l) => ({ lang: l, text: NUMBERS[l][i] + "!" }));
}

/** The machines' names, said when one is tapped (not on every scoop: then it counts). */
export const MACHINES = {
  digger: { hi: "खुदाई वाली गाड़ी", en: "Digger" },
  truck: { hi: "ट्रक", en: "Truck" },
  mixer: { hi: "मिक्सर", en: "Mixer" }
};
export function machineLines(id, lang) {
  const m = MACHINES[id];
  return m ? langOrder(lang).map((l) => ({ lang: l, text: m[l] })) : [];
}

const SAYS = {
  off: { hi: "ट्रक चल पड़ा!", en: "Off goes the truck!" },
  done: { hi: "जानवरों का घर बन गया!", en: "The animals' house is ready!" }
};
/** The truck driving off, and the house being ready. */
export function sayLines(key, lang) {
  const s = SAYS[key];
  return s ? langOrder(lang).map((l) => ({ lang: l, text: s[l] })) : [];
}

/** The grown-up's line on the start card and in the yard, in both languages. */
export const GROWN_LINE = {
  en: "Tap the digger to fill the truck, and count the scoops together. Three loads build a house for the animals.",
  hi: "खुदाई वाली गाड़ी पर टैप करें, ट्रक भरें, और साथ में गिनें: एक, दो, तीन! तीन बार ट्रक भरने पर जानवरों का घर बन जाता है।"
};

/* ---------------- soft sounds, made in code ----------------
   Parts like the dhol's: a tone { kind: "tone", freq, to, start, dur,
   gain, wave, attack } or a soft noise { kind: "noise", filter, freq,
   start, dur, gain, attack }. All quiet, round and short. */

export const MAX_GAIN = 0.16;
const tone = (freq, to, start, dur, gain, wave = "triangle", attack = 0.02) => ({ kind: "tone", freq, to, start, dur, gain, wave, attack });
const hush = (freq, start, dur, gain, filter = "lowpass", attack = 0.03) => ({ kind: "noise", filter, freq, start, dur, gain, attack });

const SOUNDS = {
  // The arm's motor: a soft rising "mmmmm" as it swings down, then over.
  scoop: [tone(170, 230, 0, 0.45, 0.07), tone(200, 260, 0.6, 0.45, 0.07)],
  // Sand pouring into the truck: a soft "shhhh".
  pour: [hush(900, 0, 0.5, 0.09), tone(300, 220, 0.05, 0.2, 0.05, "sine")],
  // The truck's honk: "pom pom", gentle.
  honk: [tone(392, 392, 0, 0.18, 0.1, "triangle", 0.015), tone(392, 392, 0.26, 0.22, 0.1, "triangle", 0.015)],
  // The truck driving: a low "brrr".
  drive: [tone(150, 175, 0, 0.6, 0.06), tone(175, 150, 0.6, 0.6, 0.05)],
  // The mixer turning: "ghrr ghrr".
  mixer: [tone(160, 200, 0, 0.3, 0.08), tone(160, 200, 0.34, 0.3, 0.08), hush(500, 0, 0.62, 0.04)],
  // A happy bounce when the digger is busy: nothing is wrong.
  boing: [tone(330, 520, 0, 0.16, 0.09, "sine", 0.012)],
  // A piece of the house goes up.
  build: [tone(523, 600, 0, 0.12, 0.08, "sine"), tone(659, 740, 0.12, 0.14, 0.08, "sine")],
  // The house is ready: a little rising tune.
  ready: [523, 659, 784, 1047].map((f, i) => tone(f, f * 1.03, i * 0.14, 0.22, 0.08, "sine", 0.02))
};

/** A sound's parts (a copy, so callers can't change the table), a little softer when asked. */
export function soundParts(name, quiet = false) {
  return (SOUNDS[name] || []).map((p) => ({ ...p, gain: Math.round(p.gain * (quiet ? 0.5 : 1) * 1000) / 1000 }));
}
export const SOUND_NAMES = Object.keys(SOUNDS);

/* ---------------- settings (this phone only) ---------------- */

export const SETTINGS_KEY = "diggerYard.settings";
export function normalizeDiggerSettings(raw) {
  return { quiet: !!(raw && raw.quiet === true) };
}

/** The family's language, from Meadow Day's settings on this phone. */
export function meadowLang(raw) {
  try {
    const s = typeof raw === "string" ? JSON.parse(raw) : raw;
    return s && (s.lang === "hi" || s.lang === "en") ? s.lang : "both";
  } catch {
    return "both";
  }
}

/* ---------------- the arm ----------------
   The arm turns about its pivot on top of the digger. Given where the
   pivot is and where the sand and the truck's bed are on screen, this
   works out how long the arm is and how far it turns to reach each. */

/** Angle in degrees from straight up, clockwise, to point from `p` at `q`. */
export function angleTo(p, q) {
  return Math.round((Math.atan2(q.x - p.x, -(q.y - p.y)) * 180) / Math.PI);
}

export function armReach(pivot, sand, bed) {
  const dist = (q) => Math.hypot(q.x - pivot.x, q.y - pivot.y);
  // Halfway between the two reaches: the bucket digs a little into the sand
  // and stops a little short over the truck's bed, both of which look right.
  return {
    length: Math.round((dist(sand) + dist(bed)) / 2),
    sand: angleTo(pivot, sand),
    truck: angleTo(pivot, bed)
  };
}
