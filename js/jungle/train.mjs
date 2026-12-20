/* =========================================================
   Home page: the train of friends (रेलगाड़ी)
   Manoj said "Build all three" (Dec 20) to the team's top ideas; this is
   the first. Now and then a little train chugs into the jungle at the
   bottom of the home page, stops in the middle, and chugs off again.
   Its open wagons (three, or two on a small phone) each carry one of Meadow Day's eight animals,
   with only the tips of their ears showing. A tap on a wagon pops the
   animal up (peekaboo) with its call and its name; a tap on the engine
   puffs smoke, whistles and says "छुक छुक, रेलगाड़ी!".

   The engine and wagons are our own, drawn here in SVG: round, bright
   and plain, with no face on the engine and no name or look from any
   train show. The sounds are a few soft notes made in code; the animals'
   calls are Meadow Day's own clips.

   Pure data and markup (no DOM, no audio), so `npm test` can check it.
   ========================================================= */

import { ANIMALS, HINDI_SPEECH } from "../../meadow/js/data.mjs?v=5";
import { nameOrder } from "./dinos.mjs?v=2";

const INK = "#3d2e5c";
const LINE = `stroke="${INK}" stroke-width="3" stroke-linejoin="round" stroke-linecap="round"`;

/* ---------------- when it comes ---------------- */

/** The first train comes once a child has had a moment to look at the tiles. */
export const TRAIN_FIRST_MS = 8000;
/** Then one comes again 45 to 75 seconds after the last one left: a surprise, not a parade. */
export const TRAIN_GAP_MIN_MS = 45000;
export const TRAIN_GAP_MAX_MS = 75000;
/** Chugging in from the right edge to the middle, slowing down like at a station. */
export const TRAIN_ARRIVE_MS = 4500;
/** How long it waits in the middle if nobody taps it. */
export const TRAIN_STOP_MS = 8000;
/** A tap keeps it waiting at least this much longer ... */
export const TRAIN_TAP_WAIT_MS = 5000;
/** ... but never longer than this in all, so it always goes on its way. */
export const TRAIN_MAX_STOP_MS = 25000;
/** Chugging off to the left. */
export const TRAIN_LEAVE_MS = 4500;
/** How long a popped-up animal stays up with its name showing. */
export const POP_MS = 2200;

/** Wagons per train: three, or two on a phone under 400 px wide, so the
 *  train leaves room for the dinos and each wagon stays big enough to tap. */
export const COACHES = 3;
export const SMALL_COACHES = 2;
export const SMALL_SCREEN_W = 400;
export const coachesFor = (viewW) => (Number(viewW) < SMALL_SCREEN_W ? SMALL_COACHES : COACHES);

/** Seconds until the next train, after the last one left. */
export function trainGap(rng = Math.random) {
  const r = Math.min(Math.max(Number(rng()) || 0, 0), 0.999999);
  return Math.round(TRAIN_GAP_MIN_MS + r * (TRAIN_GAP_MAX_MS - TRAIN_GAP_MIN_MS));
}

/**
 * When a stopped train leaves: its usual wait, made longer by a tap (so a
 * child tapping away isn't left waving at an empty track), never longer
 * than TRAIN_MAX_STOP_MS after it stopped.
 */
export function trainLeavesAt(stoppedAt, lastTapAt = null) {
  let at = stoppedAt + TRAIN_STOP_MS;
  if (lastTapAt != null && lastTapAt >= stoppedAt) at = Math.max(at, lastTapAt + TRAIN_TAP_WAIT_MS);
  return Math.min(at, stoppedAt + TRAIN_MAX_STOP_MS);
}

/* ---------------- who rides ---------------- */

/** Meadow Day's eight friends, the only ones who ride. */
export const TRAIN_ANIMALS = ANIMALS.map((a) => a.id);

