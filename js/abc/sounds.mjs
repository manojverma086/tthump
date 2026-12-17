/* =========================================================
   A to Z: sounds made in code
   Each friend's call, written for this game as a few soft syllables in
   the same form as Meadow Day's calls (meadow/js/sounds.mjs), so the same
   player and the same limits apply: nothing loud, sharp or long, and no
   recordings or downloads, so there is no outside licence to track.
   Pure data, so tests can check every call.

   A syllable: { start, dur, wave, gain, attack, pitch, cutoff, q, wobble }
     or { start, dur, noise: true, gain, attack, cutoff } for a soft hiss.
   ========================================================= */

const saw = "sawtooth";
const at = (starts, make) => starts.map((s, i) => make(s, i));

export const ABC_CALLS = {
  // Tiny tip-tap feet: four quick, light taps.
  ant: at([0, 0.1, 0.2, 0.3], (s) => ({
    start: s, dur: 0.05, wave: "sine", gain: 0.07, attack: 0.01, pitch: [[0, 900], [1, 1100]]
  })),
  // "Mmmmbaa": a deep, slow, round moo, lower than the cow's.
  buffalo: [
    { start: 0, dur: 1.1, wave: saw, gain: 0.15, attack: 0.08,
      pitch: [[0, 104], [0.3, 128], [0.8, 118], [1, 100]],
      cutoff: [[0, 300], [0.3, 760], [1, 340]], q: 1.2, wobble: { rate: 4, depth: 0.01 } }
  ],
  // Blub blub: little bubbles rising.
  fish: at([0, 0.15, 0.28, 0.45], (s, i) => ({
    start: s, dur: 0.09, wave: "sine", gain: 0.1, attack: 0.01, pitch: [[0, 250 + i * 40], [1, 600 + i * 60]]
  })),
  // "Meh-eh-eh": a wobbly bleat.
  goat: [
    { start: 0, dur: 0.9, wave: saw, gain: 0.12, attack: 0.03,
      pitch: [[0, 420], [0.3, 480], [1, 400]],
      cutoff: [[0, 800], [0.3, 1900], [1, 900]], q: 2, wobble: { rate: 9, depth: 0.05 } }
  ],
  // "Mmm, yum!": a happy hum, then a bright little lift.
  icecream: [
    { start: 0, dur: 0.5, wave: "triangle", gain: 0.11, attack: 0.04, pitch: [[0, 300], [1, 420]] },
    { start: 0.6, dur: 0.25, wave: "sine", gain: 0.1, attack: 0.02, pitch: [[0, 520], [1, 720]] }
  ],
  // A sweet swirl: three notes curling upward.
  jalebi: at([0, 0.18, 0.36], (s, i) => ({
    start: s, dur: 0.2, wave: "sine", gain: 0.09, attack: 0.015,
    pitch: [[0, 500 + i * 150], [1, 800 + i * 220]]
  })),
  // A soft, friendly roar: low and round, with a breath under it. Never a scare.
  lion: [
    { start: 0, dur: 1.2, wave: saw, gain: 0.14, attack: 0.12,
      pitch: [[0, 120], [0.3, 170], [1, 110]], cutoff: [[0, 300], [0.3, 900], [1, 300]], q: 1 },
    { start: 0.05, dur: 1.0, noise: true, gain: 0.04, attack: 0.1, cutoff: [[0, 600], [1, 300]] }
  ],
  // Cheep cheep! Two hungry chicks.
  nest: at([0, 0.12, 0.3, 0.42], (s) => ({
    start: s, dur: 0.08, wave: "sine", gain: 0.07, attack: 0.01, pitch: [[0, 1300], [1, 1700]]
  })),
  // "Hoo, hoo, hoo": three round hoots.
  owl: at([0, 0.45, 0.9], (s) => ({
    start: s, dur: 0.35, wave: "sine", gain: 0.14, attack: 0.05, pitch: [[0, 380], [0.3, 420], [1, 360]]
  })),
  // A big sleepy yawn under the quilt.
  quilt: [
    { start: 0, dur: 1.2, wave: "triangle", gain: 0.1, attack: 0.1,
      pitch: [[0, 420], [0.4, 600], [1, 260]], cutoff: [[0, 900], [1, 500]] }
  ],
  // Boing, boing, boing: three little hops.
  rabbit: at([0, 0.25, 0.5], (s) => ({
    start: s, dur: 0.15, wave: "sine", gain: 0.1, attack: 0.01, pitch: [[0, 300], [1, 700]]
  })),
  // "Baa": a soft, wobbly baa.
  sheep: [
    { start: 0, dur: 0.85, wave: saw, gain: 0.12, attack: 0.04,
      pitch: [[0, 300], [0.2, 360], [1, 290]], cutoff: [[0, 700], [0.3, 1600], [1, 800]], q: 1.5,
      wobble: { rate: 7, depth: 0.04 } }
  ],
  // A friendly growl-roar, a little shorter than the lion's.
  tiger: [
    { start: 0, dur: 0.9, wave: saw, gain: 0.14, attack: 0.08,
      pitch: [[0, 140], [0.3, 190], [1, 130]], cutoff: [[0, 400], [0.3, 1000], [1, 350]], q: 1,
      wobble: { rate: 22, depth: 0.03 } },
    { start: 0.05, dur: 0.8, noise: true, gain: 0.04, attack: 0.08, cutoff: [[0, 700], [1, 300]] }
  ],
  // Pitter-patter: rain drops on the umbrella.
  umbrella: at([0, 0.11, 0.19, 0.32, 0.41, 0.55, 0.63, 0.78], (s) => ({
    start: s, dur: 0.05, noise: true, gain: 0.05, attack: 0.01, cutoff: [[0, 2400], [1, 1600]]
  })),
  // Beep beep!
  van: at([0, 0.26], (s) => ({
    start: s, dur: 0.16, wave: "triangle", gain: 0.1, attack: 0.015, pitch: [[0, 520], [1, 520]]
  })),
  // Crunch, crunch, crunch: three juicy bites.
  watermelon: at([0, 0.18, 0.36], (s) => ({
    start: s, dur: 0.08, noise: true, gain: 0.06, attack: 0.01, cutoff: [[0, 1600], [1, 700]]
  })),
  // Ding ding ding ding: four notes going up.
  xylophone: at([0, 0.15, 0.3, 0.45], (s, i) => {
    const f = [523, 659, 784, 1047][i];
    return { start: s, dur: 0.3, wave: "sine", gain: 0.09, attack: 0.01, pitch: [[0, f], [1, f]] };
  }),
  // Tink tink with the spoon, then "mmm".
  yogurt: [
    ...at([0, 0.2], (s) => ({ start: s, dur: 0.12, wave: "sine", gain: 0.06, attack: 0.01, pitch: [[0, 1500], [1, 1500]] })),
    { start: 0.45, dur: 0.4, wave: "triangle", gain: 0.1, attack: 0.04, pitch: [[0, 300], [1, 380]] }
  ],
  // "Kwa-ha, kwa-ha, kwa-ha": a zebra's little bark.
  zebra: at([0, 0.3, 0.6], (s) => ({
    start: s, dur: 0.2, wave: saw, gain: 0.1, attack: 0.015,
    pitch: [[0, 500], [0.4, 650], [1, 450]], cutoff: [[0, 1200], [1, 700]], q: 2
  }))
};

/** A friend's call as a fresh list of syllables, or [] if unknown. */
export function abcCall(id) {
  return (ABC_CALLS[id] || []).map((s) => ({ ...s }));
}
