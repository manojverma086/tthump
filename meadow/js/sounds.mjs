/* =========================================================
   Meadow Day — soft animal sounds, made in code
   Each animal has a soft tap sound and a little giggle, built from a
   few gentle notes and played with the Web Audio API. Nothing is
   recorded or downloaded: these were written for this game, so there is
   no outside licence to track. Pure data (no DOM, no audio), so tests
   can check that nothing is loud, sharp or long.

   A note: { freq, to, start, dur, gain, wave, attack }
     freq → to   pitch in Hz, gliding over the note
     start, dur  seconds from the moment of the tap
     gain        peak loudness (0 to 1, kept small)
     attack      seconds to fade in, so a note never clicks
   ========================================================= */

/** Kept quiet: the narrator and family voices are louder than any effect. */
export const MAX_GAIN = 0.16;
/** Slowest fade-in allowed is instant-feeling but click-free. */
export const MIN_ATTACK = 0.01;
/** Only round, soft waveforms; square and sawtooth sound harsh. */
export const SOFT_WAVES = ["sine", "triangle"];
/** Pitch range that stays friendly on a phone speaker. */
export const MIN_FREQ = 150;
export const MAX_FREQ = 1600;

/** Each animal's voice: a base pitch and a waveform. Big animals low, birds high. */
export const ANIMAL_VOICES = {
  cow:      { base: 210, wave: "sine" },
  dog:      { base: 320, wave: "triangle" },
  cat:      { base: 500, wave: "sine" },
  crow:     { base: 290, wave: "triangle" },
  parrot:   { base: 620, wave: "sine" },
  monkey:   { base: 430, wave: "triangle" },
  elephant: { base: 170, wave: "sine" },
  hen:      { base: 560, wave: "triangle" }
};

const voiceOf = (id) => ANIMAL_VOICES[id] || { base: 400, wave: "sine" };
const round = (n) => Math.round(n * 1000) / 1000;

/** A soft "boop" for touching an animal: one short note gliding up. */
export function tapNotes(id) {
  const { base, wave } = voiceOf(id);
  return [
    { freq: base, to: round(base * 1.45), start: 0, dur: 0.16, gain: 0.13, wave, attack: 0.012 }
  ];
}

/**
 * A little giggle: five quick "hee" notes, each with a tiny lift, stepping
 * gently down in pitch and getting softer, like a happy toddler laugh.
 */
export function giggleNotes(id) {
  const { base, wave } = voiceOf(id);
  const steps = [1.7, 1.82, 1.65, 1.55, 1.45];
  return steps.map((m, i) => ({
    freq: round(base * m),
    to: round(base * m * 1.12),
    start: round(i * 0.095),
    dur: 0.075,
    gain: round(0.12 - i * 0.012),
    wave,
    attack: 0.012
  }));
}

const inRange = (f) => round(Math.min(MAX_FREQ, Math.max(MIN_FREQ, f)));

/** A twirl's "wheee": one bright glide up, then a tiny sparkle on top. */
export function wheeNotes(id) {
  const { base, wave } = voiceOf(id);
  return [
    { freq: inRange(base * 1.2), to: inRange(base * 2), start: 0, dur: 0.3, gain: 0.11, wave, attack: 0.02 },
    { freq: inRange(base * 2.2), to: inRange(base * 2.4), start: 0.3, dur: 0.09, gain: 0.07, wave: "sine", attack: 0.012 }
  ];
}

/** A happy wiggle's trill: four quick hops between two friendly notes. */
export function trillNotes(id) {
  const { base, wave } = voiceOf(id);
  return [1.5, 1.8, 1.5, 1.8].map((m, i) => ({
    freq: inRange(base * m),
    to: inRange(base * m * 1.05),
    start: round(i * 0.08),
    dur: 0.065,
    gain: round(0.1 - i * 0.01),
    wave,
    attack: 0.012
  }));
}

/**
 * A sleepy yawn: a soft "aaah" sliding down, then a small contented "mm" that
 * lifts at the end, so it never sounds like a falling "you lost". Quieter than a giggle.
 */
export function yawnNotes(id) {
  const { base, wave } = voiceOf(id);
  return [
    { freq: inRange(base * 1.5), to: inRange(base * 0.95), start: 0, dur: 0.42, gain: 0.09, wave, attack: 0.06 },
    { freq: inRange(base * 0.95), to: inRange(base * 1.08), start: 0.44, dur: 0.12, gain: 0.05, wave: "sine", attack: 0.02 }
  ];
}

