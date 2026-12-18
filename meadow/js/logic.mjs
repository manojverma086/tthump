/* =========================================================
   Meadow Day — game rules
   Pure functions (no DOM, no audio) so they run under `npm test`.
   `rng` is injectable for deterministic tests; it defaults to Math.random.
   ========================================================= */

import {
  ANIMALS,
  FOODS,
  PHRASES,
  HINDI_SPEECH,
  ANIMAL_SAYS,
  COPY_MOVES,
  LANGUAGE_MODES,
  SESSION_MINUTES,
  DEFAULT_MINUTES,
  foodById,
  animalById
} from "./data.mjs?v=5";

/*
 * Grown-up buttons (home, settings, mute, play again, record) open on a
 * double tap: two taps on the same button within DOUBLE_TAP_MS. The first
 * tap only lights the button; a toddler's single pokes, and taps that hop
 * between buttons, do nothing.
 */
export const DOUBLE_TAP_MS = 600;
/** Two touches closer than this are one bouncy touch, not two taps (ms). */
export const DOUBLE_TAP_MIN_MS = 50;
export const SUNSET_WARNING_MS = 60 * 1000;
export const MAX_NAME_LENGTH = 24;
export const MAX_VOICE_ID_LENGTH = 200;

/**
 * Narrator speed and pitch for the phone's own voice. A touch slower than
 * normal so a 2-year-old can follow, but at the voice's natural pitch:
 * pushing the pitch up (it was 1.2) is what made the voice sound thin and
 * robotic, on iPhone most of all.
 */
export const NARRATOR_RATE = 0.9;
export const NARRATOR_PITCH = 1.0;

/* ---------------- turns that can't get stuck ---------------- */

/** Shortest cheer after a right food or a found animal, so it doesn't feel rushed (ms). */
export const CHEER_MIN_MS = 2600;
/** Longest the game waits for the voice before the next friend comes (ms). */
export const CHEER_MAX_MS = 5000;
/** How long a fed friend munches, giggles and dances before the next one comes (ms). */
export const FED_CHEER_MS = 3200;
/** A busy turn lets go by itself after this, whatever happened to the sound (ms). */
export const TURN_MAX_MS = 9000;

/* ---------------- a found friend stays to play ---------------- */

/** A found friend stays at least this long after the find (ms). */
export const FRIEND_MIN_STAY_MS = 5000;
/** Then it waits for this calm pause after the child's last tap before it moves on (ms). */
export const FRIEND_CALM_MS = 4000;
/** How long the friend takes to duck back behind its hiding place (ms). */
export const FRIEND_DUCK_MS = 700;

/**
 * When a found friend moves on. Every tap on it pushes this later, so a
 * child who keeps playing keeps their friend; it only moves on after a
 * calm pause, and never sooner than FRIEND_MIN_STAY_MS after the find.
 */
export function friendLeavesAt(foundAt, lastTapAt = foundAt) {
  const tap = Number.isFinite(lastTapAt) ? Math.max(lastTapAt, foundAt) : foundAt;
  return Math.max(foundAt + FRIEND_MIN_STAY_MS, tap + FRIEND_CALM_MS);
}

/* ---------------- mute: for grown-ups, not for stray taps ---------------- */

/** The speaker button mutes or unmutes on a grown-up's double tap (see doubleTapStep). */

/**
 * Wait for `promise`, but never longer than `ms`. Resolves true if it
 * finished in time, false if time ran out. Never rejects. Phones, iPhones
 * most of all, sometimes never report that speech or a sound has ended.
 */
export function settleWithin(promise, ms, timer = setTimeout) {
  return new Promise((resolve) => {
    let settled = false;
    const finish = (ok) => {
      if (settled) return;
      settled = true;
      resolve(ok);
    };
    timer(() => finish(false), ms);
    Promise.resolve(promise).then(() => finish(true), () => finish(true));
  });
}

/** Is a turn that started at `since` still busy at `now`? A turn never lasts past `maxMs`. */
export function stillBusy(since, now, maxMs = TURN_MAX_MS) {
  if (typeof since !== "number" || !Number.isFinite(since)) return false;
  const held = now - since;
  return held >= 0 && held < maxMs;
}