/** The eight friends in a fresh order for this visit to the home page. */
export function riderOrder(rng = Math.random) {
  const out = [...TRAIN_ANIMALS];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(Math.min(Math.max(Number(rng()) || 0, 0), 0.999999) * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

/**
 * The riders for the next train: the next `count` friends in the order
 * after the `seated` ones who have ridden so far, round and round, so
 * every friend gets a ride within three trains (four with two wagons)
 * and no friend rides twice in one train.
 */
export function ridersFor(order, seated, count = COACHES) {
  const list = order && order.length ? order : TRAIN_ANIMALS;
  const n = Math.max(0, Math.floor(Number(seated) || 0));
  const out = [];
  for (let i = 0; i < Math.min(count, list.length); i++) out.push(list[(n + i) % list.length]);
  return out;
}

/* ---------------- room on the screen ----------------
   The train runs through the jungle, so it only comes when the jungle is
   shown, and only when the jungle is tall enough for its wagons to be big
   enough for small fingers. Everything is sized from one unit, a wagon's
   width (CSS --tu in jungle.css), so the whole train, engine and three
   wagons, fits across the screen with room to spare, and a popped-up
   animal stays inside the jungle. */

/** The train needs a jungle at least this tall (a phone on its side has none). */
export const TRAIN_MIN_JUNGLE = 90;
/** A wagon is at most this share of the jungle's height wide ... */
export const UNIT_SHARE = 0.56;
/** ... and the train, in wagon widths: the engine 1.15, then 1.06 for each wagon and its coupling. */
export const ENGINE_UNITS = 1.15;
export const WAGON_UNITS = 1.06;
export const trainUnits = (coaches) => ENGINE_UNITS + WAGON_UNITS * coaches;
/** Three wagons: 4.33 wagon widths. */
export const TRAIN_UNITS = trainUnits(COACHES);
/** A car's box, wagon or engine, is this many wagon widths tall (room for a popped-up animal). */
export const CAR_UNITS = 1.3;
/** The track is this share of the jungle's height above the bottom. */
export const TRACK_SHARE = 0.04;

export const trainFits = (jungleH) => Number(jungleH) >= TRAIN_MIN_JUNGLE;

/** A wagon's width in px for a jungle of this height on a screen this wide. */
export function trainUnit(jungleH, viewW, coaches = coachesFor(viewW)) {
  return Math.min(jungleH * UNIT_SHARE, (viewW - 16) / trainUnits(coaches));
}

/* ---------------- names, in Hindi and English ---------------- */

const animalEn = Object.fromEntries(ANIMALS.map((a) => [a.id, a.en]));

/** What the engine says: "छुक छुक, रेलगाड़ी!" / "Choo choo, train!" */
export const TRAIN_NAME = { hi: "रेलगाड़ी", en: "Train" };
const TRAIN_SAYS = { hi: "छुक छुक, रेलगाड़ी!", en: "Choo choo, train!" };

/** The engine's lines in the family's language, Hindi first for both. */
export function engineLines(lang) {
  return nameOrder(lang).map((l) => ({ lang: l, text: TRAIN_SAYS[l] }));
}

/** A rider's name lines, e.g. [{ lang: "hi", text: "गाय" }, { lang: "en", text: "Cow" }]. */
export function riderLines(id, lang) {
  if (!animalEn[id]) return [];
  return nameOrder(lang).map((l) => ({ lang: l, text: l === "hi" ? HINDI_SPEECH.animal[id] : animalEn[id] }));
}

/** The words on the engine's board: the train's name, not the "chhuk chhuk". */
export function engineBoard(lang) {
  return nameOrder(lang).map((l) => ({ lang: l, text: TRAIN_NAME[l] }));
}

/* ---------------- the train, in SVG ----------------
   Both face left: the train comes in from the right and leaves to the left. */

/** The engine: a round red boiler with a lamp, a round-topped chimney and a blue cab. No face. */
export function engineSVG() {
  const wheel = (x, y, r) =>
    `<circle cx="${x}" cy="${y}" r="${r}" fill="#4b4370" ${LINE}/><circle cx="${x}" cy="${y}" r="${Math.round(r * 0.4)}" fill="#ffd34d"/>`;
  return `<svg class="train-art train-engine-art" viewBox="0 0 115 100" aria-hidden="true" focusable="false">
  <ellipse cx="58" cy="98" rx="52" ry="3" fill="rgba(61,46,92,0.16)"/>
  <rect x="70" y="26" width="38" height="56" rx="8" fill="#5aa9e6" ${LINE}/>
  <rect x="64" y="17" width="50" height="11" rx="5.5" fill="#3f78b5" ${LINE}/>
  <rect x="78" y="34" width="22" height="18" rx="5" fill="#e8f6ff" ${LINE}/>
  <path d="M24 46 L23 18 Q32 12 41 18 L40 46 Z" fill="#4b4370" ${LINE}/>
  <ellipse cx="32" cy="17" rx="12" ry="5.5" fill="#6b62a0" ${LINE}/>
  <rect x="6" y="44" width="68" height="36" rx="18" fill="#ef6f6c" ${LINE}/>
  <rect x="10" y="58" width="60" height="7" rx="3.5" fill="#ffd34d"/>
  <circle cx="56" cy="44" r="8" fill="#ffd34d" ${LINE}/>
  <circle cx="11" cy="56" r="6.5" fill="#fff6b8" ${LINE}/>
  <rect x="3" y="77" width="110" height="9" rx="4.5" fill="#4b4370" ${LINE}/>
  <rect x="0" y="70" width="9" height="12" rx="4.5" fill="#ffd34d" ${LINE}/>
  ${wheel(22, 88, 9)}${wheel(46, 88, 9)}${wheel(90, 86, 12)}
</svg>`;
}

/** Wagon colours, one per wagon: body, rim and stripe. */
const COACH_COLOURS = [
  { body: "#ffb347", rim: "#e8902a", stripe: "#ffe0a8" },
  { body: "#7cc576", rim: "#58a552", stripe: "#d4f2c8" },
  { body: "#b49be0", rim: "#9076c7", stripe: "#ece2ff" }
];

/** An open wagon: a rounded box with a rim, a stripe and two wheels. The animal rides inside it. */
export function coachSVG(kind = 0) {
  const c = COACH_COLOURS[((kind % 3) + 3) % 3];
  const wheel = (x) => `<circle cx="${x}" cy="60" r="9" fill="#4b4370" ${LINE}/><circle cx="${x}" cy="60" r="3.5" fill="#ffd34d"/>`;
  return `<svg class="train-art train-coach-art" viewBox="0 0 100 70" aria-hidden="true" focusable="false">
  <ellipse cx="50" cy="68.5" rx="44" ry="2.5" fill="rgba(61,46,92,0.16)"/>
  <rect x="-4" y="40" width="10" height="7" rx="3.5" fill="#4b4370"/>
  <rect x="94" y="40" width="10" height="7" rx="3.5" fill="#4b4370"/>
  <rect x="5" y="9" width="90" height="44" rx="11" fill="${c.body}" ${LINE}/>
  <rect x="11" y="30" width="78" height="9" rx="4.5" fill="${c.stripe}"/>
  <rect x="2" y="4" width="96" height="12" rx="6" fill="${c.rim}" ${LINE}/>
  ${wheel(27)}${wheel(73)}
</svg>`;
}

/* ---------------- soft sounds, made in code ----------------
   Same shape and limits as the dinos' and Meadow Day's notes:
   { freq, to, start, dur, gain, wave, attack }. */

const ENGINE_SOUND = [
  // "Chhuk chhuk chhuk chhuk": four soft, low puffs.
  ...[0, 0.17, 0.34, 0.51].map((start, i) => ({
    freq: i % 2 ? 196 : 220, to: 160, start, dur: 0.12, gain: 0.11, wave: "triangle", attack: 0.015
  })),
  // "Peeen peeen": a two-note whistle, gentle and round.
  { freq: 880, to: 900, start: 0.72, dur: 0.24, gain: 0.08, wave: "sine", attack: 0.03 },
  { freq: 1040, to: 1060, start: 0.98, dur: 0.32, gain: 0.08, wave: "sine", attack: 0.03 }
];

/** The engine's chug and whistle (a copy, so callers can't change the table). */
export function engineNotes() {
  return ENGINE_SOUND.map((n) => ({ ...n }));
}
