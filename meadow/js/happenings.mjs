/* =========================================================
   Meadow Day — a new happening about once a minute (Dec 19, 2026)

   In the first real-phone playtest the child asked for other apps after a
   few minutes. So while a child plays, something small and new comes into
   the meadow on its own about once a minute: a balloon floats in, two
   butterflies flutter by, a ball rolls in, a little bird hops over, or a
   toy plane drifts across the sky. A tap makes it wiggle, play its own
   sound and say its name, then a little line about it.

   Nothing is lost if it is left alone: after a while it drifts gently
   back the way it came. No countdown, no score, no failure sound.
   It never covers an animal, the Feed wish bubble, today's visitor or the
   grown-up buttons: its whole path, from the edge of the screen to where
   it rests, is kept clear of them (happeningPlace).

   Which one comes is picked on the phone (a shuffled bag kept in
   localStorage, so none comes twice in a row). Nothing is sent anywhere.
   Art is drawn in SVG here and sounds are made in code: no files.

   Pure module (no DOM), so tests can import it under Node. It imports
   nothing, so the page never loads a second copy of another module.
   ========================================================= */

/** localStorage key for the bag of happenings still to come. */
export const HAPPENING_KEY = "meadowDay.happening";

/* ---------------- timing (play time: pauses don't count) ---------------- */

/** The first happening comes after about a minute of play. */
export const HAPPENING_FIRST_MS = 55000;
/** Then one about every minute, give or take ten seconds, so it never feels like a clock. */
export const HAPPENING_GAP_MIN_MS = 50000;
export const HAPPENING_GAP_MAX_MS = 70000;
/** When nothing fits on the screen right now, look again after this much play. */
export const HAPPENING_RETRY_MS = 10000;
/** Left alone, it stays this long before it drifts away. */
export const HAPPENING_STAY_MS = 15000;
/** After a tap, it stays at least this much longer, so it never leaves in the middle of play. */
export const HAPPENING_LINGER_MS = 8000;
/** A tap sooner than this after the last sound still wiggles, but makes no new sound, so mashing never piles sounds up. */
export const HAPPENING_REST_MS = 500;
/** How long it takes to come in, and to drift away. */
export const HAPPENING_ARRIVE_MS = 2600;
export const HAPPENING_LEAVE_MS = 3000;
/** How long the grown-up's line about it stays before the moment's own line returns. */
export const HAPPENING_TIP_MS = 6000;

/** Play time until the next one: a whole number of ms between the gap limits. */
export function happeningGap(rng = Math.random) {
  const r = Number(rng());
  const f = Number.isFinite(r) ? Math.min(Math.max(r, 0), 1) : 0.5;
  return Math.round(HAPPENING_GAP_MIN_MS + f * (HAPPENING_GAP_MAX_MS - HAPPENING_GAP_MIN_MS));
}

/**
 * Is it time for something new to come in?
 *   playedMs: play so far; dueAt: play time it is due at
 *   onScreen: one is already here (only one at a time)
 *   busy: a friend's moment or the rain is still going on (it waits, then comes)
 *   away: the grown-ups panel or recorder is open, the phone is away, or play is over
 */
export function happeningDue({ playedMs, dueAt, onScreen = false, busy = false, away = false } = {}) {
  if (!Number.isFinite(playedMs) || !Number.isFinite(dueAt)) return false;
  if (onScreen || busy || away) return false;
  return playedMs >= dueAt;
}

/** After one leaves, the next never comes sooner than this, so the meadow has quiet moments too. */
export const HAPPENING_QUIET_MS = 15000;

/**
 * Play time the next one is due at: about a minute after the last one
 * came (not after it left), and never right after one has gone.
 */
export function nextHappeningAt(arrivedAt, playedMs, rng = Math.random) {
  const after = Number.isFinite(playedMs) ? playedMs + HAPPENING_QUIET_MS : HAPPENING_FIRST_MS;
  return Number.isFinite(arrivedAt) ? Math.max(arrivedAt + happeningGap(rng), after) : after;
}