/** The notes for a tap reaction's sound name (see TAP_REACTIONS in characters.mjs). */
export function reactionNotes(sound, id) {
  if (sound === "giggle") return giggleNotes(id);
  if (sound === "whee") return wheeNotes(id);
  if (sound === "trill") return trillNotes(id);
  if (sound === "yawn") return yawnNotes(id);
  return tapNotes(id);
}

/** How long a list of notes lasts, in seconds. */
export function notesLength(notes) {
  return notes.reduce((end, n) => Math.max(end, n.start + n.dur), 0);
}

/* =========================================================
   Animal calls, made in code: a moo, a woof, a meow and so on.
   Each call is a few "syllables". A syllable is one shaped tone:
     start, dur      seconds
     wave            sine / triangle, or sawtooth only when a soft
                     low-pass filter (cutoff) rounds it off
     gain, attack    loudness and fade-in, as for the notes above
     pitch           [[t, Hz], ...]  pitch path, t from 0 to 1 over the syllable
     cutoff          [[t, Hz], ...]  low-pass path: this is what makes the
                     "m-oo" or "mee-ow" vowel shape (optional)
     q               filter resonance (optional, small)
     wobble          { rate, depth } a little vibrato or roughness (optional)
     noise           true for a breathy burst (a dog's "huff") instead of a tone

   Three moods:
     hello    when the animal arrives or is found
     happy    it got the food it likes: brighter and bouncier
     notThis  it was offered something else: a soft, slow "hmm?" made from
              the first part of its call, a little lower and quieter, ending
              on a small lift like a question. Never a cry, never a buzzer.
   ========================================================= */

export const CALL_MOODS = ["hello", "happy", "notThis"];
/** Calls are allowed a little more pitch room than taps: a cow is low, a parrot high. */
export const CALL_MIN_FREQ = 100;
export const CALL_MAX_FREQ = 1800;
/** A sawtooth is only allowed behind a soft low-pass filter at or below this. */
export const MAX_CUTOFF = 2600;
/**
 * Calls are the animal's voice, not a background effect, so they play about
 * as loud as the narrator: each syllable's gain is multiplied by this.
 * The loudest a call can get is MAX_GAIN * CALL_LEVEL.
 */
export const CALL_LEVEL = 2.2;
/** Longest call, in seconds, so a turn never drags. */
export const MAX_CALL_SECONDS = 1.4;

const saw = "sawtooth";

/** Each animal's call, with how many syllables its "not this one" keeps. */
export const ANIMAL_CALLS = {
  // "Mmm-ooo": one long, low, round moo that opens up and settles.
  cow: {
    no: 1,
    syllables: [
      { start: 0, dur: 1.0, wave: saw, gain: 0.15, attack: 0.08,
        pitch: [[0, 118], [0.25, 150], [0.7, 140], [1, 112]],
        cutoff: [[0, 380], [0.3, 950], [1, 450]], q: 1.2, wobble: { rate: 5, depth: 0.012 } }
    ]
  },
  // "Bhow bhow": two short, soft barks, each with a little breath.
  dog: {
    no: 1,
    syllables: [0, 0.27].flatMap((s) => [
      { start: s, dur: 0.17, wave: saw, gain: 0.15, attack: 0.012,
        pitch: [[0, 330], [0.3, 430], [1, 250]], cutoff: [[0, 1700], [1, 520]], q: 1.5 },
      { start: s, dur: 0.07, noise: true, gain: 0.05, attack: 0.01, cutoff: [[0, 1300], [1, 700]] }
    ])
  },
  // "Mee-ow": pitch rises then falls while the vowel opens and closes.
  cat: {
    no: 1,
    syllables: [
      { start: 0, dur: 0.72, wave: saw, gain: 0.12, attack: 0.03,
        pitch: [[0, 560], [0.35, 830], [1, 520]],
        cutoff: [[0, 900], [0.4, 2400], [1, 800]], q: 2, wobble: { rate: 6, depth: 0.015 } }
    ]
  },
  // "Kaa kaa": two nasal calls with a gentle rasp.
  crow: {
    no: 1,
    syllables: [0, 0.36].map((s) => ({
      start: s, dur: 0.26, wave: saw, gain: 0.11, attack: 0.015,
      pitch: [[0, 640], [0.2, 700], [1, 560]], cutoff: [[0, 1450], [1, 1000]], q: 5,
      wobble: { rate: 38, depth: 0.035 }
    }))
  },
  // "Mit-thu mit-thu": four quick whistles, up then down.
  parrot: {
    no: 2,
    syllables: [0, 0.14, 0.38, 0.52].map((s, i) => ({
      start: s, dur: 0.11, wave: "sine", gain: 0.1, attack: 0.012,
      pitch: i % 2 === 0 ? [[0, 1100], [1, 1500]] : [[0, 1400], [1, 1000]]
    }))
  },
  // "Oo oo aa aa": two round hoots, then two open ones.
  monkey: {
    no: 1,
    syllables: [
      ...[0, 0.2].map((s) => ({
        start: s, dur: 0.16, wave: "triangle", gain: 0.13, attack: 0.02,
        pitch: [[0, 380], [1, 560]], cutoff: [[0, 700], [1, 800]]
      })),
      ...[0.42, 0.64].map((s) => ({
        start: s, dur: 0.18, wave: saw, gain: 0.11, attack: 0.02,
        pitch: [[0, 560], [1, 760]], cutoff: [[0, 1800], [1, 1400]], q: 1.5
      }))
    ]
  },
  // "Paaoo": a soft, short trumpet with a wobble, and a low hum under it.
  elephant: {
    no: 1,
    syllables: [
      { start: 0, dur: 0.78, wave: saw, gain: 0.11, attack: 0.05,
        pitch: [[0, 400], [0.2, 560], [0.8, 520], [1, 430]],
        cutoff: [[0, 800], [0.25, 2200], [1, 900]], q: 2, wobble: { rate: 7, depth: 0.03 } },
      { start: 0, dur: 0.78, wave: "sine", gain: 0.06, attack: 0.05,
        pitch: [[0, 200], [0.2, 280], [1, 215]] }
    ]
  },
  // "Kuk kuk kuk, kuuk": three little clucks and a longer one.
  hen: {
    no: 2,
    syllables: [
      ...[0, 0.15, 0.3].map((s) => ({
        start: s, dur: 0.09, wave: "triangle", gain: 0.12, attack: 0.01,
        pitch: [[0, 720], [1, 520]], cutoff: [[0, 1600], [1, 1200]], q: 3
      })),
      { start: 0.48, dur: 0.28, wave: saw, gain: 0.1, attack: 0.02,
        pitch: [[0, 600], [0.5, 820], [1, 700]], cutoff: [[0, 1800], [1, 1300]], q: 2 }
    ]
  }
};

