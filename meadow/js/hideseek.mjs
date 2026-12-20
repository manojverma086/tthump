/* =========================================================
   Meadow Day: hide and seek (छुपन छुपाई), Dec 20, 2026
   Manoj said "Build all three" to the team's top ideas; this is the
   second. Now and then, a Peekaboo round becomes hide and seek: the
   narrator names the friend who is hiding ("गाय कहाँ छुपी है?" /
   "Where is the cow hiding?"), and its tail peeks out from behind its
   hiding place, so even the youngest can find it. A tap on the right
   place pops it out with a giggle and "धप्पा!". A tap on any other
   place only rustles, as in every round: no tap is wrong.

   The first round of every visit is hide and seek, with a different
   friend in a different place from last time (kept on the phone), so
   Meadow Day starts a little differently each visit. After that it
   comes every third round.

   Pure module (no DOM), so tests can import it under Node.
   ========================================================= */

import { ANIMALS, ANIMAL_SAYS, HINDI_SPEECH, animalById } from "./data.mjs?v=5";

/** localStorage key: who hid where in the last visit's first round. */
export const HIDE_SEEK_KEY = "meadowDay.hideSeek";
/** After the first round of a visit, every this-many-th round is hide and seek. */
export const HIDE_SEEK_EVERY = 3;

/** The last visit's first hiding friend and place, or null for anything unreadable. */
export function parseHideSeek(raw) {
  try {
    const v = typeof raw === "string" ? JSON.parse(raw) : raw;
    if (!v || typeof v !== "object") return null;
    const animal = animalById[v.animal] ? v.animal : null;
    const spot = Number.isInteger(v.spot) && v.spot >= 0 && v.spot < 50 ? v.spot : null;
    return animal || spot !== null ? { animal, spot } : null;
  } catch {
    return null;
  }
}

/**
 * Is this round hide and seek? `round` counts the rounds of this visit
 * from 1. The first one always is; then every HIDE_SEEK_EVERY rounds.
 */
export function hideSeekDue(round) {
  const n = Math.floor(Number(round) || 0);
  if (n < 1) return false;
  return n === 1 || (n - 1) % HIDE_SEEK_EVERY === 0;
}

/**
 * The first hide and seek of a visit: a friend and a place, neither the
 * same as last visit's first one. `spots` is how many hiding places
 * there are; `recent` the friends met lately (avoided where possible).
 */
export function firstSeek(saved, spots, recent = [], rng = Math.random) {
  const r = () => Math.min(Math.max(Number(rng()) || 0, 0), 0.999999);
  const last = parseHideSeek(saved);
  const avoid = new Set([...recent.slice(-3), last?.animal].filter(Boolean));
  const friends = ANIMALS.filter((a) => !avoid.has(a.id));
  const pool = friends.length ? friends : ANIMALS.filter((a) => a.id !== last?.animal);
  const animal = pool[Math.floor(r() * pool.length)].id;
  const count = Math.max(1, Math.floor(Number(spots) || 1));
  let spot = Math.floor(r() * count);
  if (count > 1 && last && spot === last.spot) spot = (spot + 1 + Math.floor(r() * (count - 1))) % count;
  return { animal, spot };
}

/* ---------------- words ---------------- */

const isFeminine = (id) => /kehti/.test(ANIMAL_SAYS[id]?.hi || "");
const enName = (id) => (animalById[id]?.en || "").toLowerCase();

/** What the narrator asks: "गाय कहाँ छुपी है?" / "Where is the cow hiding?" */
export function whereLines(id, langs) {
  if (!animalById[id]) return [];
  return (langs || []).map((l) =>
    l === "hi"
      ? { lang: "hi", text: `${HINDI_SPEECH.animal[id]} कहाँ ${isFeminine(id) ? "छुपी" : "छुपा"} है?` }
      : { lang: "en", text: `Where is the ${enName(id)} hiding?` }
  );
}

/** What the found friend says first: "धप्पा!" / "Peekaboo, found you!" */
export function dhappaLines(langs) {
  return (langs || []).map((l) => (l === "hi" ? { lang: "hi", text: "धप्पा!" } : { lang: "en", text: "Peekaboo, found you!" }));
}

/** The grown-up's line while a friend's tail peeks out. Hindi lines carry `deva`, like coplayPrompt. */
export function hideSeekPrompt(id, mode) {
  const a = animalById[id];
  if (!a) return [];
  const fem = isFeminine(id);
  const tip = {
    hi: `Poonchh dikh rahi hai! Poochho: "${a.hi} kahan ${fem ? "chhupi" : "chhupa"} hai?"`,
    deva: `पूँछ दिख रही है! पूछो: "${HINDI_SPEECH.animal[id]} कहाँ ${fem ? "छुपी" : "छुपा"} है?"`,
    en: `A tail is peeking out! Ask: "Where's the ${enName(id)}?"`
  };
  const langs = mode === "hi" ? ["hi"] : mode === "en" ? ["en"] : ["hi", "en"];
  return langs.map((l) => (l === "hi" ? { lang: "hi", text: tip.hi, deva: tip.deva } : { lang: "en", text: tip.en }));
}
