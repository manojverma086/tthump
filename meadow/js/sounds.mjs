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

/** How long a list of notes lasts, in seconds. */
export function notesLength(notes) {
  return notes.reduce((end, n) => Math.max(end, n.start + n.dur), 0);
}
