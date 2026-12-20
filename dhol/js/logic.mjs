/* =========================================================
   Dhol dance party: the rules, as pure data and functions
   No DOM and no audio here, so tests can check that every beat
   is soft enough, the dance follows the child's own speed, and
   nothing ever goes on for long.

   How the party works:
     - Every tap on the big dhol is a beat, and all eight meadow
       friends dance one step to it. Fast taps make a fast dance.
     - When the taps stop, the friends sit down and pant happily
       until the next beat. Nothing is ever "wrong".
     - Holding a finger on the dhol makes a drum roll and everyone
       spins. Letting go (or a few seconds) ends it with a cheer.
     - Tapping the manjira (the little cymbals) is a beat too.
   ========================================================= */

/** The dancers, left to right, back row first. All are Meadow Day friends. */
export const DANCERS = ["cow", "elephant", "monkey", "dog", "cat", "hen", "parrot", "crow"];

/** After this long with no beat, the friends sit down and pant. */
export const REST_AFTER_MS = 2500;
/** A finger held this long on the dhol starts the drum roll. */
export const ROLL_HOLD_MS = 450;
/** Time between drum-roll strokes. */
export const ROLL_STEP_MS = 90;
/** A drum roll never runs longer than this, even if a finger stays down. */
export const MAX_ROLL_MS = 4000;
/** How long the friends cheer after a drum roll. */
export const CHEER_MS = 1600;

/** Dance step length follows the beat, kept between these. */
export const MIN_BEAT_MS = 220;
export const MAX_BEAT_MS = 1100;
export const DEFAULT_BEAT_MS = 600;
/** Only the last few gaps between beats set the speed. */
export const TEMPO_BEATS = 4;

/** The manjira rings along with the dhol on every 4th beat. */
export const CHING_EVERY = 4;

/** Confetti pieces after a drum roll: few, so a cheap phone stays smooth. */
export const MAX_CONFETTI = 14;

/** No idle tap for this long: the dhol gives a little wiggle to say "tap me". */
export const NUDGE_AFTER_MS = 7000;

/* ---------------- the beat ---------------- */

const clamp = (n, lo, hi) => Math.min(hi, Math.max(lo, n));

/**
 * Which side of the dhol was hit: the left side is the deep "dhum",
 * the right side the bright "tak". Like a real dhol, two sounds.
 */
export function beatSide(x, left, width) {
  if (!(width > 0)) return "dhum";
  return x - left < width / 2 ? "dhum" : "tak";
}

/**
 * How long one dance step lasts, from the times of recent beats (ms).
 * Uses the middle of the last few gaps, so one odd tap doesn't jolt
 * the dance. A long pause starts the count again.
 */
export function beatTempo(times) {
  const t = (times || []).filter((n) => Number.isFinite(n));
  const gaps = [];
  for (let i = t.length - 1; i > 0 && gaps.length < TEMPO_BEATS; i--) {
    const g = t[i] - t[i - 1];
    if (g <= 0) continue;
    if (g > REST_AFTER_MS) break;
    gaps.push(g);
  }
  if (!gaps.length) return DEFAULT_BEAT_MS;
  gaps.sort((a, b) => a - b);
  const mid = gaps[Math.floor(gaps.length / 2)];
  return Math.round(clamp(mid, MIN_BEAT_MS, MAX_BEAT_MS));
}

/** Keep only the beat times the tempo needs. */
export function recentBeats(times, now) {
  const kept = (times || []).filter((t) => now - t <= REST_AFTER_MS * 2);
  return kept.slice(-(TEMPO_BEATS + 1));
}

/**
 * What the friends are doing now:
 *   wait  the party has not had a beat yet
 *   dance a beat came recently
 *   rest  the beats stopped: sit and pant
 *   spin  a drum roll is going
 */
export function danceMode(lastBeatAt, now, rolling = false) {
  if (rolling) return "spin";
  if (!lastBeatAt) return "wait";
  return now - lastBeatAt < REST_AFTER_MS ? "dance" : "rest";
}

/** Which way this step leans: left, right, left, right. */
export function stepSide(beatCount) {
  return Math.max(0, Math.floor(Number(beatCount) || 0)) % 2 === 0 ? "l" : "r";
}

/** Does this beat get a manjira ring too? */
export function beatHasChing(beatCount) {
  const n = Math.floor(Number(beatCount) || 0);
  return n > 0 && n % CHING_EVERY === 0;
}

/** Should the dhol wiggle to invite a tap? Only when nothing is going on. */
export function nudgeDue(lastActivityAt, now, rolling = false) {
  return !rolling && now - lastActivityAt >= NUDGE_AFTER_MS;
}

