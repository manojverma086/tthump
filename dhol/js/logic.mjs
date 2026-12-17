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
