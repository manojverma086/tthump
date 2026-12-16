/*
 * Bubbles (Dec 16, 2026): a bubble wand in the grass blows soft bubbles
 * that drift up across the meadow. A tap pops one with a "plip", every
 * third pop becomes a butterfly, and the ones nobody pops float away.
 */
import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import {
  bubbleBatch,
  popMakesButterfly,
  MAX_BUBBLES,
  BUBBLES_PER_BLOW,
  MIN_BUBBLE_PX,
  MAX_BUBBLE_PX,
  MIN_BUBBLE_MS,
  MAX_BUBBLE_MS,
  BUTTERFLY_EVERY,
  WAND_REST_MS
} from "../meadow/js/logic.mjs";
import { blowNotes, popNotes, notesLength, MAX_GAIN, MIN_ATTACK, SOFT_WAVES, MIN_FREQ, MAX_FREQ } from "../meadow/js/sounds.mjs";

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

describe("a blow of the wand", () => {
  it("blows a handful of big, slow bubbles", () => {
    const rng = seeded(5);
    for (let i = 0; i < 100; i++) {
      const batch = bubbleBatch(0, rng);
      assert.equal(batch.length, BUBBLES_PER_BLOW);
      for (const b of batch) {
        assert.ok(b.size >= MIN_BUBBLE_PX && b.size <= MAX_BUBBLE_PX, `size ${b.size}`);
        assert.ok(b.size >= 44, "at least a fingertip");
        assert.ok(b.ms >= MIN_BUBBLE_MS && b.ms <= MAX_BUBBLE_MS, `ms ${b.ms}`);
        assert.ok(b.rise > 0.5 && b.rise < 0.9, `rise ${b.rise}`);
        assert.ok(Math.abs(b.dx) <= 260);
      }
    }
  });

  it("never puts more than MAX_BUBBLES on screen", () => {
    assert.equal(bubbleBatch(MAX_BUBBLES - 2).length, 2);
    assert.equal(bubbleBatch(MAX_BUBBLES).length, 0);
    assert.equal(bubbleBatch(MAX_BUBBLES + 3).length, 0);
    assert.ok(MAX_BUBBLES <= 12);
  });

  it("lets the bubbles out one after another", () => {
    const d = bubbleBatch(0).map((b) => b.delay);
    for (let i = 1; i < d.length; i++) assert.ok(d[i] > d[i - 1]);
  });
});

describe("popping", () => {
  it("turns every third pop into a butterfly", () => {
    assert.equal(BUTTERFLY_EVERY, 3);
    const made = Array.from({ length: 9 }, (_, i) => popMakesButterfly(i + 1));
    assert.deepEqual(made, [false, false, true, false, false, true, false, false, true]);
    assert.equal(popMakesButterfly(0), false);
  });

  it("sounds soft, and each pop is a step of a little tune", () => {
    const all = [["blow", blowNotes()], ...Array.from({ length: 6 }, (_, i) => [`pop ${i}`, popNotes(i)])];
    for (const [name, notes] of all) {
      assert.ok(notesLength(notes) <= 0.6, `${name} short`);
      for (const n of notes) {
        assert.ok(SOFT_WAVES.includes(n.wave), name);
        assert.ok(n.gain > 0 && n.gain <= MAX_GAIN * 0.6, `${name} quiet`);
        assert.ok(n.attack >= MIN_ATTACK, `${name} fades in`);
        for (const f of [n.freq, n.to]) assert.ok(f >= MIN_FREQ && f <= MAX_FREQ, `${name} pitch ${f}`);
      }
    }
    assert.notEqual(popNotes(0)[0].freq, popNotes(1)[0].freq);
  });
});

describe("bubbles in the page", () => {
  it("has a big wand to tap in the grass", async () => {
    const [html, css] = await Promise.all([read("meadow/index.html"), read("meadow/meadow.css")]);
    assert.match(html, /<button id="wand" class="wand" type="button" aria-label="Blow bubbles">/);
    const wand = between(css, ".wand {", "}");
    assert.match(wand, /width: 72px/);
    assert.match(wand, /height: 72px/);
    assert.match(css, /\.bubble::before\s*\{[^}]*inset: -14px/);
  });

  it("rests between blows, pops on a tap, and cleans up", async () => {
    const src = await read("meadow/js/app.mjs");
    const blow = between(src, 'wandEl.addEventListener("pointerdown"', "function blowBubble(");
    assert.match(blow, /WAND_REST_MS/);
    assert.match(blow, /bubbleBatch\(onScreen\)/);
    const bubble = between(src, "function blowBubble(", "function bubbleButterfly(");
    assert.match(bubble, /e\.stopPropagation\(\)/); // a pop is not a sky tap
    assert.match(bubble, /popNotes\(pops\)/);
    assert.match(bubble, /popMakesButterfly\(pops\)/);
    assert.match(bubble, /el\.remove\(\)/);
    assert.ok(WAND_REST_MS >= 300);
  });

  it("the new files reach phones", async () => {
    const [html, sw, src] = await Promise.all([read("meadow/index.html"), read("meadow/sw.js"), read("meadow/js/app.mjs")]);
    const at = (re, text) => Number(text.match(re)[1]);
    assert.ok(at(/meadow-day-v(\d+)/, sw) >= 16);
    assert.ok(at(/js\/app\.mjs\?v=(\d+)/, html) >= 16);
    assert.ok(at(/meadow\.css\?v=(\d+)/, html) >= 9);
    assert.ok(at(/logic\.mjs\?v=(\d+)/, src) >= 9);
    assert.ok(at(/sounds\.mjs\?v=(\d+)/, src) >= 6);
  });
});