const scalePath = (path, k) => path.map(([t, v]) => [t, round(v * k)]);
const lastStartOf = (syls) => syls.reduce((m, s) => Math.max(m, s.start), 0);

/**
 * An animal's call in a mood, as a list of syllables ready to play.
 * Pure: the same input always gives the same sound.
 */
export function callNotes(id, mood = "hello") {
  const call = ANIMAL_CALLS[id];
  if (!call) return [];
  const base = call.syllables;
  if (mood === "happy") {
    // Brighter, a touch quicker, and the last syllable lifts at the end.
    const last = lastStartOf(base);
    return base.map((s) => {
      const out = { ...s, start: round(s.start * 0.9), dur: round(s.dur * 0.9) };
      if (s.pitch) {
        out.pitch = scalePath(s.pitch, 1.12);
        if (s.start === last) {
          const p = out.pitch;
          out.pitch = [...p.slice(0, -1), [1, round(p[p.length - 1][1] * 1.15)]];
        }
      }
      if (s.cutoff) out.cutoff = scalePath(s.cutoff, 1.05);
      return out;
    });
  }
  if (mood === "notThis") {
    // Only the first part of the call, slower, lower, softer: "hmm?"
    const starts = [...new Set(base.map((s) => s.start))].sort((a, b) => a - b).slice(0, call.no);
    return base
      .filter((s) => starts.includes(s.start))
      .map((s) => {
        const out = { ...s, start: round(s.start * 1.3), dur: round(s.dur * 1.3), gain: round(s.gain * 0.6), attack: round(s.attack * 1.5) };
        if (s.pitch) {
          // A little lower, then a small lift at the end, like asking a question.
          const p = scalePath(s.pitch, 0.86);
          out.pitch = [...p.slice(0, -1), [1, round(Math.max(p[p.length - 1][1], p[0][1]) * 1.06)]];
        }
        if (s.cutoff) out.cutoff = scalePath(s.cutoff, 0.8);
        return out;
      });
  }
  return base.map((s) => ({ ...s }));
}

/** How long a call lasts, in seconds. */
export function callLength(syllables) {
  return notesLength(syllables);
}

/**
 * How a recorded clip (a family recording or a bundled sound) is played in
 * each mood: playback rate (pitch and speed), loudness, and the longest
 * it may run so the turn moves on.
 */
export const CLIP_MOODS = {
  hello: { rate: 1, gain: 1, maxSec: 2.2 },
  happy: { rate: 1.1, gain: 1, maxSec: 1.6 },
  notThis: { rate: 0.88, gain: 0.6, maxSec: 1.1 }
};

