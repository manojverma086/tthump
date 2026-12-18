/*
 * The rest of the fixes from the Dec 16, 2026 toddler playtest of Meadow Day:
 *  5. the feeding button is a plate, not a second banana,
 *  6. after a wrong food, the wanted food wiggles and glows,
 *  7. the sun, the clouds and the open sky answer a tap,
 *  8. no pinch zoom or pull-to-refresh during play,
 *  9. "Who is hiding?" every round, and a soft nudge when play goes quiet,
 * 10. 10 minutes by default, and a sleeping friend snores softly when tapped,
 * 11. a sideways phone keeps the hiding places on the grass.
 */
import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { ANIMALS, FOODS, DEFAULT_MINUTES, SESSION_MINUTES } from "../meadow/js/data.mjs";
import {
  foodToHint,
  nudgeDue,
  NUDGE_IDLE_MS,
  MAX_NUDGES,
  skyTapTarget,
  normalizeSettings
} from "../meadow/js/logic.mjs";
import {
  sunNotes,
  twinkleNotes,
  snoreNotes,
  notesLength,
  MAX_GAIN,
  MIN_ATTACK,
  SOFT_WAVES,
  MIN_FREQ,
  MAX_FREQ
} from "../meadow/js/sounds.mjs";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const read = (f) => readFile(path.join(root, f), "utf8");
const between = (src, from, to) => src.slice(src.indexOf(from), src.indexOf(to, src.indexOf(from)));

function assertGentle(notes, label) {
  assert.ok(notes.length > 0, label);
  for (const n of notes) {
    assert.ok(n.gain > 0 && n.gain <= MAX_GAIN, `${label}: gain ${n.gain}`);
    assert.ok(n.attack >= MIN_ATTACK, `${label}: attack ${n.attack}`);
    assert.ok(SOFT_WAVES.includes(n.wave), `${label}: wave ${n.wave}`);
    for (const f of [n.freq, n.to]) assert.ok(f >= MIN_FREQ && f <= MAX_FREQ, `${label}: ${f} Hz`);
  }
}

describe("5. the feeding button is a plate", () => {
  it("is not a food that can sit on the tray", async () => {
    const html = await read("meadow/index.html");
    const btn = between(html, '<button id="toFeed"', "</button>");
    assert.doesNotMatch(btn, /🍌/);
    assert.match(btn, /🍽/);
    for (const f of FOODS) assert.ok(!btn.includes(f.emoji), `${f.en} on the button`);
  });
});

describe("6. help after a wrong food", () => {
  const monkey = ANIMALS.find((a) => a.id === "monkey");

  it("points to the food the animal wants from the first wrong pick", () => {
    assert.equal(foodToHint(monkey, 0), null);
    assert.equal(foodToHint(monkey, 1), monkey.food);
    assert.equal(foodToHint(monkey, 3), monkey.food);
    assert.equal(foodToHint(null, 2), null);
    assert.equal(foodToHint(monkey, NaN), null);
  });

  it("wiggles that food after a wrong pick and starts fresh with each friend", async () => {
    const src = await read("meadow/js/app.mjs");
    const offer = between(src, "async function offer(", "function hintFood(");
    const wrong = offer.slice(offer.indexOf("} else {"));
    assert.match(wrong, /feed\.wrong\+\+/);
    assert.match(wrong, /hintFood\(a\)/);
    assert.match(src, /foodToHint\(a, feed\.wrong\)/);
    assert.match(between(src, "function newDiner(", "function foodButton("), /feed\.wrong = 0/);
  });

  it("wiggles without fighting a drag, and glows", async () => {
    const css = await read("meadow/meadow.css");
    const rule = between(css, ".food.hint {", "}");
    assert.match(rule, /animation: foodHint/);
    assert.match(rule, /box-shadow/);
    const frames = between(css, "@keyframes foodHint", "\n}");
    assert.doesNotMatch(frames, /transform/); // a drag moves the food with transform
  });
});

