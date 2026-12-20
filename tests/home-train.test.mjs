// Manoj said "Build all three" (Dec 20) to the team's top ideas. The first
// is the train of friends: now and then a little train chugs through the
// jungle at the bottom of the home page, stops in the middle and chugs
// off. Its three open wagons each carry a Meadow Day animal with only its
// ears showing; a tap pops it up with its call and name (peekaboo). A tap
// on the engine puffs smoke and whistles. Our own art, sounds made in
// code, nothing from any train show.
import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

import {
  TRAIN_FIRST_MS,
  TRAIN_GAP_MIN_MS,
  TRAIN_GAP_MAX_MS,
  TRAIN_ARRIVE_MS,
  TRAIN_STOP_MS,
  TRAIN_TAP_WAIT_MS,
  TRAIN_MAX_STOP_MS,
  TRAIN_LEAVE_MS,
  POP_MS,
  COACHES,
  trainGap,
  trainLeavesAt,
  TRAIN_ANIMALS,
  riderOrder,
  ridersFor,
  TRAIN_MIN_JUNGLE,
  UNIT_SHARE,
  TRAIN_UNITS,
  CAR_UNITS,
  TRACK_SHARE,
  trainFits,
  trainUnit,
  engineLines,
  riderLines,
  engineBoard,
  engineSVG,
  coachSVG,
  engineNotes,
  arriveNotes
} from "../js/jungle/train.mjs";
import { ANIMALS } from "../meadow/js/data.mjs";
import { MIN_JUNGLE } from "../js/jungle/dinos.mjs";
import { notesLength, MAX_GAIN, MIN_ATTACK, SOFT_WAVES, MIN_FREQ, MAX_FREQ } from "../meadow/js/sounds.mjs";

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");
const read = (f) => readFile(path.join(root, f), "utf8");
const TRAIN_FILES = ["js/jungle/train.mjs", "js/home-train.mjs", "jungle.css"];
const cssBlock = (css, sel) => css.slice(css.indexOf(`\n${sel} {`), css.indexOf("}", css.indexOf(`\n${sel} {`)));