/** Has a drum roll gone on long enough to stop by itself? */
export function rollOver(rollStartedAt, now) {
  return now - rollStartedAt >= MAX_ROLL_MS;
}

/** A small welcome tune when the party starts, so the child sees what a beat does. */
export const WELCOME = [
  { at: 0, side: "dhum" },
  { at: 380, side: "tak" },
  { at: 760, side: "dhum" },
  { at: 950, side: "dhum" },
  { at: 1140, side: "tak", ching: true }
];

/* ---------------- sounds, made in code ----------------
   A sound is a list of parts, started together:
     tone   { kind: "tone", freq, to, start, dur, gain, wave, attack }
     noise  { kind: "noise", filter, freq, start, dur, gain, attack }
   The app plays them with the Web Audio API. Nothing is recorded or
   downloaded, so there is no outside licence to track. */

/** The loudest any part may be. The dhol is the star here, but still gentle. */
export const DHOL_MAX_GAIN = 0.3;
/** Fade-in for every part, so nothing clicks. */
export const MIN_ATTACK = 0.004;
export const SOFT_WAVES = ["sine", "triangle"];
export const FILTERS = ["lowpass", "bandpass"];
/** No part rings longer than this. */
export const MAX_PART_SECONDS = 0.7;
/** "Quieter" in the grown-ups panel halves every sound. */
export const QUIET_SCALE = 0.5;

const round = (n) => Math.round(n * 1000) / 1000;
const scaled = (parts, quiet) =>
  parts.map((p) => ({ ...p, gain: round(p.gain * (quiet ? QUIET_SCALE : 1)) }));

/** The deep "dhum": a low boom that drops in pitch, with a soft skin slap on top. */
export function dhumSound(quiet = false) {
  return scaled([
    { kind: "tone", freq: 150, to: 72, start: 0, dur: 0.42, gain: 0.3, wave: "sine", attack: 0.004 },
    { kind: "tone", freq: 300, to: 150, start: 0, dur: 0.18, gain: 0.13, wave: "sine", attack: 0.004 },
    { kind: "noise", filter: "lowpass", freq: 900, start: 0, dur: 0.06, gain: 0.12, attack: 0.004 }
  ], quiet);
}

/** The bright "tak": a short higher knock. */
export function takSound(quiet = false) {
  return scaled([
    { kind: "tone", freq: 430, to: 300, start: 0, dur: 0.16, gain: 0.2, wave: "triangle", attack: 0.004 },
    { kind: "noise", filter: "bandpass", freq: 2200, start: 0, dur: 0.045, gain: 0.09, attack: 0.004 }
  ], quiet);
}

/** The manjira's "ching": two soft bell tones and a tiny shimmer. */
export function chingSound(quiet = false) {
  return scaled([
    { kind: "tone", freq: 1180, to: 1170, start: 0, dur: 0.6, gain: 0.05, wave: "sine", attack: 0.004 },
    { kind: "tone", freq: 1560, to: 1550, start: 0.005, dur: 0.45, gain: 0.04, wave: "sine", attack: 0.004 },
    { kind: "noise", filter: "bandpass", freq: 4200, start: 0, dur: 0.05, gain: 0.03, attack: 0.004 }
  ], quiet);
}

/** One stroke of the drum roll: light, so a long roll stays easy on the ears. */
export function rollSound(stroke = 0, quiet = false) {
  const deep = stroke % 4 === 0;
  return scaled([
    deep
      ? { kind: "tone", freq: 140, to: 90, start: 0, dur: 0.16, gain: 0.16, wave: "sine", attack: 0.004 }
      : { kind: "tone", freq: 400, to: 310, start: 0, dur: 0.08, gain: 0.1, wave: "triangle", attack: 0.004 },
    { kind: "noise", filter: "lowpass", freq: 1400, start: 0, dur: 0.035, gain: 0.05, attack: 0.004 }
  ], quiet);
}

/** The sound for a beat. */
export function beatSound(side, quiet = false) {
  return side === "tak" ? takSound(quiet) : dhumSound(quiet);
}

/* ---------------- grown-up settings ---------------- */

export const SETTINGS_KEY = "dhol.settings";

/** Settings kept on this phone only: just "quieter" for now. */
export function normalizeDholSettings(raw) {
  const r = raw && typeof raw === "object" ? raw : {};
  return { quiet: r.quiet === true };
}

