/*
 * Rain and rainbow (Dec 16, 2026): three quick taps on a cloud make it
 * rain gently, flowers pop up in the grass, and a rainbow comes out when
 * the rain stops. Then the sky rests a while, so it stays a treat.
 */
import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import {
  rainDue,
  rainFlowers,
  rainPrompt,
  RAIN_TAPS,
  RAIN_TAP_WINDOW_MS,
  RAIN_MS,
  RAINBOW_MS,
  RAIN_REST_MS,
  MAX_FLOWERS,
  FLOWERS_PER_RAIN,
  RAIN_FLOWERS
} from "../meadow/js/logic.mjs";
import { PHRASES, HINDI_SPEECH, PHRASE_LABELS } from "../meadow/js/data.mjs";
import { dripNotes, rainbowNotes, notesLength, MAX_GAIN, MIN_ATTACK, SOFT_WAVES, MIN_FREQ, MAX_FREQ } from "../meadow/js/sounds.mjs";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const read = (f) => readFile(path.join(root, f), "utf8");
const between = (src, from, to) => src.slice(src.indexOf(from), src.indexOf(to, src.indexOf(from)));

function seeded(seed) {
  let x = seed >>> 0;
  return () => {
    x = (x * 1664525 + 1013904223) >>> 0;
    return x / 2 ** 32;
  };
}

describe("when a cloud rains", () => {
  it("needs three taps close together", () => {
    assert.equal(RAIN_TAPS, 3);
    assert.equal(rainDue([1000, 2000], 2000), false);
    assert.equal(rainDue([1000, 2000, 3000], 3000), true);
    // spread out over more than the window: no rain
    assert.equal(rainDue([0, 3000, 3000 + RAIN_TAP_WINDOW_MS + 1], 3000 + RAIN_TAP_WINDOW_MS + 1), false);
  });

  it("rests between showers, so it stays a treat", () => {
    const last = 10_000;
    const quiet = RAIN_MS + RAINBOW_MS + RAIN_REST_MS;
    const taps = (t) => [t - 200, t - 100, t];
    assert.equal(rainDue(taps(last + 1000), last + 1000, last), false);
    assert.equal(rainDue(taps(last + quiet - 1), last + quiet - 1, last), false);
    assert.equal(rainDue(taps(last + quiet), last + quiet, last), true);
  });

  it("is short and gentle", () => {
    assert.ok(RAIN_MS <= 5000);
    assert.ok(RAINBOW_MS <= 6000);
  });
});

describe("rain flowers", () => {
  it("are a few known flowers on the grass", () => {
    const rng = seeded(7);
    for (let i = 0; i < 50; i++) {
      const fl = rainFlowers(rng);
      assert.equal(fl.length, FLOWERS_PER_RAIN);
      for (const f of fl) {
        assert.ok(RAIN_FLOWERS.includes(f.kind));
        assert.ok(f.x >= 0 && f.x <= 1);
        assert.ok(f.y >= 0 && f.y <= 1);
      }
    }
    assert.ok(MAX_FLOWERS >= FLOWERS_PER_RAIN && MAX_FLOWERS <= 12);
  });
});

describe("rain words", () => {
  it("has a narrator line in both languages", () => {
    for (const k of ["rain", "rainbow"]) {
      assert.ok(PHRASES[k].hi && PHRASES[k].en);
      assert.ok(HINDI_SPEECH.phrase[k]);
      assert.ok(PHRASE_LABELS[k]);
    }
  });

  it("gives the grown-up a line to say along", () => {
    assert.deepEqual(rainPrompt("en").map((l) => l.lang), ["en"]);
    assert.deepEqual(rainPrompt("hi").map((l) => l.lang), ["hi"]);
    for (const l of rainPrompt("both")) assert.ok(l.text.length > 0);
  });
});

describe("rain sounds", () => {
  it("are soft, with no thunder", () => {
    for (const notes of [dripNotes(), rainbowNotes()]) {
      assert.ok(notes.length > 0);
      assert.ok(notesLength(notes) <= 2);
      for (const n of notes) {
        assert.ok(n.gain <= MAX_GAIN);
        assert.ok(n.attack >= MIN_ATTACK);
        assert.ok(SOFT_WAVES.includes(n.wave));
        assert.ok(n.freq >= MIN_FREQ && n.freq <= MAX_FREQ);
        if (n.to) assert.ok(n.to >= MIN_FREQ && n.to <= MAX_FREQ);
      }
    }
  });
});

describe("rain in the game", () => {
  it("starts from a cloud tap and rests after", async () => {
    const app = await read("meadow/js/app.mjs");
    const section = between(app, "/* ---------------- rain and rainbow", "/* ---------------- bubbles");
    assert.match(app, /cloudTapped\(cloud\)/);
    assert.match(section, /rainDue\(cloudTaps, now, lastRainAt\)/);
    assert.match(section, /MAX_FLOWERS/);
    assert.match(section, /showRainbow\(\)/);
    assert.doesNotMatch(section, /fetch\(|localStorage|navigator\.sendBeacon/);
  });

  it("drops and flowers never catch a tap", async () => {
    const css = await read("meadow/meadow.css");
    for (const sel of [".rain {", ".rain-flower {", ".rainbow {"]) {
      assert.match(between(css, sel, "}"), /pointer-events: none/);
    }
    assert.match(css, /prefers-reduced-motion/);
  });
});
