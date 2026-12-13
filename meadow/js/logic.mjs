/* =========================================================
   Meadow Day — game rules
   Pure functions (no DOM, no audio) so they run under `npm test`.
   `rng` is injectable for deterministic tests; it defaults to Math.random.
   ========================================================= */

import {
  ANIMALS,
  FOODS,
  PHRASES,
  LANGUAGE_MODES,
  SESSION_MINUTES,
  DEFAULT_MINUTES,
  foodById
} from "./data.mjs";

export const GATE_HOLD_MS = 3000;
export const SUNSET_WARNING_MS = 60 * 1000;
export const MAX_NAME_LENGTH = 24;

/** Clean up whatever is in storage into safe settings. */
export function normalizeSettings(raw) {
  const src = raw && typeof raw === "object" ? raw : {};
  const name = typeof src.childName === "string"
    ? src.childName.replace(/[\u0000-\u001f<>{}]/g, "").trim().slice(0, MAX_NAME_LENGTH)
    : "";
  const lang = LANGUAGE_MODES.includes(src.lang) ? src.lang : "both";
  const minutes = SESSION_MINUTES.includes(Number(src.minutes)) ? Number(src.minutes) : DEFAULT_MINUTES;
  return { childName: name, lang, minutes };
}

/** Which languages to speak, in order. */
export function languageSequence(mode) {
  if (mode === "hi") return ["hi"];
  if (mode === "en") return ["en"];
  return ["hi", "en"];
}

/** Put the child's name into a line, or drop it neatly when there is none. */
export function fillName(text, name) {
  const clean = (name || "").trim();
  if (clean) return text.replace(/\{name\}/g, clean);
  return text
    .replace(/\s*\{name\}/g, "")
    .replace(/\s+([!?.,])/g, "$1")
    .trim();
}

/** The narrator text for a phrase key in one language. */
export function phraseText(key, lang, name) {
  const p = PHRASES[key];
  if (!p) return "";
  return fillName(p[lang] || p.en, name);
}

/** Pick a random index in [0, count) that differs from `previous` when possible. */
export function pickSpot(count, previous, rng = Math.random) {
  if (count <= 1) return 0;
  let i = Math.floor(rng() * count);
  if (i === previous) i = (i + 1 + Math.floor(rng() * (count - 1))) % count;
  return i;
}

/**
 * Pick the next animal, avoiding the most recent ones so a child meets
 * all eight. `recent` is a list of ids, newest last.
 */
export function pickAnimal(recent = [], rng = Math.random, pool = ANIMALS) {
  const avoid = new Set(recent.slice(-Math.min(3, pool.length - 1)));
  const choices = pool.filter((a) => !avoid.has(a.id));
  const list = choices.length ? choices : pool;
  return list[Math.floor(rng() * list.length) % list.length];
}

/** Shuffle a copy of an array (Fisher–Yates). */
export function shuffle(arr, rng = Math.random) {
  const out = arr.slice();
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

/** The tray for Feed the Friends: the right food plus others, all different. */
export function foodChoices(animal, count = 3, rng = Math.random, foods = FOODS) {
  const right = foodById[animal.food];
  const others = shuffle(foods.filter((f) => f.id !== animal.food), rng).slice(0, Math.max(0, count - 1));
  return shuffle([right, ...others], rng);
}

export function isRightFood(animal, foodId) {
  return Boolean(animal) && animal.food === foodId;
}

/**
 * Forgiving drop test for small hands: a drop counts if it lands inside
 * the target grown by `pad` pixels on every side.
 */
export function isNearTarget(point, rect, pad = 80) {
  if (!point || !rect) return false;
  return (
    point.x >= rect.left - pad &&
    point.x <= rect.right + pad &&
    point.y >= rect.top - pad &&
    point.y <= rect.bottom + pad
  );
}

/** Session clock. The sunset ending is part of play, not an error. */
export function createSession(minutes, now) {
  const m = SESSION_MINUTES.includes(Number(minutes)) ? Number(minutes) : DEFAULT_MINUTES;
  return { startedAt: now, endsAt: now + m * 60 * 1000 };
}

export function sessionPhase(session, now) {
  if (!session) return "day";
  const left = session.endsAt - now;
  if (left <= 0) return "night";
  if (left <= SUNSET_WARNING_MS) return "evening";
  return "day";
}

/** 0..1 progress of the hold-to-open grown-up gate. */
export function gateProgress(heldMs, holdMs = GATE_HOLD_MS) {
  if (!(heldMs > 0)) return 0;
  return Math.min(1, heldMs / holdMs);
}