/**
 * After the right food: cheer, then bring the next hungry friend.
 * The next friend always comes, between `minMs` and `maxMs` after the
 * start, even if the voice never finishes or throws.
 * Steps are passed in so tests can run the flow without a phone.
 */
export async function cheerThenNext({
  cheer,
  next,
  minMs = CHEER_MIN_MS,
  maxMs = CHEER_MAX_MS,
  now = Date.now,
  wait = (ms) => new Promise((r) => setTimeout(r, ms))
}) {
  const started = now();
  let cheering;
  try {
    cheering = cheer();
  } catch {
    cheering = null;
  }
  const finished = await settleWithin(cheering, maxMs, (fn, ms) => wait(ms).then(fn));
  const left = Math.max(0, minMs - (now() - started));
  if (left > 0) await wait(left);
  next(finished);
  return finished;
}

/** Clean up whatever is in storage into safe settings. */
export function normalizeSettings(raw) {
  const src = raw && typeof raw === "object" ? raw : {};
  const name = typeof src.childName === "string"
    ? src.childName.replace(/[\u0000-\u001f<>{}]/g, "").trim().slice(0, MAX_NAME_LENGTH)
    : "";
  const lang = LANGUAGE_MODES.includes(src.lang) ? src.lang : "both";
  const minutes = SESSION_MINUTES.includes(Number(src.minutes)) ? Number(src.minutes) : DEFAULT_MINUTES;
  const voice = (v) => (typeof v === "string" ? v.replace(/[\u0000-\u001f]/g, "").slice(0, MAX_VOICE_ID_LENGTH) : "");
  // The grown-up's line in the sky is on unless a grown-up turned it off.
  const tips = src.tips !== false;
  return { childName: name, lang, minutes, voiceHi: voice(src.voiceHi), voiceEn: voice(src.voiceEn), tips };
}

/* ---------------- narrator voice ---------------- */

// Gentle, clear voices that ship on common phones and computers.
const WARM_VOICE = /\b(lekha|swara|kalpana|heera|neerja|veena|aditi|raveena|ananya|kiara|sangeeta|samantha|karen|moira|tessa|zira|susan|hazel|sonia|libby|serena|ava|allison|nicky|female)\b/i;
// Higher quality engines usually sound far less robotic.
const QUALITY_VOICE = /(natural|neural|enhanced|premium|online|siri|google)/i;
// Deeper voices. Fine for grown-ups, but a toddler game wants a warm,
// gentle voice first; a grown-up can still pick any of these in settings.
const DEEP_VOICE = /\b(rishi|ravi|hemant|prabhat|daniel|alex|aaron|arthur|gordon|oliver|thomas|lee|reed|eddy|male)\b/i;
// Novelty voices that would scare or confuse a toddler.
const NOVELTY_VOICE = /\b(albert|bad news|bahh|bells|boing|bubbles|cellos|deranged|good news|hysterical|jester|organ|superstar|trinoids|whisper|wobble|zarvox|ralph|fred|junior|grandpa|grandma|rocko)\b/i;

/** Score one speech voice for a language. Higher is better; below zero means "don't use". */
export function voiceScore(voice, lang) {
  if (!voice || typeof voice.lang !== "string") return -1;
  const tag = voice.lang.replace("_", "-");
  const name = String(voice.name || "");
  let score;
  if (lang === "hi") {
    if (/^hi/i.test(tag)) score = 100;
    else if (/^en-IN/i.test(tag)) score = 40;
    else return -1;
  } else {
    if (/^en-IN/i.test(tag)) score = 100;
    else if (/^en-(GB|AU|IE|NZ|ZA)/i.test(tag)) score = 70;
    else if (/^en/i.test(tag)) score = 60;
    else return -1;
  }
  if (NOVELTY_VOICE.test(name)) return -1;
  if (QUALITY_VOICE.test(name)) score += 30;
  if (WARM_VOICE.test(name)) score += 20;
  if (DEEP_VOICE.test(name) && !/female/i.test(name)) score -= 35;
  if (/eloquence|compact/i.test(name)) score -= 15;
  return score;
}

/** Usable voices for a language, best first. */
export function rankVoices(voices, lang) {
  return (voices || [])
    .map((v, i) => ({ v, i, s: voiceScore(v, lang) }))
    .filter((x) => x.s >= 0)
    .sort((a, b) => b.s - a.s || a.i - b.i)
    .map((x) => x.v);
}