describe("7. the sky answers a tap", () => {
  const rects = {
    sun: { left: 300, right: 370, top: 40, bottom: 110 },
    clouds: [{ left: 100, right: 220, top: 80, bottom: 120 }],
    skyBottom: 480
  };

  it("finds the sun and the clouds, with room for small fingers", () => {
    assert.equal(skyTapTarget({ x: 335, y: 75 }, rects), "sun");
    assert.equal(skyTapTarget({ x: 390, y: 75 }, rects), "sun"); // just beside it
    assert.equal(skyTapTarget({ x: 160, y: 100 }, rects), "cloud");
    assert.equal(skyTapTarget({ x: 160, y: 145 }, rects), "cloud");
  });

  it("twinkles anywhere else in the sky and leaves the grass alone", () => {
    assert.equal(skyTapTarget({ x: 40, y: 300 }, rects), "sky");
    assert.equal(skyTapTarget({ x: 40, y: 600 }, rects), null);
    assert.equal(skyTapTarget(null, rects), null);
    assert.equal(skyTapTarget({ x: 1, y: 1 }, null), null);
  });

  it("sounds soft: a giggle for the sun and a twinkle for the sky", () => {
    assertGentle(sunNotes(), "sun");
    assertGentle(twinkleNotes(), "twinkle");
    assert.ok(notesLength(sunNotes()) < 0.6);
    assert.ok(notesLength(twinkleNotes()) < 0.4);
  });

  it("leaves animals, spots, foods and buttons to their own answers", async () => {
    const src = await read("meadow/js/app.mjs");
    const handler = between(src, 'meadowEl.addEventListener("pointerdown"', "/* ---------------- a soft nudge");
    assert.match(handler, /closest\("button, \.spot, \.food, \.diner, \.tray, \.parent-bar, \.scene-switch"\)/);
    assert.match(handler, /skyTapTarget\(/);
    assert.match(handler, /sfx\("puff"\)/);
    assert.match(handler, /playNotes\(sunNotes\(\)\)/);
    assert.match(handler, /sparkle\(/);
  });
});

describe("8. no zoom or reload from small fingers", () => {
  it("turns off pinch and pull-to-refresh on the play screens only", async () => {
    const css = await read("meadow/meadow.css");
    assert.match(between(css, "html, body {", "}"), /overscroll-behavior: none/);
    assert.match(between(css, ".screen {", "}"), /touch-action: none/);
    assert.doesNotMatch(between(css, ".parent-overlay {", "}"), /touch-action: none/);
  });

  it("stops iPhone's pinch gesture, except in the grown-ups panel", async () => {
    const src = await read("meadow/js/app.mjs");
    assert.match(src, /addEventListener\("gesturestart", \(e\) => e\.preventDefault\(\)\)/);
    const move = between(src, 'document.addEventListener("touchmove"', "{ passive: false }");
    assert.match(move, /e\.touches\.length > 1/);
    assert.match(move, /\.parent-overlay/);
  });
});

describe("9. every round starts with a question, and quiet play gets a nudge", () => {
  it("asks 'Who is hiding?' every round", async () => {
    const src = await read("meadow/js/app.mjs");
    assert.doesNotMatch(src, /finds % 2/);
    assert.match(between(src, "function friendLeaves(", "async function tapSpot("), /hideNextAnimal\(true\)/);
  });

  it("nudges after about 8 quiet seconds, then waits longer, and stops after a few", () => {
    assert.ok(NUDGE_IDLE_MS >= 6000 && NUDGE_IDLE_MS <= 10000);
    assert.ok(MAX_NUDGES >= 1 && MAX_NUDGES <= 4);
    assert.equal(nudgeDue(0, NUDGE_IDLE_MS - 1, 0), false);
    assert.equal(nudgeDue(0, NUDGE_IDLE_MS, 0), true);
    assert.equal(nudgeDue(0, NUDGE_IDLE_MS + 10, 1), false);
    assert.equal(nudgeDue(0, NUDGE_IDLE_MS * 2, 1), true);
    assert.equal(nudgeDue(0, NUDGE_IDLE_MS * 100, MAX_NUDGES), false);
    assert.equal(nudgeDue(NaN, 1e9, 0), false);
  });

  it("starts the quiet clock again on any tap and each new round, and never nudges a found friend", async () => {
    const src = await read("meadow/js/app.mjs");
    assert.match(src, /document\.addEventListener\("pointerdown", markActivity, true\)/);
    assert.match(between(src, "function hideNextAnimal(", "function replay("), /markActivity\(\)/);
    assert.match(between(src, "function newDiner(", "function foodButton("), /markActivity\(\)/);
    const fn = between(src, "function nudge(", "setInterval(nudge");
    assert.match(fn, /if \(!session \|\| pausedAt \|\| document\.hidden \|\| !parentEl\.hidden \|\| !guidedEl\.hidden\) return;/);
    assert.match(fn, /peek\.revealed \|\| peek\.leaving/);
    // Only lines the narrator already has (and the Bulbul script already covers).
    assert.match(fn, /phraseLines\("who"/);
    assert.match(fn, /phraseLines\("hungry"/);
  });
});

describe("10. a shorter play time and a sleeping meadow that answers", () => {
  it("defaults to 10 minutes, and 15 is still a choice", () => {
    assert.equal(DEFAULT_MINUTES, 10);
    assert.equal(normalizeSettings({}).minutes, 10);
    assert.ok(SESSION_MINUTES.includes(15));
    assert.equal(normalizeSettings({ minutes: 15 }).minutes, 15);
  });

  it("snores softly and low for every animal", () => {
    for (const a of ANIMALS) {
      const notes = snoreNotes(a.id);
      assertGentle(notes, a.id);
      for (const n of notes) assert.ok(n.gain <= 0.07 && n.attack >= 0.15, `${a.id} snore is a whisper`);
      for (const n of notes) assert.ok(n.freq <= 400, `${a.id} snore stays low`);
      assert.ok(notesLength(notes) <= 1.6);
    }
  });

  it("answers a tap on a sleeper without waking it or starting play", async () => {
    const src = await read("meadow/js/app.mjs");
    const night = between(src, "function goNight(", "/* ---------------- grown-up buttons");
    assert.match(night, /snore\(s, a\.id\)/);
    const fn = between(src, "function snore(", "/* ---------------- grown-up buttons");
    assert.match(fn, /playNotes\(snoreNotes\(id\)\)/);
    assert.doesNotMatch(fn, /startPlay|is-sleep|setState/);
    const css = await read("meadow/meadow.css");
    assert.match(css, /\.sleeper\.snore \{ animation: snooze/);
  });
});

describe("11. sideways phones", () => {
  it("keeps all five hiding places in one row on the grass", async () => {
    const css = await read("meadow/meadow.css");
    const land = css.slice(css.indexOf("@media (orientation: landscape) and (max-height: 620px)"));
    assert.ok(land.length > 0);
    assert.match(land, /\.spots \{[^}]*flex-wrap: nowrap/);
    assert.match(land, /\.scene-switch \{[^}]*flex-direction: column/);
  });
});

describe("the new version reaches phones", () => {
  it("bumps the cached files together", async () => {
    const [html, sw, src] = await Promise.all([read("meadow/index.html"), read("meadow/sw.js"), read("meadow/js/app.mjs")]);
    // Later releases bump these again; each must be at least this version.
    const at = (re, text) => Number(text.match(re)[1]);
    assert.ok(at(/meadow\.css\?v=(\d+)/, html) >= 6);
    assert.ok(at(/js\/app\.mjs\?v=(\d+)/, html) >= 13);
    assert.ok(at(/meadow-day-v(\d+)/, sw) >= 13);
    for (const f of ["./meadow.css?v=", "./js/app.mjs?v=", "./js/logic.mjs?v=", "./js/sounds.mjs?v="]) assert.ok(sw.includes(f), f);
    assert.ok(at(/logic\.mjs\?v=(\d+)/, src) >= 6);
    assert.ok(at(/sounds\.mjs\?v=(\d+)/, src) >= 4);
  });
});