/** Where each confetti piece goes after a drum roll. */
export function confettiPieces(count = MAX_CONFETTI, rng = Math.random) {
  const n = clamp(Math.floor(count), 0, MAX_CONFETTI);
  const hues = [330, 28, 48, 130, 205, 275];
  return Array.from({ length: n }, (_, i) => ({
    x: round(5 + rng() * 90), // % across the stage
    delay: Math.round(rng() * 250),
    spin: Math.round(-180 + rng() * 360),
    hue: hues[i % hues.length]
  }));
}

/* ---------------- friends talk (the phone's own voice) ----------------
   Tapping a dancer: its own boop, a little move, and a short friendly
   line. Lines take turns: Hindi one time, English the next. They use the
   phone's built-in voice, so there are no clips to download and nothing
   leaves the phone. A friend never talks over another one. */

/** Three short lines per friend, each in Hindi and English with the same meaning. */
export const FRIEND_LINES = {
  cow: [
    { hi: "मूँ मूँ! चलो नाचें!", en: "Moo moo! Let's dance!" },
    { hi: "गाय भी नाचती है!", en: "The cow can dance too!" },
    { hi: "ढोल बजाते रहो!", en: "Keep playing the dhol!" }
  ],
  elephant: [
    { hi: "मैं हाथी, धम धम!", en: "I'm the elephant, stomp stomp!" },
    { hi: "सूँड ऊपर!", en: "Trunk up high!" },
    { hi: "कितना मज़ा!", en: "So much fun!" }
  ],
  monkey: [
    { hi: "ऊ ऊ आ आ! कूदो!", en: "Ooh ooh aah aah! Jump!" },
    { hi: "बंदर घूमे गोल गोल!", en: "Monkey spins round and round!" },
    { hi: "ताली बजाओ!", en: "Clap your hands!" }
  ],
  dog: [
    { hi: "भौं भौं! मेरी पूँछ नाचे!", en: "Woof woof! My tail dances!" },
    { hi: "चलो साथ नाचें!", en: "Let's dance together!" },
    { hi: "वाह, क्या ढोल बजाया!", en: "Wow, great drumming!" }
  ],
  cat: [
    { hi: "म्याऊँ! मैं भी नाचूँ!", en: "Meow! I can dance too!" },
    { hi: "बिल्ली घूमे गोल गोल!", en: "The cat twirls round and round!" },
    { hi: "बहुत अच्छे!", en: "Very nice!" }
  ],
  hen: [
    { hi: "कुट कुट! नाचो!", en: "Cluck cluck! Dance!" },
    { hi: "पंख हिलाओ!", en: "Flap your wings!" },
    { hi: "मुर्गी भी आई!", en: "The hen is here too!" }
  ],
  parrot: [
    { hi: "मिट्ठू मिट्ठू! धुम धुम!", en: "Mitthu mitthu! Dhum dhum!" },
    { hi: "मैं तोता, गाना गाऊँ!", en: "I'm the parrot, I sing!" },
    { hi: "फिर से बजाओ!", en: "Play it again!" }
  ],
  crow: [
    { hi: "काँव काँव! नाचो!", en: "Caw caw! Dance!" },
    { hi: "कौआ भी झूमे!", en: "The crow sways too!" },
    { hi: "हाथ ऊपर!", en: "Hands up high!" }
  ]
};

/** Lines stay short: a toddler hears the whole thing before the next tap. */
export const MAX_LINE_CHARS = 32;
/** After one line ends, wait this long before the next friend talks. */
export const LINE_GAP_MS = 900;
/** If a phone never says a line has ended, stop waiting after this. */
export function lineTimeoutMs(text) {
  return 1200 + String(text || "").length * 110;
}
/** A friendly, slightly bright voice, a little slower than normal talk. */
export const FRIEND_VOICE_RATE = 0.95;
export const FRIEND_VOICE_PITCH = 1.15;
/** "Quieter dhol" makes the friends talk more softly too. */
export const FRIEND_VOICE_VOLUME = 1;
export const FRIEND_VOICE_QUIET = 0.5;

/** The line for this friend's nth tap (0, 1, 2, ...), going round its three lines. */
export function friendLine(id, count = 0) {
  const lines = FRIEND_LINES[id];
  if (!lines || !lines.length) return null;
  const n = Math.max(0, Math.floor(Number(count) || 0));
  return lines[n % lines.length];
}

const langOf = (v) => String((v && v.lang) || "").toLowerCase().replace("_", "-");

/**
 * Only voices that work on the phone itself. An online voice (like
 * Chrome's "Google हिन्दी" on a computer) sends the words to a server,
 * so the friends never use one: no voice on the phone, no line.
 */
