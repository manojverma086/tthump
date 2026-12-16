/*
 * Silly surprises (Dec 16, 2026): now and then a found friend in Peekaboo
 * sneezes, gets the hiccups, has a hat drop onto its head, or a second
 * friend pops out of the same hiding place. Rare, varied, soft and short.
 */
import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { ANIMALS } from "../meadow/js/data.mjs";
import {
  SURPRISES,
  SURPRISE_MIN_GAP,
  SURPRISE_MAX_GAP,
  surpriseFor,
  buddyFor,
  surprisePrompt
} from "../meadow/js/logic.mjs";
import {
  sneezeNotes,
  hiccupNotes,
  boingNotes,
  notesLength,
  MAX_GAIN,
  MIN_ATTACK,
  SOFT_WAVES,
  MIN_FREQ,
  MAX_FREQ
} from "../meadow/js/sounds.mjs";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const read = (f) => readFile(path.join(root, f), "utf8");

// A small seeded random, so the long runs below are the same every time.
function seeded(seed) {
  let x = seed >>> 0;
  return () => {
    x = (x * 1664525 + 1013904223) >>> 0;
    return x / 2 ** 32;
  };
}

/** Plays `finds` rounds and returns the find number and kind of each surprise. */
function run(finds, rng) {
  const seen = [];
  let lastFind = 0;
  let lastKind = null;
  for (let f = 1; f <= finds; f++) {
    const k = surpriseFor(f, lastFind, lastKind, rng);
    if (k) {
      seen.push({ f, k });
      lastFind = f;
      lastKind = k;
    }
  }
  return seen;
}

describe("when a surprise happens", () => {
  it("never on the first two finds", () => {
    for (let s = 1; s <= 50; s++) {
      const first = run(10, seeded(s))[0];
      assert.ok(first.f >= SURPRISE_MIN_GAP, `seed ${s}: first surprise on find ${first.f}`);
    }
  });

  it("never close together, and never too far apart", () => {
    for (let s = 1; s <= 50; s++) {
      const seen = run(200, seeded(s));
      let prev = 0;
      for (const { f } of seen) {
        assert.ok(f - prev >= SURPRISE_MIN_GAP, `seed ${s}: gap ${f - prev}`);
        assert.ok(f - prev <= SURPRISE_MAX_GAP, `seed ${s}: gap ${f - prev}`);
        prev = f;
      }
    }
  });

  it("never the same surprise twice in a row, and every kind shows up", () => {
    const seen = run(400, seeded(7));
    for (let i = 1; i < seen.length; i++) assert.notEqual(seen[i].k, seen[i - 1].k);
    for (const k of SURPRISES) assert.ok(seen.some((x) => x.k === k), `${k} never happened`);
  });

  it("is sure by the longest gap, even with an unlucky dice", () => {
    const never = () => 0.99;
    assert.equal(surpriseFor(SURPRISE_MAX_GAP - 1, 0, null, never), null);
    assert.ok(SURPRISES.includes(surpriseFor(SURPRISE_MAX_GAP, 0, null, never)));
  });

  it("brings a different friend for the buddy surprise", () => {
    const rng = seeded(3);
    for (const a of ANIMALS) {
      for (let i = 0; i < 20; i++) {
        const b = buddyFor(a.id, rng);
        assert.notEqual(b, a.id);
        assert.ok(ANIMALS.some((x) => x.id === b));
      }
    }
  });
});

describe("the grown-up's line for a surprise", () => {
  it("gives one line per language, Hindi first for both", () => {
    for (const k of SURPRISES) {
      assert.deepEqual(surprisePrompt(k, "hi").map((l) => l.lang), ["hi"]);
      assert.deepEqual(surprisePrompt(k, "en").map((l) => l.lang), ["en"]);
      assert.deepEqual(surprisePrompt(k, "both").map((l) => l.lang), ["hi", "en"]);
      for (const l of surprisePrompt(k, "both")) assert.ok(l.text.length > 0 && l.text.length < 40);
    }
    assert.deepEqual(surprisePrompt("nope", "both"), []);
  });
});

describe("surprise sounds stay soft", () => {
  const all = [
    ...ANIMALS.flatMap((a) => [["sneeze " + a.id, sneezeNotes(a.id)], ["hiccup " + a.id, hiccupNotes(a.id)]]),
    ["boing", boingNotes()]
  ];
  for (const [name, notes] of all) {
    it(name, () => {
      assert.ok(notesLength(notes) <= 1.2, "short");
      for (const n of notes) {
        assert.ok(SOFT_WAVES.includes(n.wave), "soft wave");
        assert.ok(n.gain > 0 && n.gain <= MAX_GAIN * 0.7, "quieter than a tap's limit");
        assert.ok(n.attack >= MIN_ATTACK, "fades in");
        for (const f of [n.freq, n.to]) assert.ok(f >= MIN_FREQ && f <= MAX_FREQ, `pitch ${f}`);
      }
    });
  }
});

describe("surprises in the page", () => {
  it("come after a find in Peekaboo, and clean up for the next round", async () => {
    const src = await read("meadow/js/app.mjs");
    const find = src.slice(src.indexOf("async function tapSpot("), src.indexOf("function flutter("));
    assert.match(find, /surpriseFor\(peek\.finds, peek\.lastSurpriseFind, peek\.lastSurprise\)/);
    assert.match(find, /playSurprise\(/);
    const hide = src.slice(src.indexOf("function hideNextAnimal("), src.indexOf("function replay("));
    assert.match(hide, /\.buddy/);
    assert.match(hide, /SURPRISE_MOVES/);
    // The friend stays for the whole surprise.
    const play = src.slice(src.indexOf("function playSurprise("), src.indexOf("/* ---------------- feed the friends"));
    assert.match(play, /planLeave\(\)/);
    assert.match(play, /surprisePrompt\(kind, settings\.lang\)/);
  });

  it("are drawn in CSS, with no image or sound files", async () => {
    const [chars, css, src] = await Promise.all([read("meadow/characters.css"), read("meadow/meadow.css"), read("meadow/js/app.mjs")]);
    assert.match(chars, /\.is-sneeze \.ch \.head/);
    assert.match(chars, /\.is-hiccup \.ch \.bob/);
    assert.match(css, /\.silly-hat\s*\{/);
    assert.match(css, /\.buddy\s*\{/);
    const play = src.slice(src.indexOf("function playSurprise("), src.indexOf("/* ---------------- feed the friends"));
    assert.doesNotMatch(play, /\.(mp3|wav|ogg|png|jpg|svg)["']/);
  });

  it("the new files reach phones", async () => {
    const [html, sw, src] = await Promise.all([read("meadow/index.html"), read("meadow/sw.js"), read("meadow/js/app.mjs")]);
    const at = (re, text) => Number(text.match(re)[1]);
    assert.ok(at(/meadow-day-v(\d+)/, sw) >= 15);
    assert.ok(at(/js\/app\.mjs\?v=(\d+)/, html) >= 15);
    assert.ok(at(/characters\.css\?v=(\d+)/, html) >= 3);
    assert.ok(at(/logic\.mjs\?v=(\d+)/, src) >= 8);
    assert.ok(at(/sounds\.mjs\?v=(\d+)/, src) >= 5);
  });
});