/**
 * Play time it drifts away at: a while after it came, and never sooner
 * than a little while after the last tap.
 */
export function happeningLeavesAt(arrivedAt, lastTapAt = null) {
  if (!Number.isFinite(arrivedAt)) return NaN;
  const alone = arrivedAt + HAPPENING_STAY_MS;
  return Number.isFinite(lastTapAt) ? Math.max(alone, lastTapAt + HAPPENING_LINGER_MS) : alone;
}

/** Does this tap get a sound? Not when the last one was under HAPPENING_REST_MS ago. */
export function happeningSoundDue(lastSoundAt, now, restMs = HAPPENING_REST_MS) {
  if (!Number.isFinite(now)) return false;
  if (!Number.isFinite(lastSoundAt) || lastSoundAt <= 0) return true;
  return now - lastSoundAt >= restMs;
}

/* ---------------- what can happen ---------------- */

/**
 * Each happening, in Hindi (Roman and Devanagari, which the phone's Hindi
 * voice reads) and English. `where` is where it may go: "sky" or "ground",
 * in order of choice. `prompt` is the grown-up's line when it arrives.
 */
export const HAPPENINGS = [
  {
    id: "balloon", where: ["sky"], reach: 0.18,
    hi: "Gubbara", deva: "गुब्बारा", en: "Balloon",
    line: { hi: "Laal gubbara upar ud raha hai!", deva: "लाल गुब्बारा ऊपर उड़ रहा है!", en: "The red balloon floats up high!" },
    prompt: { hi: "Dekho, gubbara aaya! Saath mein gubbare ki taraf ishaara karo.", deva: "देखो, गुब्बारा आया! साथ में गुब्बारे की तरफ़ इशारा करो।", en: "Look, a balloon! Point to it together." }
  },
  {
    id: "butterflies", where: ["sky", "ground"], reach: 0.2,
    hi: "Titliyan", deva: "तितलियाँ", en: "Butterflies",
    line: { hi: "Titliyan udti hain, phur phur!", deva: "तितलियाँ उड़ती हैं, फुर फुर!", en: "Butterflies go flutter flutter!" },
    prompt: { hi: "Titliyan aayin! Haath hilao, phur phur.", deva: "तितलियाँ आईं! हाथ हिलाओ, फुर फुर।", en: "Butterflies! Flap your hands together." }
  },
  {
    id: "ball", where: ["ground"], reach: 0.32,
    hi: "Gend", deva: "गेंद", en: "Ball",
    line: { hi: "Gend uchhal rahi hai, dhap dhap!", deva: "गेंद उछल रही है, धप धप!", en: "The ball goes bounce, bounce!" },
    prompt: { hi: "Gend aayi! Poochho: gend kahan hai?", deva: "गेंद आई! पूछो: गेंद कहाँ है?", en: "A ball! Ask: where is the ball?" }
  },
  {
    id: "bird", where: ["ground", "sky"], reach: 0.24,
    hi: "Chidiya", deva: "चिड़िया", en: "Bird",
    line: { hi: "Chidiya boli, choon choon!", deva: "चिड़िया बोली, चूँ चूँ!", en: "The little bird says tweet tweet!" },
    prompt: { hi: "Chidiya aayi! Saath mein bolo: choon choon.", deva: "चिड़िया आई! साथ में बोलो: चूँ चूँ।", en: "A little bird! Say tweet tweet together." }
  },
  {
    id: "plane", where: ["sky"], reach: 0.16,
    hi: "Hawai jahaz", deva: "हवाई जहाज़", en: "Aeroplane",
    line: { hi: "Hawai jahaz upar udta hai, zoom!", deva: "हवाई जहाज़ ऊपर उड़ता है, ज़ूम!", en: "The plane goes zoom, way up high!" },
    prompt: { hi: "Hawai jahaz! Haath faila ke udo.", deva: "हवाई जहाज़! हाथ फैला के उड़ो।", en: "A plane! Spread your arms and fly together." }
  }
];