describe("train of friends: on the page", () => {
  it("is started by the jungle, which lends it its sound and voice, and the page asks for the new files", async () => {
    const html = await read("index.html");
    assert.match(html, /<link rel="stylesheet" href="jungle\.css\?v=3">/);
    assert.match(html, /<script type="module" src="js\/home-jungle\.mjs\?v=3"><\/script>/);
    const jungle = await read("js/home-jungle.mjs");
    assert.match(jungle, /import \{ startTrain \} from "\.\/home-train\.mjs\?v=1";/);
    assert.match(jungle, /hushTrain = startTrain\(jungle, \{\s*ensureAudio,\s*running: \(\) => !!ctx && ctx\.state === "running",\s*playNotes,\s*say,\s*settings\s*\}\);/);
    // Going to a play area stops a call mid-moo too.
    assert.match(jungle, /function hush\(\) \{\n  if \(hushTrain\) hushTrain\(\);/);
    const train = await read("js/home-train.mjs");
    assert.match(train, /from "\.\/jungle\/train\.mjs\?v=1";/);
    // The same module versions the rest of the site asks for, so nothing is loaded twice.
    assert.match(train, /from "\.\.\/meadow\/js\/data\.mjs\?v=5";/);
    assert.match(train, /from "\.\.\/meadow\/js\/characters\.mjs\?v=3";/);
    assert.match(await read("js/home-art.mjs"), /characters\.mjs\?v=3/);
    assert.match(await read("js/jungle/train.mjs"), /from "\.\/dinos\.mjs\?v=2";/);
    assert.match(jungle, /from "\.\/jungle\/dinos\.mjs\?v=2";/);
  });

  it("talks to nothing on the internet: no fetches or outside addresses; the calls are the game's own clips", async () => {
    for (const f of TRAIN_FILES) {
      const src = await read(f);
      assert.doesNotMatch(src, /\bfetch\(|XMLHttpRequest|sendBeacon|WebSocket|https?:\/\//, f);
      assert.doesNotMatch(src, /\burl\(/, `${f}: no pictures loaded from files`);
    }
    const src = await read("js/home-train.mjs");
    assert.match(src, /new Audio\(new URL\("meadow\/" \+ soundOf\[id\], document\.baseURI\)\.href\)/);
    // Every rider's clip is a file in the repo, on this site.
    for (const a of ANIMALS) {
      assert.doesNotMatch(a.sound, /^[a-z]+:|^\/\//, a.id);
      await readFile(path.join(root, "meadow", a.sound));
    }
  });

  it("only uses voices and sound lent by the jungle: no audio of its own, no timers after the home screen is gone", async () => {
    const src = await read("js/home-train.mjs");
    assert.doesNotMatch(src, /new (webkit)?AudioContext|speechSynthesis/);
    const down = src.slice(src.indexOf('jungle.addEventListener("pointerdown"'), src.indexOf('jungle.addEventListener("click"'));
    assert.match(down, /cheer\(btn\)/);
    assert.doesNotMatch(down, /speak\(|ensureAudio|play\(|say\(/, "the touch itself only draws");
    const speak = src.slice(src.indexOf("function speak("), src.indexOf('jungle.addEventListener("pointerdown"'));
    assert.match(speak, /if \(gone \|\| !jungle\.isConnected\) return;/);
    // The name after a call never comes once the child has gone to play something else.
    assert.match(speak, /if \(said\.done \|\| gone \|\| calling !== call\) return;/);
    assert.match(src, /return function hush\(\) \{\n    if \(calling\) calling\.pause\(\);\n    calling = null;/);
    // No more trains once A to Z has taken the home screen away.
    assert.match(src, /if \(!jungle\.isConnected\) gone = true;/);
    assert.match(src, /const canCome = \(\) => !gone && jungle\.isConnected && !jungle\.hidden && !document\.hidden && trainFits\(jungleH\(\)\);/);
  });
});

describe("train of friends: who rides and when", () => {
  it("carries Meadow Day's eight friends, three at a time, everyone within three trains", () => {
    assert.deepEqual(TRAIN_ANIMALS, ANIMALS.map((a) => a.id));
    assert.equal(COACHES, 3);
    let seed = 7;
    const rng = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
    for (let round = 0; round < 20; round++) {
      const order = riderOrder(rng);
      assert.deepEqual([...order].sort(), [...TRAIN_ANIMALS].sort(), "every friend once");
      const seen = new Set();
      for (let v = 0; v < 3; v++) {
        const riders = ridersFor(order, v);
        assert.equal(riders.length, 3);
        assert.equal(new Set(riders).size, 3, "no friend twice in one train");
        riders.forEach((r) => seen.add(r));
      }
      assert.equal(seen.size, 8);
    }
    assert.deepEqual(ridersFor(null, 0), TRAIN_ANIMALS.slice(0, 3));
    assert.deepEqual(ridersFor(["cow", "dog", "cat", "hen"], 1), ["hen", "cow", "dog"]);
  });

  it("comes soon, then now and then, and waits longer while a child is tapping, but always goes on", () => {
    assert.ok(TRAIN_FIRST_MS >= 2000 && TRAIN_FIRST_MS <= 6000);
    assert.equal(trainGap(() => 0), TRAIN_GAP_MIN_MS);
    assert.equal(trainGap(() => 0.9999999), TRAIN_GAP_MAX_MS);
    assert.ok(TRAIN_GAP_MIN_MS >= 20000, "not a constant parade");
    assert.ok(TRAIN_ARRIVE_MS >= 3000 && TRAIN_LEAVE_MS >= 3000, "slow enough to follow with a finger");
    assert.equal(trainLeavesAt(1000), 1000 + TRAIN_STOP_MS);
    assert.equal(trainLeavesAt(1000, 1000 + TRAIN_STOP_MS - 1000), 1000 + TRAIN_STOP_MS - 1000 + TRAIN_TAP_WAIT_MS);
    assert.equal(trainLeavesAt(1000, 1000 + 60000), 1000 + TRAIN_MAX_STOP_MS, "never stays for ever");
    assert.equal(trainLeavesAt(1000, 500), 1000 + TRAIN_STOP_MS, "a tap before it stopped doesn't count");
    assert.ok(POP_MS >= 1500 && POP_MS <= 3000);
  });

  it("only comes when the jungle is shown and tall enough for fingers, and fits across the screen", async () => {
    assert.ok(TRAIN_MIN_JUNGLE > MIN_JUNGLE);
    assert.equal(trainFits(70), false, "a phone on its side");
    assert.equal(trainFits(108), true, "a small phone");
    for (const [h, w] of [[108, 360], [113, 375], [146, 412], [170, 768], [90, 320]]) {
      const u = trainUnit(h, w);
      assert.ok(u * TRAIN_UNITS <= w - 16 + 0.01, `${w} wide: the train fits`);
      assert.ok(u <= h * UNIT_SHARE + 0.01);
      if (h >= 108) assert.ok(u >= 55, `${w}x${h}: wagons big enough to tap (${Math.round(u)} px)`);
    }
    const css = await read("jungle.css");
    const train = cssBlock(css, ".train");
    assert.match(train, new RegExp(`--tu: min\\(calc\\(var\\(--jh\\) \\* ${UNIT_SHARE}\\), calc\\(\\(100vw - 16px\\) / ${TRAIN_UNITS}\\)\\);`));
    assert.match(train, new RegExp(`--tw: calc\\(var\\(--tu\\) \\* ${TRAIN_UNITS}\\);`));
    assert.match(train, new RegExp(`bottom: calc\\(var\\(--jh\\) \\* ${TRACK_SHARE}\\);`));
    assert.match(train, new RegExp(`height: calc\\(var\\(--tu\\) \\* ${CAR_UNITS}\\);`));
    // A popped-up rider stays inside the jungle: its box sits 0.2 up, is
    // 0.74 tall and rises 0.48, all in wagon widths.
    assert.match(cssBlock(css, ".coach-rider"), /bottom: calc\(var\(--tu\) \* 0\.2\);\s*width: calc\(var\(--tu\) \* 0\.74\);\s*height: calc\(var\(--tu\) \* 0\.74\);/);
    assert.match(css, /\.train-btn\.is-up \.coach-rider \{ transform: translateY\(calc\(var\(--tu\) \* -0\.48\)\); \}/);
    assert.ok(TRACK_SHARE + UNIT_SHARE * (0.2 + 0.74 + 0.48) < 0.9, "a popped-up rider stays under the top of the jungle");
    assert.ok(TRACK_SHARE + UNIT_SHARE * CAR_UNITS < 0.9);
    // Engine 1.15, three wagons and three couplings of 0.06.
    assert.ok(Math.abs(1.15 + 3 + 3 * 0.06 - TRAIN_UNITS) < 0.001);
  });
});

describe("train of friends: never in the way", () => {
  it("takes taps only on its cars, not the air above them, and sits in front of the ferns", async () => {
    const css = await read("jungle.css");
    assert.match(cssBlock(css, ".train"), /pointer-events: none;/);
    assert.match(cssBlock(css, ".train-car"), /pointer-events: none;/);
    const btn = cssBlock(css, ".train-btn");
    assert.match(btn, /pointer-events: auto;/);
    assert.match(btn, /height: calc\(var\(--tu\) \* 0\.86\);/, "the wagon and the ears, not the sky");
    assert.match(btn, /touch-action: manipulation;/);
    const src = await read("js/home-train.mjs");
    assert.match(src, /front\.after\(train\);/);
  });

  it("moves with transforms only, keeps the riders' pictures still, and stays put for less motion", async () => {
    const css = await read("jungle.css");
    const trainCss = css.slice(css.indexOf("The train of friends (Dec 20, 2026)"));
    for (const kf of trainCss.match(/@keyframes [\s\S]*?\n\}/g) || []) {
      assert.doesNotMatch(kf.replace(/transform:/g, ""), /\b(left|top|width|height|margin)\s*:/, kf.slice(0, 30));
    }
    assert.match(trainCss, /\.coach-rider \.ch,\n\.coach-rider \.ch \* \{ animation: none !important; \}/, "nothing inside a rider's SVG moves");
    const calm = trainCss.slice(trainCss.indexOf("@media (prefers-reduced-motion: reduce)"));
    assert.match(calm, /\.train,\n  \.train\.is-arriving,\n  \.train\.is-leaving \{ animation: none; transform: translateX\(var\(--stop\)\); \}/);
    assert.match(calm, /\.train \.car-bob,/);
    assert.match(calm, /\.train-btn\.is-up \.train-puff i \{ animation: none; \}/);
    const src = await read("js/home-train.mjs");
    assert.match(src, /matchMedia\("\(prefers-reduced-motion: reduce\)"\)/);
    assert.match(src, /if \(calm\.matches\) return stop\(\);/);
    assert.match(src, /if \(calm\.matches\) return away\(\);/);
  });

  it("the browser check waits for the train, taps every car and keeps it away from the tiles", async () => {
    const check = await read("tests/browser/page-check.mjs");
    assert.match(check, /async function checkTrain/);
    assert.match(check, /reaches up near the words above/);
    assert.match(check, /the train came on a screen with no room for it/);
    assert.match(check, /train animations running/);
  });
});

describe("train of friends: our own, friendly and quiet", () => {
  it("has our own engine and wagons: shapes only, no face on the engine, nothing from a train show", async () => {
    const banned = /thomas|percy|gordon|james the|tank engine|chuggington|brewster|wilson|koko|polar express|island of sodor|sodor|tayo|robocar|ttt|choo-choo charles/i;
    for (const f of TRAIN_FILES) assert.doesNotMatch(await read(f), banned, f);
    const engine = engineSVG();
    assert.match(engine, /^<svg class="train-art train-engine-art" viewBox="0 0 115 100"/);
    assert.doesNotMatch(engine, /eye|mouth|smile|cheek|face/i, "no face on the engine");
    for (const k of [0, 1, 2]) assert.match(coachSVG(k), /^<svg class="train-art train-coach-art" viewBox="0 0 100 70"/);
    assert.notEqual(coachSVG(0), coachSVG(1), "each wagon its own colour");
    for (const svg of [engine, coachSVG(0), coachSVG(5), coachSVG(-1)]) {
      assert.doesNotMatch(svg, /<image|href=|<text|<script|on[a-z]+=/i, "shapes only");
      assert.doesNotMatch(svg, /<polygon|<polyline|<line\b/, "nothing pointed");
      for (const rect of svg.match(/<rect [^>]+>/g) || []) assert.match(rect, /rx="[\d.]+"/, "round corners");
    }
  });

  it("says its name and each rider's name in the family's language, Hindi first for both", () => {
    assert.deepEqual(engineLines("both"), [
      { lang: "hi", text: "छुक छुक, रेल गाड़ी!" },
      { lang: "en", text: "Choo choo, train!" }
    ]);
    assert.deepEqual(engineLines("en"), [{ lang: "en", text: "Choo choo, train!" }]);
    assert.deepEqual(engineBoard("hi"), [{ lang: "hi", text: "रेल गाड़ी" }]);
    assert.deepEqual(riderLines("cow", "both"), [
      { lang: "hi", text: "गाय" },
      { lang: "en", text: "Cow" }
    ]);
    for (const id of TRAIN_ANIMALS) {
      const [hi, en] = riderLines(id, "both");
      assert.match(hi.text, /^[\u0900-\u097F]+$/, `${id} in Devanagari`);
      assert.match(en.text, /^[A-Z][a-z]+$/);
    }
    assert.deepEqual(riderLines("nobody", "both"), []);
  });

  it("is named for screen readers, and shows each name on the car for a family with no phone voice", async () => {
    const src = await read("js/home-train.mjs");
    assert.match(src, /el\.setAttribute\("aria-label", "Train of friends"\);/);
    assert.match(src, /named\(riderLines\(id, "both"\)\)/);
    assert.match(src, /<span class="sr-only" lang="\$\{l\.lang\}">\$\{l\.text\}<\/span>/);
    assert.match(src, /board\(riderLines\(id, lang\)\)/);
  });

  it("chugs and whistles softly, inside Meadow Day's limits", () => {
    for (const notes of [engineNotes(), arriveNotes()]) {
      assert.ok(notes.length >= 2);
      for (const n of notes) {
        assert.ok(n.gain > 0 && n.gain <= MAX_GAIN, `gain ${n.gain}`);
        assert.ok(n.attack >= MIN_ATTACK);
        assert.ok(SOFT_WAVES.includes(n.wave));
        for (const f of [n.freq, n.to]) assert.ok(f >= MIN_FREQ && f <= MAX_FREQ, `pitch ${f}`);
      }
      assert.ok(notesLength(notes) < 1.5);
    }
    // The rolling-in chuff is quieter than a tap, and only plays once sound is already on.
    assert.ok(Math.max(...arriveNotes().map((n) => n.gain)) < Math.max(...engineNotes().map((n) => n.gain)));
    engineNotes()[0].gain = 1;
    assert.ok(engineNotes()[0].gain <= MAX_GAIN, "a copy each time");
  });

  it("makes no sound on its own until a child has tapped something", async () => {
    const src = await read("js/home-train.mjs");
    assert.match(src, /if \(kit\.running\(\)\) kit\.playNotes\("train-arrive", arriveNotes\(\)\);/);
    assert.doesNotMatch(src.slice(src.indexOf("function arrive()"), src.indexOf("function stop()")), /ensureAudio|say\(|\.play\(\)/);
  });
});