export function onPhoneVoices(voices) {
  return (voices || []).filter((v) => v && v.localService !== false);
}

/** Does this phone have its own Hindi voice? */
export function hasHindiVoice(voices) {
  return onPhoneVoices(voices).some((v) => langOf(v).startsWith("hi"));
}

/**
 * Which language this line is in: Hindi, then English, taking turns.
 * A phone with no Hindi voice says every line in English, so a child
 * never hears Hindi read out by an English voice.
 */
export function lineLanguage(turn, hindiOk = true) {
  if (!hindiOk) return "en";
  return Math.max(0, Math.floor(Number(turn) || 0)) % 2 === 0 ? "hi" : "en";
}

/**
 * The phone's own best voice for a language, Indian English before other
 * English. Null when the phone has none: then the friend just boops.
 */
export function pickFriendVoice(voices, lang) {
  const list = onPhoneVoices(voices);
  const fits = lang === "hi"
    ? [(v) => langOf(v).startsWith("hi")]
    : [(v) => langOf(v) === "en-in", (v) => langOf(v).startsWith("en")];
  for (const ok of fits) {
    const v = list.find(ok);
    if (v) return v;
  }
  return null;
}

/** May a friend talk now? Not while one is talking, and not right after one finished. */
export function canSayLine(talking, lastLineEndedAt, now) {
  if (talking) return false;
  return !lastLineEndedAt || now - lastLineEndedAt >= LINE_GAP_MS;
}

/* ---------------- the beat keeps changing ----------------
   Every few of the child's own taps the party moves to a new groove:
   the drum adds a soft echo hit between taps, the manjira joins in a
   different way, the friends dance a new move and the lights change
   colour, with a small burst of confetti. The child's tap still sets
   the speed. No score, no timer: it just changes. */

/** The child's taps on the dhol or manjira before the groove changes. */
export const GROOVE_EVERY = 8;
/** An echo hit is softer than the child's own beat. */
export const ECHO_SCALE = 0.55;
/** An echo comes halfway to the next beat, but never later than this. */
export const MAX_ECHO_MS = 300;
/** The burst when the groove changes is smaller than the drum-roll confetti. */
export const BURST_CONFETTI = 8;
/** Nothing in one tap's sound rings longer than this, echo included. */
export const MAX_GROOVE_SECONDS = 1;

/**
 * The grooves, in the order they come round.
 *   echo   a second, softer hit between taps: "same" side, "tak" or "ching"
 *   ching  the manjira rings on every nth beat (0: only as the echo)
 *   hue    how far the party lights turn round the colour wheel
 */
export const GROOVES = [
  { id: "sway", echo: null, ching: CHING_EVERY, hue: 0 },
  { id: "double", echo: "same", ching: CHING_EVERY, hue: 50 },
  { id: "bhangra", echo: "tak", ching: 2, hue: 150 },
  { id: "clap", echo: "ching", ching: 0, hue: 250 }
];

/** Which groove is on after this many of the child's taps. */
export function grooveFor(childBeats) {
  const n = Math.max(0, Math.floor(Number(childBeats) || 0));
  return Math.floor(n / GROOVE_EVERY) % GROOVES.length;
}

/** Did this tap just start a new groove? (The 8th tap, the 16th, ...) */
export function grooveChanged(childBeats) {
  const n = Math.floor(Number(childBeats) || 0);
  return n > 0 && n % GROOVE_EVERY === 0;
}

/** Does this beat get a manjira ring, in this groove? Groove 0 is the old rule. */
export function grooveHasChing(groove, beatCount) {
  const g = GROOVES[groove] || GROOVES[0];
  const n = Math.floor(Number(beatCount) || 0);
  return g.ching > 0 && n > 0 && n % g.ching === 0;
}

/**
 * The extra, softer echo hit for one beat in this groove, as sound parts
 * starting a little after the beat (none for the first groove).
 */
export function grooveEcho(groove, side, tempoMs = DEFAULT_BEAT_MS, quiet = false) {
  const g = GROOVES[groove] || GROOVES[0];
  if (!g.echo) return [];
  const echoSide = g.echo === "same" ? side : g.echo;
  const base = echoSide === "ching" ? chingSound(quiet) : beatSound(echoSide === "tak" ? "tak" : "dhum", quiet);
  const delay = Math.min(MAX_ECHO_MS, Math.max(0, Number(tempoMs) || DEFAULT_BEAT_MS) / 2) / 1000;
  return base.map((p) => ({ ...p, start: round(p.start + delay), gain: round(p.gain * ECHO_SCALE) }));
}