/* =========================================================
   Even loudness for recorded calls
   The bundled clips (and any family recording of a call) come at very
   different loudness: the elephant clip was about 14 dB louder than the
   monkey's, enough to make a small child jump. Each clip is measured once
   when it first plays and turned up or down to the same level, about as
   loud as the calls made in code. The files themselves are not changed.
   ========================================================= */

/** How loud the sounding part of a recorded call should be (RMS, 0 to 1). */
export const CLIP_TARGET_LEVEL = 0.14;
/** A quiet clip is turned up at most this much (2 = +6 dB), so hiss stays quiet. */
export const CLIP_MAX_BOOST = 2;
/** A clip is never turned up past full scale (the master volume adds headroom). */
export const CLIP_PEAK_LIMIT = 1;
/** Measuring window, and how far below the loudest window still counts as sounding. */
const LEVEL_WINDOW_SEC = 0.05;
const LEVEL_RANGE_DB = 20;

/**
 * How loud a clip is while it actually sounds: the RMS of its 50 ms windows
 * that are within 20 dB of the loudest one, so silence before and after the
 * call doesn't make a short call look quiet. Only the first `maxSec` seconds
 * count, since a call is cut there. Also returns the peak.
 */
export function soundingLevel(samples, sampleRate, maxSec = CLIP_MOODS.hello.maxSec) {
  const n = Math.min(samples.length, Math.floor(sampleRate * maxSec));
  const w = Math.max(1, Math.round(sampleRate * LEVEL_WINDOW_SEC));
  const windows = [];
  let peak = 0;
  for (let i = 0; i < n; i += w) {
    const end = Math.min(n, i + w);
    let sum = 0;
    for (let j = i; j < end; j++) {
      const x = samples[j];
      sum += x * x;
      const a = Math.abs(x);
      if (a > peak) peak = a;
    }
    windows.push(sum / (end - i));
  }
  const top = windows.length ? Math.max(...windows) : 0;
  if (!(top > 0)) return { level: 0, peak: 0 };
  const floor = top * Math.pow(10, -LEVEL_RANGE_DB / 10); // windows hold power, so /10
  const on = windows.filter((p) => p >= floor);
  return { level: Math.sqrt(on.reduce((a, p) => a + p, 0) / on.length), peak };
}

/** The gain that brings a clip to CLIP_TARGET_LEVEL, never past CLIP_MAX_BOOST or full scale. */
export function clipLevelGain(samples, sampleRate, maxSec) {
  const { level, peak } = soundingLevel(samples, sampleRate, maxSec);
  if (!(level > 0)) return 1;
  let gain = Math.min(CLIP_TARGET_LEVEL / level, CLIP_MAX_BOOST);
  if (peak * gain > CLIP_PEAK_LIMIT) gain = CLIP_PEAK_LIMIT / peak;
  return Math.floor(gain * 1000) / 1000; // rounded down, so the peak limit holds
}

/* =========================================================
   The meadow itself answers: the sun giggles, the sky twinkles and a
   sleeping friend snores softly. Same rules as the notes above.
   ========================================================= */

/** The sun's warm little laugh: three bright notes stepping up. */
export function sunNotes() {
  return [523, 659, 784].map((f, i) => ({
    freq: f,
    to: round(f * 1.08),
    start: round(i * 0.11),
    dur: 0.14,
    gain: round(0.1 - i * 0.015),
    wave: "sine",
    attack: 0.015
  }));
}

/** A tiny twinkle for a tap on the open sky. */
export function twinkleNotes() {
  return [
    { freq: 1046, to: 1318, start: 0, dur: 0.12, gain: 0.06, wave: "sine", attack: 0.012 },
    { freq: 1318, to: 1568, start: 0.08, dur: 0.16, gain: 0.04, wave: "sine", attack: 0.012 }
  ];
}

/**
 * A sleeping friend's soft snore: a slow low breath in and a longer breath
 * out, very quiet, so tapping a sleeper is answered without waking anyone.
 */
export function snoreNotes(id) {
  const { base } = voiceOf(id);
  const low = Math.max(MIN_FREQ, Math.min(260, round(base * 0.8)));
  return [
    { freq: low, to: round(low * 1.25), start: 0, dur: 0.55, gain: 0.06, wave: "triangle", attack: 0.2 },
    { freq: round(low * 1.2), to: Math.max(MIN_FREQ, round(low * 0.9)), start: 0.7, dur: 0.8, gain: 0.05, wave: "triangle", attack: 0.25 }
  ];
}