/** The grown-up's chosen voice if the phone still has it, else the best ranked one. */
export function chooseVoice(voices, lang, preferredId) {
  if (preferredId) {
    const chosen = (voices || []).find((v) => v.voiceURI === preferredId || v.name === preferredId);
    if (chosen) return chosen;
  }
  return rankVoices(voices, lang)[0] || null;
}

/**
 * Where a shipped narrator clip for a line lives, from meadow/audio/narrator/manifest.json.
 * Only plain relative file names are allowed, so a manifest can never point off the site.
 */
export function narratorClipUrl(manifest, key) {
  if (!manifest || typeof manifest !== "object" || !key) return null;
  const file = manifest[key];
  if (typeof file !== "string" || !/^[a-z0-9][a-z0-9._-]{0,80}\.(mp3|m4a|ogg|wav)$/i.test(file)) return null;
  return "audio/narrator/" + file;
}

/** Which languages to speak, in order. */
export function languageSequence(mode) {
  if (mode === "hi") return ["hi"];
  if (mode === "en") return ["en"];
  return ["hi", "en"];
}

/**
 * Which language(s) the narrator uses for one little moment of play.
 * With "both", it takes turns (Hindi, then English next time) instead of
 * saying every word twice, so the narrator talks half as much and the
 * animals get the stage. `turn` counts the moments so far.
 */
export function turnLanguages(mode, turn) {
  const all = languageSequence(mode);
  if (all.length < 2) return all;
  const n = Number.isFinite(turn) ? Math.abs(Math.trunc(turn)) : 0;
  return [all[n % all.length]];
}

/**
 * What the phone's voice should say for a line. Hindi is read from
 * Devanagari (HINDI_SPEECH), which a Hindi voice pronounces naturally;
 * the Roman spelling on screen is only the fallback.
 *   kind: "animal" | "says" | "food" | "phrase"; id: the animal, food or phrase key.
 */