export const HAPPENING_IDS = HAPPENINGS.map((h) => h.id);
export const happeningById = Object.fromEntries(HAPPENINGS.map((h) => [h.id, h]));

/* ---------------- which one comes ---------------- */

function shuffled(items, rng) {
  const a = items.slice();
  for (let i = a.length - 1; i > 0; i--) {
    const r = Number(rng());
    const j = Math.floor((Number.isFinite(r) ? Math.min(Math.max(r, 0), 0.999999) : 0) * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

/** Reads what localStorage held; anything odd gives a fresh start. */
export function parseHappeningState(raw) {
  let s = raw;
  if (typeof raw === "string") {
    try { s = JSON.parse(raw); } catch { s = null; }
  }
  if (!s || typeof s !== "object") return { bag: [], last: null };
  const bag = Array.isArray(s.bag) ? s.bag.filter((id, i, all) => HAPPENING_IDS.includes(id) && all.indexOf(id) === i) : [];
  const last = HAPPENING_IDS.includes(s.last) ? s.last : null;
  return { bag, last };
}

/**
 * The bag for this time, and the order to try happenings in. The bag is a
 * shuffle of all of them; each one leaves the bag when it comes, so every
 * one comes round before any comes again. A new bag never starts with the
 * one that came last. If nothing left in the bag fits on the screen right
 * now, the others are tried after it (the one that came last, last of all).
 * Returns { bag, order }.
 */
export function happeningOrder(saved, rng = Math.random) {
  const { bag: kept, last } = parseHappeningState(saved);
  let bag = kept.filter((id) => id !== last);
  if (!bag.length) {
    bag = shuffled(HAPPENING_IDS, rng);
    if (bag[0] === last) bag.push(bag.shift());
  }
  const others = shuffled(HAPPENING_IDS.filter((id) => !bag.includes(id) && id !== last), rng);
  const order = [...bag.filter((id) => id !== last), ...others, ...(last && HAPPENING_IDS.includes(last) ? [last] : [])];
  return { bag, order };
}

/** What to store after `id` came out of `bag`: the bag without it. */
export function afterHappening(bag, id) {
  const list = Array.isArray(bag) ? bag.filter((x) => HAPPENING_IDS.includes(x)) : [];
  if (!HAPPENING_IDS.includes(id)) return { bag: list, last: null };
  return { bag: list.filter((x) => x !== id), last: id };
}

/* ---------------- where it goes ---------------- */

/** Its size, as a share of the screen's shorter side, within these limits (px). Big enough for a small finger. */
export const HAPPENING_SHARE = 0.17;
export const HAPPENING_MIN_PX = 56;
export const HAPPENING_MAX_PX = 104;
/** Room kept between its path and anything it must not cover (px). */
export const HAPPENING_GAP_PX = 6;
/** Room kept at the screen's sides when it rests (px). */
export const HAPPENING_EDGE_PX = 8;

/** Do two boxes { left, top, right, bottom } overlap? */
export function boxesOverlap(a, b) {
  return a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom;
}

const isBox = (r) => r && ["left", "top", "right", "bottom"].every((k) => Number.isFinite(r[k])) && r.right > r.left && r.bottom > r.top;
const pad = (r, p) => ({ left: r.left - p, top: r.top - p, right: r.right + p, bottom: r.bottom + p });

/** How far its moves may carry the drawing past its box, as a share of its size: down and to the sides (up is each one's `reach`). */
export const HAPPENING_DROP = 0.08;
export const HAPPENING_SIDE = 0.08;

/**
 * The box it can reach while it rests: its own box, with room above for
 * its hops and bounces (`reach`) and a little below and to the sides.
 */
export function happeningReachBox(plan) {
  if (!plan || ![plan.left, plan.top, plan.size].every(Number.isFinite)) return null;
  const h = happeningById[plan.id] || { reach: 0.25 };
  const { left, top, size } = plan;
  return {
    left: left - size * HAPPENING_SIDE,
    top: top - size * h.reach,
    right: left + size * (1 + HAPPENING_SIDE),
    bottom: top + size * (1 + HAPPENING_DROP)
  };
}

/**
 * The whole strip it travels through: from just off its side of the
 * screen to where it rests, as high as its hops reach. If this strip is
 * clear, it never passes over anything on its way in, at rest or on its
 * way out, however it wiggles.
 */
export function happeningSweep(plan, viewWidth) {
  const r = happeningReachBox(plan);
  if (!r) return null;
  return plan.from === "right"
    ? { ...r, right: viewWidth + plan.size }
    : { ...r, left: -plan.size };
}

/**
 * Where it comes in and rests, in page pixels.
 *   id: which happening (its `where` says sky or ground, in order of choice)
 *   layout:
 *     viewWidth, viewHeight: the screen
 *     top: the highest it may go (just under the grown-up buttons)
 *     skyBottom: where the sky meets the grass
 *     bottom: the lowest it may go (above the game buttons and the phone's edge)
 *     avoid: boxes its path must never cover (animals, the wish bubble,
 *       today's visitor, the grown-up buttons, the hiding places, the tray...)
 *     prefer: boxes best kept clear too (the sun, the kite, the clouds);
 *       only given up when nothing else fits
 * Returns { id, left, top, size, from: "left" | "right", where }, or null when
 * nothing fits right now (then it simply comes a little later).
 */
export function happeningPlace(id, layout = {}, rng = Math.random) {
  const h = happeningById[id];
  const { viewWidth, viewHeight, top, skyBottom, bottom } = layout;
  if (!h || ![viewWidth, viewHeight, top, skyBottom, bottom].every(Number.isFinite) || viewWidth <= 0 || viewHeight <= 0) return null;
  const strict = (Array.isArray(layout.avoid) ? layout.avoid : []).filter(isBox).map((r) => pad(r, HAPPENING_GAP_PX));
  const soft = (Array.isArray(layout.prefer) ? layout.prefer : []).filter(isBox).map((r) => pad(r, HAPPENING_GAP_PX));
  const size = Math.round(Math.min(HAPPENING_MAX_PX, Math.max(HAPPENING_MIN_PX, Math.min(viewWidth, viewHeight) * HAPPENING_SHARE)));
  if (viewWidth < size + 2 * HAPPENING_EDGE_PX) return null;
  const high = Math.max(0, top);
  const low = Math.min(viewHeight, bottom);
  const bands = {
    sky: [high, Math.min(low, skyBottom)],
    ground: [Math.max(high, skyBottom), low]
  };
  const step = Math.max(8, Math.round(size / 3));
  const spots = [0.14, 0.3, 0.5, 0.7, 0.86];
  for (const boxes of [[...strict, ...soft], strict]) {
    for (const where of h.where) {
      // Room above for its hops, so even its highest bounce stays under the grown-up buttons.
      const b0 = bands[where][0] + Math.ceil(size * h.reach);
      const b1 = bands[where][1];
      if (!(b1 - b0 >= size)) continue;
      const tops = [];
      for (let t = b0; t + size <= b1; t += step) tops.push(Math.round(t));
      const tries = [];
      for (const t of tops) {
        for (const f of spots) {
          const left = Math.round(Math.min(viewWidth - size - HAPPENING_EDGE_PX, Math.max(HAPPENING_EDGE_PX, f * viewWidth - size / 2)));
          const near = left + size / 2 < viewWidth / 2 ? "left" : "right";
          tries.push({ id, left, top: t, size, from: near, where }, { id, left, top: t, size, from: near === "left" ? "right" : "left", where });
        }
      }
      // Shuffled, so it turns up in a different place each time.
      for (const plan of shuffled(tries, rng)) {
        const sweep = happeningSweep(plan, viewWidth);
        if (!boxes.some((r) => boxesOverlap(sweep, r))) return plan;
      }
    }
  }
  return null;
}

/**
 * Which happening comes now and where: the next in the bag that fits on
 * the screen right now. Returns { id, plan, state } (state is what to
 * store), or null when none fits (then try again a little later).
 */
export function chooseHappening(saved, layout, rng = Math.random) {
  const { bag, order } = happeningOrder(saved, rng);
  for (const id of order) {
    const plan = happeningPlace(id, layout, rng);
    if (plan) return { id, plan, state: afterHappening(bag, id) };
  }
  return null;
}

/** Is it still clear where it rests, or has something (a new friend, a moved visitor) come in its way? */
export function happeningStillClear(rest, avoid = []) {
  if (!isBox(rest)) return false;
  return !(Array.isArray(avoid) ? avoid : []).filter(isBox).some((r) => boxesOverlap(rest, r));
}

/* ---------------- what a tap does ---------------- */

/**
 * What the narrator says on the n-th tap (1, 2, 3...), in the moment's
 * language(s): its name first ("Gubbara!"), then its line, and so on.
 * Returns [{ text, lang }] with Hindi in Devanagari for the phone's voice.
 */
export function happeningSpeech(id, tapCount, langs) {
  const h = happeningById[id];
  if (!h || !Array.isArray(langs) || !(tapCount >= 1)) return [];
  const naming = tapCount % 2 === 1;
  return langs
    .filter((l) => l === "hi" || l === "en")
    .map((l) => {
      if (naming) return { text: l === "hi" ? `${h.deva}!` : `${h.en}!`, lang: l };
      return { text: l === "hi" ? h.line.deva : h.line.en, lang: l };
    });
}

/**
 * The tap count that picks the language in "Both": a name and its line
 * (taps 1 and 2, 3 and 4...) share one language.
 */
export function happeningTurn(tapCount) {
  return Math.max(0, Math.floor((tapCount - 1) / 2));
}

/** The grown-up's line when it arrives, like coplayPrompt in logic.mjs: [{ lang, text, deva? }], Hindi first in "both". */
export function happeningPrompt(id, mode) {
  const h = happeningById[id];
  if (!h) return [];
  const langs = mode === "hi" ? ["hi"] : mode === "en" ? ["en"] : ["hi", "en"];
  return langs.map((l) => (l === "hi" ? { lang: "hi", text: h.prompt.hi, deva: h.prompt.deva } : { lang: "en", text: h.prompt.en }));
}

/* ---------------- movement (Web Animations keyframes) ---------------- */

/** How it comes in: from `dx` px to its place, each in its own way. */
export function arriveFrames(id, dx) {
  const d = Math.round(Number(dx) || 0);
  if (id === "ball") {
    // Rolls in: turns as it goes, with a little bounce at the end.
    const turns = Math.round((d / 100) * 180);
    return [
      { transform: `translate(${d}px, 0) rotate(${turns}deg)`, opacity: 0 },
      { transform: `translate(${Math.round(d * 0.8)}px, 0) rotate(${Math.round(turns * 0.8)}deg)`, opacity: 1, offset: 0.15 },
      { transform: "translate(0, 0) rotate(0deg)", offset: 0.8 },
      { transform: "translate(0, -12%) rotate(0deg)", offset: 0.9 },
      { transform: "translate(0, 0) rotate(0deg)", opacity: 1 }
    ];
  }
  if (id === "bird") {
    // Little hops in.
    return [
      { transform: `translate(${d}px, 0)`, opacity: 0 },
      { transform: `translate(${Math.round(d * 0.75)}px, -14%)`, opacity: 1, offset: 0.2 },
      { transform: `translate(${Math.round(d * 0.5)}px, 0)`, offset: 0.4 },
      { transform: `translate(${Math.round(d * 0.25)}px, -14%)`, offset: 0.6 },
      { transform: "translate(0, 0)", offset: 0.8 },
      { transform: "translate(0, -8%)", offset: 0.9 },
      { transform: "translate(0, 0)", opacity: 1 }
    ];
  }
  // Balloon, butterflies and plane float in on a gentle wave.
  return [
    { transform: `translate(${d}px, 6%)`, opacity: 0 },
    { transform: `translate(${Math.round(d * 0.7)}px, -6%)`, opacity: 1, offset: 0.3 },
    { transform: `translate(${Math.round(d * 0.3)}px, 6%)`, offset: 0.65 },
    { transform: "translate(0, 0)", opacity: 1 }
  ];
}

/** How it drifts away: gently back the way it came, fading at the end. */
export function leaveFrames(id, dx) {
  const d = Math.round(Number(dx) || 0);
  if (id === "ball") {
    const turns = Math.round((d / 100) * 180);
    return [
      { transform: "translate(0, 0) rotate(0deg)", opacity: 1 },
      { transform: `translate(${Math.round(d * 0.6)}px, 0) rotate(${Math.round(turns * 0.6)}deg)`, opacity: 1, offset: 0.6 },
      { transform: `translate(${d}px, 0) rotate(${turns}deg)`, opacity: 0 }
    ];
  }
  const lift = id === "bird" ? "0" : "-6%";
  return [
    { transform: "translate(0, 0)", opacity: 1 },
    { transform: `translate(${Math.round(d * 0.6)}px, ${lift})`, opacity: 1, offset: 0.6 },
    { transform: `translate(${d}px, 0)`, opacity: 0 }
  ];
}

/** Its gentle "alive" movement while it rests. */
export function idleFrames(id) {
  if (id === "ball") return [{ transform: "scale(1, 1)" }, { transform: "scale(1.03, 0.97)" }, { transform: "scale(1, 1)" }];
  if (id === "bird") return [{ transform: "rotate(0deg)" }, { transform: "rotate(-5deg)" }, { transform: "rotate(0deg)" }, { transform: "rotate(4deg)" }, { transform: "rotate(0deg)" }];
  return [{ transform: "translateY(0)" }, { transform: "translateY(-7%)" }, { transform: "translateY(0)" }];
}

/** Its happy move on a tap: plays at once, every tap. */
export function tapFrames(id) {
  switch (id) {
    case "balloon":
      return [{ transform: "scale(1) translateY(0)" }, { transform: "scale(1.15, 0.9) translateY(4%)" }, { transform: "scale(0.95, 1.08) translateY(-16%)" }, { transform: "scale(1) translateY(0)" }];
    case "butterflies":
      return [{ transform: "translate(0, 0) rotate(0deg)" }, { transform: "translate(5%, -16%) rotate(8deg)" }, { transform: "translate(-5%, -10%) rotate(-8deg)" }, { transform: "translate(0, 0) rotate(0deg)" }];
    case "ball":
      return [{ transform: "translateY(0) scale(1, 1)" }, { transform: "translateY(0) scale(1.15, 0.85)" }, { transform: "translateY(-30%) scale(0.95, 1.05)" }, { transform: "translateY(0) scale(1.1, 0.9)" }, { transform: "translateY(0) scale(1, 1)" }];
    case "bird":
      return [{ transform: "translateY(0)" }, { transform: "translateY(-20%)" }, { transform: "translateY(0)" }, { transform: "translateY(-12%)" }, { transform: "translateY(0)" }];
    case "plane":
      return [{ transform: "rotate(0deg) translateY(0)" }, { transform: "rotate(-14deg) translateY(-12%)" }, { transform: "rotate(10deg) translateY(-6%)" }, { transform: "rotate(0deg) translateY(0)" }];
    default:
      return [{ transform: "scale(1)" }, { transform: "scale(1.12)" }, { transform: "scale(1)" }];
  }
}

/* ---------------- sounds, made in code ---------------- */

// Same rules as sounds.mjs: soft waves, fade-ins, quiet, middle pitches, short.
const n = (freq, to, start, dur, gain, wave = "sine", attack = 0.02) => ({ freq, to, start, dur, gain, wave, attack });

const SOUNDS = {
  // A soft rising "whoo" as it bobs up.
  balloon: () => [n(330, 560, 0, 0.32, 0.07, "sine", 0.05), n(560, 660, 0.3, 0.14, 0.05, "sine", 0.02)],
  // Light little flutters.
  butterflies: () => [0, 0.09, 0.18, 0.27, 0.36].map((s, i) => n(880 + i * 60, 1040 + i * 60, s, 0.06, 0.045, "sine", 0.012)),
  // "Boing, boing": two soft bounces, the second smaller.
  ball: () => [n(260, 420, 0, 0.16, 0.08, "triangle", 0.012), n(300, 460, 0.24, 0.13, 0.06, "triangle", 0.012)],
  // "Chee chee": two tiny chirps.
  bird: () => [n(1250, 1520, 0, 0.07, 0.05, "sine", 0.01), n(1300, 1560, 0.13, 0.07, 0.05, "sine", 0.01)],
  // A soft "zoooom" that rises and falls.
  plane: () => [n(220, 330, 0, 0.45, 0.06, "triangle", 0.08), n(330, 250, 0.45, 0.4, 0.05, "triangle", 0.04)]
};

/** Its own sound for a tap: [{ freq, to, start, dur, gain, wave, attack }]. */
export function happeningNotes(id) {
  const make = SOUNDS[id];
  return make ? make() : [];
}

/** A tiny, quiet "ting-ting" as it comes in, softer than any voice. */
export function happeningArriveNotes() {
  return [n(784, 830, 0, 0.12, 0.035, "sine", 0.02), n(988, 1046, 0.14, 0.16, 0.035, "sine", 0.02)];
}

/* ---------------- drawings ---------------- */

const INK = "#3d2e5c";
const LINE = `stroke="${INK}" stroke-width="3" stroke-linejoin="round" stroke-linecap="round"`;
const eye = (x, y, r = 4.5) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${INK}"/><circle cx="${x + r * 0.35}" cy="${y - r * 0.35}" r="${r * 0.35}" fill="#fff"/>`;
const cheek = (x, y) => `<ellipse cx="${x}" cy="${y}" rx="6" ry="4" fill="#ff8fb8" opacity="0.55"/>`;
const smile = (x, y, w = 8) => `<path d="M${x - w} ${y} Q${x} ${y + w} ${x + w} ${y}" fill="none" stroke="${INK}" stroke-width="2.5" stroke-linecap="round"/>`;

// One butterfly, wings flapping by a gentle squeeze drawn in place (no CSS needed).
const butterfly = (cx, cy, s, a, b) => `
  <g transform="translate(${cx} ${cy}) scale(${s})">
    <g><animateTransform attributeName="transform" type="scale" values="1 1;0.55 1;1 1" dur="0.5s" repeatCount="indefinite"/>
      <path d="M0 0 Q-34 -40 -40 -10 Q-42 8 0 4 Z" fill="${a}" ${LINE}/>
      <path d="M0 0 Q34 -40 40 -10 Q42 8 0 4 Z" fill="${a}" ${LINE}/>
      <path d="M0 4 Q-30 10 -24 30 Q-10 34 0 10 Z" fill="${b}" ${LINE}/>
      <path d="M0 4 Q30 10 24 30 Q10 34 0 10 Z" fill="${b}" ${LINE}/>
      <circle cx="-22" cy="-14" r="5" fill="#fff" opacity="0.7"/><circle cx="22" cy="-14" r="5" fill="#fff" opacity="0.7"/>
    </g>
    <ellipse cx="0" cy="6" rx="5" ry="16" fill="${INK}"/>
    <path d="M-2 -9 Q-8 -22 -14 -24 M2 -9 Q8 -22 14 -24" fill="none" stroke="${INK}" stroke-width="2.5" stroke-linecap="round"/>
  </g>`;

// Each drawing fills a 200 x 200 box; ground things stand on y = 196.
const DRAW = {
  // A round red balloon with a happy face and a curly string.
  balloon: () => `
    <path d="M100 150 Q90 166 104 178 Q116 190 100 198" fill="none" stroke="${INK}" stroke-width="2.5" stroke-linecap="round"/>
    <ellipse cx="100" cy="84" rx="54" ry="64" fill="#ff5d6c" ${LINE}/>
    <path d="M92 146 L108 146 L100 156 Z" fill="#ff5d6c" ${LINE}/>
    <ellipse cx="78" cy="54" rx="10" ry="18" transform="rotate(25 78 54)" fill="#fff" opacity="0.55"/>
    ${eye(84, 86)}${eye(116, 86)}
    ${cheek(76, 102)}${cheek(124, 102)}
    ${smile(100, 104, 10)}`,

  // Two butterflies, an orange one and a pink one.
  butterflies: () => `${butterfly(70, 92, 1, "#ffb347", "#ffd56b")}${butterfly(140, 128, 0.8, "#ff8fc8", "#c59cff")}`,

  // A striped ball with a smile.
  ball: () => `
    <ellipse cx="100" cy="194" rx="48" ry="5" fill="#000" opacity="0.12"/>
    <circle cx="100" cy="140" r="54" fill="#fff6e0" ${LINE}/>
    <path d="M100 86 Q70 140 100 194 Q60 186 48 140 Q56 98 100 86 Z" fill="#4fa3ff"/>
    <path d="M100 86 Q130 140 100 194 Q140 186 152 140 Q144 98 100 86 Z" fill="#ffd23f"/>
    <circle cx="100" cy="140" r="54" fill="none" ${LINE}/>
    <ellipse cx="80" cy="110" rx="9" ry="14" transform="rotate(30 80 110)" fill="#fff" opacity="0.6"/>
    ${eye(86, 140)}${eye(114, 140)}
    ${smile(100, 154, 8)}`,

  // A small round sparrow-like bird.
  bird: () => `
    <path d="M90 196 L94 176 M110 196 L106 176" stroke="#e0a030" stroke-width="4" stroke-linecap="round"/>
    <path d="M44 138 L18 124 L26 150 Z" fill="#a9825a" ${LINE}/>
    <ellipse cx="96" cy="142" rx="54" ry="40" fill="#c99a6a" ${LINE}/>
    <ellipse cx="108" cy="154" rx="34" ry="22" fill="#f6e3c3"/>
    <path d="M60 134 Q84 118 104 140 Q84 156 62 148 Z" fill="#a9825a" ${LINE}/>
    <circle cx="132" cy="108" r="28" fill="#c99a6a" ${LINE}/>
    ${eye(140, 102, 5)}
    ${cheek(134, 120)}
    <path d="M158 104 L176 110 L158 118 Z" fill="#f2a93b" ${LINE}/>`,

  // A friendly toy plane with a face in the window and a spinning propeller.
  plane: () => `
    <path d="M40 88 L28 52 L58 52 L72 88 Z" fill="#ff8a5b" ${LINE}/>
    <ellipse cx="104" cy="104" rx="72" ry="28" fill="#7cc8ff" ${LINE}/>
    <path d="M88 108 L66 160 L98 160 L124 110 Z" fill="#ff8a5b" ${LINE}/>
    <circle cx="146" cy="98" r="14" fill="#fffdf5" ${LINE}/>
    ${eye(142, 96, 3.5)}${eye(152, 96, 3.5)}
    <path d="M140 103 Q147 108 154 103" fill="none" stroke="${INK}" stroke-width="2" stroke-linecap="round"/>
    <circle cx="104" cy="98" r="8" fill="#fffdf5" ${LINE}/><circle cx="78" cy="98" r="8" fill="#fffdf5" ${LINE}/>
    <g transform="translate(180 104)">
      <ellipse cx="0" cy="0" rx="4" ry="26" fill="#ffd23f" ${LINE}>
        <animate attributeName="ry" values="26;6;26" dur="0.35s" repeatCount="indefinite"/>
      </ellipse>
      <circle cx="0" cy="0" r="5" fill="${INK}"/>
    </g>`
};

/** Its drawing as an SVG string ("" for an unknown id). */
export function happeningArt(id) {
  const draw = DRAW[id];
  if (!draw) return "";
  return `<svg class="happening-art happening-${id}" viewBox="0 0 200 200" aria-hidden="true" focusable="false">${draw()}</svg>`;
}