/* =========================================================
   Silly surprises: a sneeze, the hiccups and a hat landing "boing".
   Same rules as every other note here: soft, short, never startling.
   ========================================================= */

const clampFreq = (f) => Math.max(MIN_FREQ, Math.min(MAX_FREQ, round(f)));

/**
 * "Aa... aa... chhoo!": two soft breaths that climb, then a quick little
 * "choo" that tumbles down. The "choo" is quieter than a tap, so it makes
 * a child laugh, not jump.
 */
export function sneezeNotes(id) {
  const { base, wave } = voiceOf(id);
  return [
    { freq: clampFreq(base * 1.2), to: clampFreq(base * 1.4), start: 0, dur: 0.24, gain: 0.07, wave: "sine", attack: 0.08 },
    { freq: clampFreq(base * 1.35), to: clampFreq(base * 1.6), start: 0.36, dur: 0.26, gain: 0.08, wave: "sine", attack: 0.08 },
    { freq: clampFreq(base * 1.7), to: clampFreq(base * 0.9), start: 0.74, dur: 0.16, gain: 0.1, wave, attack: 0.015 }
  ];
}

/** Three tiny "hic!" blips, each with a little lift. */
export function hiccupNotes(id) {
  const { base } = voiceOf(id);
  return [0, 0.45, 0.9].map((start) => ({
    freq: clampFreq(base * 1.9),
    to: clampFreq(base * 2.3),
    start,
    dur: 0.07,
    gain: 0.09,
    wave: "sine",
    attack: 0.012
  }));
}

/** A hat landing on a head: a soft "boing" up and a smaller one back down. */
export function boingNotes() {
  return [
    { freq: 300, to: 520, start: 0, dur: 0.14, gain: 0.1, wave: "sine", attack: 0.012 },
    { freq: 520, to: 380, start: 0.14, dur: 0.18, gain: 0.07, wave: "sine", attack: 0.012 }
  ];
}

/* =========================================================
   Bubbles: a soft "bloop bloop" as the wand blows, and a tiny "plip"
   when a bubble pops. Each pop is a little higher or lower, so popping
   a row of them sounds like a tune.
   ========================================================= */

/** Three soft rising bloops as the bubbles come out of the wand. */
export function blowNotes() {
  return [0, 0.18, 0.36].map((start, i) => ({
    freq: 330 + i * 70,
    to: 520 + i * 90,
    start,
    dur: 0.12,
    gain: 0.06,
    wave: "sine",
    attack: 0.02
  }));
}

const POP_STEPS = [784, 880, 988, 1046, 1174];

/** A tiny "plip" for a popped bubble; `n` picks the step of the little tune. */
export function popNotes(n = 0) {
  const f = POP_STEPS[((n % POP_STEPS.length) + POP_STEPS.length) % POP_STEPS.length];
  return [
    { freq: f, to: Math.min(MAX_FREQ, round(f * 1.25)), start: 0, dur: 0.07, gain: 0.08, wave: "sine", attack: 0.01 },
    { freq: round(f * 1.25), to: Math.min(MAX_FREQ, round(f * 1.3)), start: 0.05, dur: 0.06, gain: 0.04, wave: "sine", attack: 0.01 }
  ];
}

/* =========================================================
   Rain and rainbow: the rain itself is soft noise in app.mjs; these are
   the gentle drip notes as it starts and a rising chime for the rainbow.
   ========================================================= */

/** A few soft drips as the shower begins. */
export function dripNotes() {
  return [0, 0.22, 0.38, 0.6, 0.75].map((start, i) => ({
    freq: [880, 1046, 784, 988, 932][i],
    to: [700, 820, 640, 790, 760][i],
    start,
    dur: 0.09,
    gain: 0.05,
    wave: "sine",
    attack: 0.01
  }));
}

/** The rainbow's chime: five notes climbing up the colours. */
export function rainbowNotes() {
  return [523, 587, 659, 784, 880].map((f, i) => ({
    freq: f,
    to: round(f * 1.02),
    start: round(i * 0.16),
    dur: 0.3,
    gain: 0.06,
    wave: "sine",
    attack: 0.03
  }));
}

/* =========================================================
   The kite in the sky (Dec 17, 2026): a tap sends it on a loop with a
   soft "wheee" that slides up and back down.
   ========================================================= */

/** A gentle "wheee": a slide up, then a softer slide down. */
export function kiteNotes() {
  return [
    { freq: 392, to: 784, start: 0, dur: 0.32, gain: 0.07, wave: "sine", attack: 0.03 },
    { freq: 784, to: 523, start: 0.3, dur: 0.28, gain: 0.05, wave: "sine", attack: 0.02 }
  ];
}