export function speechText(kind, id, lang, name) {
  if (kind === "phrase") {
    const p = PHRASES[id];
    if (!p) return "";
    const text = lang === "hi" ? HINDI_SPEECH.phrase[id] || p.hi : p[lang] || p.en;
    return fillName(text, name);
  }
  if (kind === "animal") {
    const a = ANIMALS.find((x) => x.id === id);
    if (!a) return "";
    return lang === "hi" ? HINDI_SPEECH.animal[id] || a.hi : a.en;
  }
  if (kind === "food") {
    const f = foodById[id];
    if (!f) return "";
    return lang === "hi" ? HINDI_SPEECH.food[id] || f.hi : f.en;
  }
  if (kind === "says") {
    const line = ANIMAL_SAYS[id];
    if (!line) return "";
    return lang === "hi" ? HINDI_SPEECH.says[id] || line.hi : line.en;
  }
  if (kind === "copy") {
    const line = COPY_MOVES[id];
    if (!line) return "";
    return lang === "hi" ? HINDI_SPEECH.copy[id] || line.hi : line.en;
  }
  return "";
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

/**
 * What a tap on a grown-up button does, given when the button was first
 * tapped (armedAt, 0 if not) and now:
 *   "open" – the second tap, in time: open it.
 *   "wait" – a bounce of the same touch: ignore it, stay lit.
 *   "arm"  – a first tap (or a late second one): light the button.
 */
export function doubleTapStep(armedAt, now, windowMs = DOUBLE_TAP_MS, minGapMs = DOUBLE_TAP_MIN_MS) {
  if (!(armedAt > 0) || !Number.isFinite(now)) return "arm";
  const gap = now - armedAt;
  if (gap < 0) return "arm";
  if (gap < minGapMs) return "wait";
  if (gap <= windowMs) return "open";
  return "arm";
}

/* ---------------- help after a wrong food ---------------- */

/**
 * Which food on the tray gives a little wiggle after wrong picks: the one
 * the animal wants, from the first wrong pick on. Peekaboo already helps
 * after two empty spots; feeding helps sooner, since matching pictures is
 * harder than finding one.
 */
export function foodToHint(animal, wrongPicks) {
  if (!animal || !(wrongPicks >= 1)) return null;
  return animal.food || null;
}

/* ---------------- a soft nudge when play goes quiet ---------------- */

/** After this long with no tap, the meadow gives a soft nudge (ms). */
export const NUDGE_IDLE_MS = 8000;
/** At most this many nudges in a row: a child who walked away isn't called back for ever. */
export const MAX_NUDGES = 3;

/**
 * Is a nudge due? Each nudge waits a full idle stretch after the last tap
 * or the last nudge, and they stop after MAX_NUDGES until the child taps again.
 */
export function nudgeDue(lastActivityAt, now, nudgesSoFar) {
  if (!Number.isFinite(lastActivityAt) || !Number.isFinite(now)) return false;
  const n = Number.isFinite(nudgesSoFar) ? Math.max(0, nudgesSoFar) : 0;
  if (n >= MAX_NUDGES) return false;
  return now - lastActivityAt >= NUDGE_IDLE_MS * (n + 1);
}

/* ---------------- the sky answers too ---------------- */

/**
 * What a tap on the open sky lands on: "sun", "kite", "cloud", "sky", or
 * null for the ground. Small fingers miss, so the sun, kite and clouds count
 * `pad` pixels around them. rects: { sun, kite, clouds: [rect...], skyBottom }
 * in page pixels.
 */
export function skyTapTarget(point, rects, pad = 30) {
  if (!point || !rects) return null;
  const near = (r) => Boolean(r) && isNearTarget(point, r, pad);
  if (near(rects.sun)) return "sun";
  if (near(rects.kite)) return "kite";
  if ((rects.clouds || []).some(near)) return "cloud";
  if (Number.isFinite(rects.skyBottom) && point.y < rects.skyBottom) return "sky";
  return null;
}

/* ---------------- the grown-up's part (parent review, Dec 16, 2026) ---------------- */

/** Languages to show the grown-up's line in: one, or Hindi then English. */
export function tipLanguages(mode) {
  return mode === "hi" ? ["hi"] : mode === "en" ? ["en"] : ["hi", "en"];
}

// "Gaay kehti hai" is feminine, "Kutta kehta hai" masculine: the same
// ending fits "kahan chhupi / chhupa hai?".
const isFeminine = (a) => /kehti/.test(ANIMAL_SAYS[a.id]?.hi || "");

/**
 * Each animal's call in Devanagari, for the grown-up's line. Many Hindi-first
 * parents read Roman Hindi slowly (100 testers, Dec 16), so every Hindi line
 * shows in Devanagari too.
 */
export const HINDI_CALLS = {
  cow: "मू मू!",
  dog: "भौं भौं!",
  cat: "म्याऊँ म्याऊँ!",
  crow: "का का!",
  parrot: "मिट्ठू मिट्ठू!",
  monkey: "ऊ ऊ आ आ!",
  elephant: "पाऊँ!",
  hen: "कुक कुक कुक!"
};

/** One tip as shown: Hindi lines carry `deva` (Devanagari) beside the Roman `text`. */
function tipLines(mode, tip) {
  return tipLanguages(mode)
    .map((l) => (l === "hi" ? { lang: l, text: tip.hi, deva: tip.deva } : { lang: l, text: tip.en }))
    .filter((x) => x.text);
}

/**
 * One short line for the grown-up, shown in the sky during play, so the
 * parent always has something to say or do with the child. Toddlers don't
 * read; this is for the adult. moment: "hiding" (an animal is hiding),
 * "found" (it just popped out), "hungry" (a friend waits for food) or
 * "night" (the sunset). Returns [{ lang, text, deva? }] (deva on Hindi lines),
 * or [] when there is nothing.
 */
export function coplayPrompt(moment, animalId, mode) {
  const a = animalById[animalId];
  const tip = () => {
    if (moment === "night") return { hi: "Har dost ko bye bye bolo", deva: "हर दोस्त को बाय बाय बोलो", en: "Wave bye bye to each friend" };
    if (!a) return null;
    const name = HINDI_SPEECH.animal[a.id];
    if (moment === "hiding") {
      const hid = isFeminine(a) ? ["chhupi", "छुपी"] : ["chhupa", "छुपा"];
      return {
        hi: `Poochho: "${a.hi} kahan ${hid[0]} hai?"`,
        deva: `पूछो: "${name} कहाँ ${hid[1]} है?"`,
        en: `Ask: "Where's the ${a.en.toLowerCase()}?"`
      };
    }
    if (moment === "found") {
      return { hi: `Saath mein bolo: "${a.call}"`, deva: `साथ में बोलो: "${HINDI_CALLS[a.id]}"`, en: `Say "${a.call}" together` };
    }
    if (moment === "hungry") {
      const f = foodById[a.food];
      return { hi: `${f.hi} ki taraf ishaara karo`, deva: `${HINDI_SPEECH.food[f.id]} की तरफ़ इशारा करो`, en: `Point to the ${f.en.toLowerCase()} together` };
    }
    return null;
  };
  const t = tip();
  return t ? tipLines(mode, t) : [];
}

/**
 * The six lines a child hears most, for the 2-minute "Record your voice"
 * run: "Who is hiding?", "I'm hungry!" and four animal names. They are
 * ordinary recording keys, so the full list in the grown-ups panel shows them too.
 */
export const STARTER_ANIMALS = ["cow", "dog", "cat", "monkey"];
export function starterVoiceKeys(lang) {
  const l = lang === "en" ? "en" : "hi";
  return [`phrase:who:${l}`, `phrase:hungry:${l}`, ...STARTER_ANIMALS.map((id) => `animal:${id}:${l}`)];
}

/** The language the starter recordings begin in: English only when play is English only. */
export function recordLanguage(mode) {
  return mode === "en" ? "en" : "hi";
}

/** Whole minutes of play left (rounded up), counted at `now`. 0 when there is no session. */
export function minutesLeft(session, now) {
  if (!session) return 0;
  return Math.max(0, Math.ceil((session.endsAt - now) / 60000));
}

/** The session moved on by a pause (settings open, phone locked): play time is not used up. */
export function pausedSession(session, pausedMs) {
  if (!session || !(pausedMs > 0)) return session;
  return { ...session, endsAt: session.endsAt + pausedMs };
}

/**
 * Which ending fits the time of day: "night" from 6 PM to 5 AM, else "bye".
 * The sunset scene is the same; only the words change.
 */
export function endingFor(hour) {
  return hour >= 18 || hour < 5 ? "night" : "bye";
}

/** What the ending screen says, in the grown-up's language mode. */
export function endingCaption(kind, name, mode) {
  const n = name ? `, ${name}` : "";
  const hi = kind === "night" ? `Shubh ratri${n}` : `Phir milenge${n}`;
  const en = kind === "night" ? "Good night" : "See you soon";
  if (mode === "hi") return hi;
  if (mode === "en") return kind === "night" ? `Good night${n}` : `See you soon${n}`;
  return `${hi} · ${en}`;
}

/* ---------------- silly surprises (Dec 16, 2026) ---------------- */

/**
 * Now and then a found friend does something silly: it sneezes, gets the
 * hiccups, a hat drops onto its head, or a second friend pops out of the
 * same hiding place. At 2 to 3, things going a little wrong in a safe way
 * is the funniest thing there is, and it keeps Peekaboo fresh.
 */
export const SURPRISES = ["sneeze", "hiccup", "hat", "buddy"];
/** Finds between surprises: never closer than this, so they stay special. */
export const SURPRISE_MIN_GAP = 3;
/** ...and never further apart than this, so every child meets one soon. */
export const SURPRISE_MAX_GAP = 5;

/**
 * Should this find bring a surprise, and which one? `finds` counts finds so
 * far including this one; `lastFind` is the find of the last surprise (0 if
 * none yet), and `lastKind` its kind. Returns a kind from SURPRISES or null.
 * Never two surprises close together, never the same one twice in a row.
 */
export function surpriseFor(finds, lastFind = 0, lastKind = null, rng = Math.random) {
  const gap = finds - lastFind;
  if (!(gap >= SURPRISE_MIN_GAP)) return null;
  if (gap < SURPRISE_MAX_GAP && rng() >= 0.5) return null;
  const pool = SURPRISES.filter((k) => k !== lastKind);
  return pool[Math.min(pool.length - 1, Math.floor(rng() * pool.length))];
}

/** The friend who pops out to say hi in a "buddy" surprise: any other animal. */
export function buddyFor(animalId, rng = Math.random, pool = ANIMALS) {
  const others = pool.filter((a) => a.id !== animalId);
  return others[Math.min(others.length - 1, Math.floor(rng() * others.length))].id;
}

const SURPRISE_TIPS = {
  sneeze: { hi: 'Saath mein bolo: "Aaa-chhoo!"', deva: 'साथ में बोलो: "आ-छू!"', en: 'Say "Aaa-choo!" together' },
  hiccup: { hi: '"Hichki!" Saath mein hanso', deva: '"हिचकी!" साथ में हँसो', en: '"Hic!" Giggle together' },
  hat:    { hi: 'Poochho: "Topi kiski hai?"', deva: 'पूछो: "टोपी किसकी है?"', en: 'Ask: "Whose hat is that?"' },
  buddy:  { hi: 'Poochho: "Yeh kaun aaya?"', deva: 'पूछो: "यह कौन आया?"', en: 'Ask: "Who came to play?"' }
};

/** The grown-up's line for a surprise, like coplayPrompt: [{ lang, text, deva? }]. */
export function surprisePrompt(kind, mode) {
  const tip = SURPRISE_TIPS[kind];
  if (!tip) return [];
  return tipLines(mode, tip);
}

/* ---------------- bubbles (Dec 16, 2026) ---------------- */

/**
 * A bubble wand sits in the grass. A tap blows a handful of soft bubbles
 * that drift up across the meadow; a tap on a bubble pops it, and every
 * third pop turns into a butterfly. Bubbles move slowly and are big, so
 * small, unsure fingers catch them; a bubble nobody pops just floats away.
 */
/** Most bubbles on screen at once, so a cheap phone stays smooth. */
export const MAX_BUBBLES = 12;
/** Bubbles per tap on the wand. */
export const BUBBLES_PER_BLOW = 5;
/** Smallest bubble, in px: about a toddler's fingertip and then some. */
export const MIN_BUBBLE_PX = 48;
export const MAX_BUBBLE_PX = 76;
/** How long a bubble floats before it drifts off, in ms. */
export const MIN_BUBBLE_MS = 5000;
export const MAX_BUBBLE_MS = 8000;
/** Every Nth pop becomes a butterfly. */
export const BUTTERFLY_EVERY = 3;
/** A wand tap within this time of the last one blows nothing new. */
export const WAND_REST_MS = 600;

/**
 * Bubble colours, as hues: pink, orange, yellow, green, purple and blue.
 * Pale outlines vanished against the light blue sky (100 testers, Dec 16),
 * so each bubble now has a real colour; one blow brings different ones.
 */
export const BUBBLE_HUES = [330, 28, 48, 130, 275, 205];

/**
 * The bubbles for one blow of the wand, given how many are already on
 * screen. Each: { size px, dx px sideways drift, rise (share of the screen
 * height), ms, delay ms, hue }. Never more than MAX_BUBBLES on screen.
 */
export function bubbleBatch(onScreen = 0, rng = Math.random) {
  const n = Math.max(0, Math.min(BUBBLES_PER_BLOW, MAX_BUBBLES - onScreen));
  const between = (lo, hi) => Math.round(lo + rng() * (hi - lo));
  const firstHue = Math.floor(rng() * BUBBLE_HUES.length) % BUBBLE_HUES.length;
  return Array.from({ length: n }, (_, i) => ({
    hue: BUBBLE_HUES[(firstHue + i) % BUBBLE_HUES.length],
    size: between(MIN_BUBBLE_PX, MAX_BUBBLE_PX),
    dx: between(30, 260) * (rng() < 0.25 ? -0.3 : 1),
    rise: Math.round((0.55 + rng() * 0.3) * 100) / 100,
    ms: between(MIN_BUBBLE_MS, MAX_BUBBLE_MS),
    delay: i * 180
  }));
}

/** Does this pop (1st, 2nd, 3rd...) turn into a butterfly? */
export function popMakesButterfly(popCount) {
  return popCount > 0 && popCount % BUTTERFLY_EVERY === 0;
}

/* ---------------- rain and rainbow (Dec 16, 2026) ---------------- */

/**
 * Three taps on a cloud within a few seconds bring a gentle shower: the
 * cloud turns grey, soft drops fall, flowers pop up on the grass where they
 * land, and when the rain stops a rainbow comes out. A big change in the
 * world from a small tap, and something a child sees every monsoon.
 */
/** Taps on the clouds that count towards a shower, and how close together. */
export const RAIN_TAPS = 3;
export const RAIN_TAP_WINDOW_MS = 5000;
/** How long it rains, how long the rainbow stays, and the rest before the next shower. */
export const RAIN_MS = 4000;
export const RAINBOW_MS = 5000;
export const RAIN_REST_MS = 12000;
/** Flowers on the grass at most; the oldest fade when new ones come. */
export const MAX_FLOWERS = 9;
/** Flowers that pop up per shower. */
export const FLOWERS_PER_RAIN = 3;
export const RAIN_FLOWERS = ["🌼", "🌸", "🌷"];

/**
 * Is it time for a shower? `taps` are the times of recent cloud taps
 * (this one included), `lastRainAt` the start of the last shower (0 if none).
 */
export function rainDue(taps, now, lastRainAt = 0) {
  if (lastRainAt && now - lastRainAt < RAIN_MS + RAINBOW_MS + RAIN_REST_MS) return false;
  const recent = (taps || []).filter((t) => now - t <= RAIN_TAP_WINDOW_MS && t <= now);
  return recent.length >= RAIN_TAPS;
}

/**
 * Where this shower's flowers pop up on the grass: { x, y } as shares of the
 * grass (0 to 1), kept away from the edges and the bottom buttons, and a
 * flower kind for each.
 */
export function rainFlowers(rng = Math.random, count = FLOWERS_PER_RAIN) {
  return Array.from({ length: count }, (_, i) => ({
    x: Math.round((0.12 + ((i + rng()) / count) * 0.76) * 100) / 100,
    y: Math.round((0.08 + rng() * 0.3) * 100) / 100,
    kind: RAIN_FLOWERS[Math.min(RAIN_FLOWERS.length - 1, Math.floor(rng() * RAIN_FLOWERS.length))]
  }));
}

const RAIN_TIP = { hi: 'Saath mein bolo: "Tip tip tip!"', deva: 'साथ में बोलो: "टिप टिप टिप!"', en: 'Make rain sounds: "Pitter patter!"' };

/** The grown-up's line while it rains, like coplayPrompt: [{ lang, text, deva? }]. */
export function rainPrompt(mode) {
  return tipLines(mode, RAIN_TIP);
}

/*
 * The rain was a secret most grown-ups never found (100 testers, Dec 16).
 * If it hasn't rained yet, the game shows a small hint after a little play:
 * a cloud bounces with a pointing hand, and the grown-up's line says what
 * to do. At most twice a session, and never once it has rained.
 */
/** Play time before the first cloud hint. */
export const CLOUD_HINT_FIRST_MS = 30000;
/** Time between the first and second hint. */
export const CLOUD_HINT_AGAIN_MS = 120000;
export const MAX_CLOUD_HINTS = 2;
/** How long the hint line stays in the sky. */
export const CLOUD_HINT_MS = 6000;

/** Is a cloud hint due? playedMs: play so far; shown: hints so far; rained: has it rained this session. */
export function cloudHintDue(playedMs, shown = 0, rained = false) {
  if (rained || !(shown < MAX_CLOUD_HINTS) || !Number.isFinite(playedMs)) return false;
  return playedMs >= CLOUD_HINT_FIRST_MS + shown * CLOUD_HINT_AGAIN_MS;
}

const CLOUD_TIP = { hi: "Badal ko 3 baar chhuo: baarish!", deva: "बादल को 3 बार छुओ: बारिश!", en: "Tap a cloud 3 times: rain!" };

/** The grown-up's line for the cloud hint, like coplayPrompt: [{ lang, text, deva? }]. */
export function cloudHintPrompt(mode) {
  return tipLines(mode, CLOUD_TIP);
}

/* ---------------- copy me moves (Dec 16, 2026) ---------------- */

/**
 * Now and then, after a find, the friend does a big move and invites the
 * child to copy it: "Stomp like the elephant!". The game waits while the
 * child and grown-up stomp, jump or flap, then the friend cheers. It never
 * checks or judges whether the child did it.
 */
/** No sooner than this many finds after the last copy-me... */
export const COPY_MIN_GAP = 4;
/** ...and no later than this, so every child meets one soon. */
export const COPY_MAX_GAP = 6;
/** The earliest find that can bring one (the first finds are for finding). */
export const COPY_FIRST_FIND = 2;
/** How long the friend keeps moving while everyone copies, then the cheer. */
export const COPY_MS = 4500;

/**
 * Should this find bring a copy-me? `finds` counts finds including this
 * one, `lastCopyFind` is the find of the last one (0 if none), and
 * `surprise` is whether this find already has a silly surprise (never both).
 */
export function copyDue(finds, lastCopyFind = 0, surprise = false, rng = Math.random) {
  if (surprise || !(finds >= COPY_FIRST_FIND)) return false;
  const gap = lastCopyFind ? finds - lastCopyFind : finds + COPY_MIN_GAP - COPY_FIRST_FIND;
  if (!(gap >= COPY_MIN_GAP)) return false;
  if (gap >= COPY_MAX_GAP) return true;
  return rng() < 0.5;
}

/** The friend's own move for a copy-me (a class name suffix), or null. */
export function copyMoveFor(animalId) {
  return COPY_MOVES[animalId]?.move || null;
}

const COPY_TIP = { hi: "Aap bhi saath mein karo!", deva: "आप भी साथ में करो!", en: "Do the move together!" };

/** The grown-up's line during a copy-me, like coplayPrompt: [{ lang, text, deva? }]. */
export function copyPrompt(mode) {
  return tipLines(mode, COPY_TIP);
}

/* ---------------- a found friend fills the sky (Dec 17, 2026) ---------------- */

/*
 * A found friend used to pop up small, half over the house and the bush,
 * with the top half of the phone empty. Now it springs up out of its hiding
 * place into the open sky above all the hiding places, big, standing on top
 * of the scenery and clear of the grown-up's line.
 */
/** The found friend's size, as a share of the screen's shorter side... */
export const FOUND_SIZE_SHARE = 0.46;
/** ...but no bigger than this, and no smaller than this, in px. */
export const MAX_FOUND_PX = 240;
export const MIN_FOUND_PX = 120;
/** How far its feet tuck down over the top of the hiding places, in px. */
export const FOUND_TUCK_PX = 10;
/** Room kept free at the screen's sides, in px. */
export const FOUND_SIDE_PX = 8;

/**
 * Where a found friend goes. All in page pixels:
 *   spot: the hiding place's box { left, top, width, height } (untransformed)
 *   peekerSize: the friend's drawn size at scale 1
 *   bottomShare: how far up the spot the friend's box sits (CSS bottom: 30%)
 *   sceneryTop: the top of the hiding places (the whole row, or rows)
 *   skyTop: the highest the friend may reach (below the buttons and the grown-up's line)
 *   viewWidth, viewHeight: the screen
 * Returns { dx, dy, scale, size }: the move from its resting place, and its size.
 */
export function friendLift({ spot, peekerSize, bottomShare = 0.3, sceneryTop, skyTop = 0, viewWidth, viewHeight }) {
  const fallback = { dx: 0, dy: 0, scale: 1, size: peekerSize || 0 };
  const nums = [spot?.left, spot?.top, spot?.width, spot?.height, peekerSize, sceneryTop, viewWidth, viewHeight];
  if (!nums.every(Number.isFinite) || !(peekerSize > 0)) return fallback;
  const room = sceneryTop + FOUND_TUCK_PX - skyTop;
  const wanted = Math.min(MAX_FOUND_PX, Math.min(viewWidth, viewHeight) * FOUND_SIZE_SHARE);
  const size = Math.round(Math.max(Math.min(MIN_FOUND_PX, wanted), Math.min(wanted, room)));
  // Feet on top of the scenery; if there isn't room, as high as allowed.
  let top = sceneryTop + FOUND_TUCK_PX - size;
  if (top < skyTop) top = skyTop;
  const half = size / 2;
  const spotCx = spot.left + spot.width / 2;
  const cx = Math.min(Math.max(spotCx, half + FOUND_SIDE_PX), Math.max(half + FOUND_SIDE_PX, viewWidth - half - FOUND_SIDE_PX));
  const cy = top + half;
  // Its resting centre: horizontally in the spot's middle, its box's bottom bottomShare up the spot.
  const restCy = spot.top + spot.height * (1 - bottomShare) - peekerSize / 2;
  return {
    dx: Math.round(cx - spotCx),
    dy: Math.round(cy - restCy),
    scale: Math.round((size / peekerSize) * 1000) / 1000,
    size
  };
}
