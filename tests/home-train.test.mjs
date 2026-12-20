// Manoj said "Build all three" (Dec 20) to the team's top ideas. The first
// is the train of friends: now and then a little train chugs through the
// jungle at the bottom of the home page, stops in the middle and chugs
// off. Its open wagons (three, two on a small phone) each carry a Meadow Day animal with only its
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
  SMALL_COACHES,
  SMALL_SCREEN_W,
  coachesFor,
  trainUnits,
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
  engineNotes
} from "../js/jungle/train.mjs";
import { ANIMALS } from "../meadow/js/data.mjs";
import { MIN_JUNGLE } from "../js/jungle/dinos.mjs";
import { notesLength, MAX_GAIN, MIN_ATTACK, SOFT_WAVES, MIN_FREQ, MAX_FREQ, CLIP_MOODS } from "../meadow/js/sounds.mjs";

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
    assert.match(jungle, /hushTrain = startTrain\(jungle, \{\s*ensureAudio,\s*output: \(\) => out,\s*playNotes,\s*say,\s*settings\s*\}\);/);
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

  it("talks to nothing on the internet: it only reads the game's own clips from this site", async () => {
    for (const f of TRAIN_FILES) {
      const src = await read(f);
      assert.doesNotMatch(src, /XMLHttpRequest|sendBeacon|WebSocket|https?:\/\//, f);
      assert.doesNotMatch(src, /\burl\(/, `${f}: no pictures loaded from files`);
    }
    const src = await read("js/home-train.mjs");
    // The one read: a rider's clip, by its path in Meadow Day's own list, on this site.
    assert.equal((src.match(/\bfetch\(/g) || []).length, 1);
    assert.match(src, /fetch\(new URL\("meadow\/" \+ soundOf\[id\], document\.baseURI\)\.href\)/);
    assert.doesNotMatch(src, /new Audio\(/, "played through the jungle's sound, not a raw media element");
    for (const a of ANIMALS) {
      assert.doesNotMatch(a.sound, /^[a-z]+:|^\/\//, a.id);
      await readFile(path.join(root, "meadow", a.sound));
    }
    // The page's own policy refuses any other site.
    assert.match(await read("index.html"), /connect-src 'self' https:\/\/formspree\.io http:\/\/127\.0\.0\.1:8787 http:\/\/127\.0\.0\.1:8788;/);
  });

  it("plays each call like Meadow Day: evened out, through the jungle's volume, cut at the longest call", async () => {
    const src = await read("js/home-train.mjs");
    assert.match(src, /clipLevelGain\(buf\.getChannelData\(0\), buf\.sampleRate, CLIP_MOODS\.hello\.maxSec\)/);
    assert.match(src, /g\.connect\(kit\.output\(\)\);/);
    assert.match(src, /const len = Math\.min\(clip\.buf\.duration, CLIP_MOODS\.hello\.maxSec\);/);
    assert.match(src, /g\.gain\.linearRampToValueAtTime\(0\.0001, t \+ len\);/, "faded at the end, no click");
    assert.ok(CLIP_MOODS.hello.maxSec <= 2.5);
    // One call at a time, and a name only after the call of the latest tap.
    const speak = src.slice(src.indexOf("function speak("), src.indexOf('jungle.addEventListener("pointerdown"'));
    assert.match(speak, /const token = \+\+callToken;\n    clearTimeout\(nameTimer\);\n    quiet\(\);/);
    assert.match(speak, /if \(token === callToken && !gone && jungle\.isConnected\) kit\.say\(lines, prefs\);/);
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
    assert.match(src, /return function hush\(\) \{\n    callToken\+\+;\n    clearTimeout\(nameTimer\);\n    quiet\(\);/);
    // No more trains once A to Z has taken the home screen away.
    assert.match(src, /if \(!jungle\.isConnected\) return goAway\(\);/);
    const goAway = src.slice(src.indexOf("function goAway()"), src.indexOf("\n  }\n", src.indexOf("function goAway()")));
    assert.match(goAway, /gone = true;/);
    assert.match(goAway, /document\.removeEventListener\("visibilitychange", onVisible\);/, "lets go of the page");
    assert.match(goAway, /delete clipBufs\[id\]/, "and of the decoded calls");
    assert.match(src, /const canCome = \(\) => !gone && jungle\.isConnected && !jungle\.hidden && !document\.hidden && trainFits\(jungleH\(\)\);/);
  });
});

describe("train of friends: who rides and when", () => {
  it("carries Meadow Day's eight friends, three at a time (two on a small phone), everyone within a few trains", () => {
    assert.deepEqual(TRAIN_ANIMALS, ANIMALS.map((a) => a.id));
    assert.equal(COACHES, 3);
    assert.equal(SMALL_COACHES, 2);
    assert.equal(coachesFor(360), 2);
    assert.equal(coachesFor(SMALL_SCREEN_W - 1), 2);
    assert.equal(coachesFor(412), 3);
    let seed = 7;
    const rng = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
    for (const count of [3, 2]) {
      for (let round = 0; round < 20; round++) {
        const order = riderOrder(rng);
        assert.deepEqual([...order].sort(), [...TRAIN_ANIMALS].sort(), "every friend once");
        const seen = new Set();
        let seated = 0;
        for (let v = 0; v < Math.ceil(8 / count); v++) {
          const riders = ridersFor(order, seated, count);
          seated += riders.length;
          assert.equal(riders.length, count);
          assert.equal(new Set(riders).size, count, "no friend twice in one train");
          riders.forEach((r) => seen.add(r));
        }
        assert.equal(seen.size, 8);
      }
    }
    assert.deepEqual(ridersFor(null, 0), TRAIN_ANIMALS.slice(0, 3));
    assert.deepEqual(ridersFor(["cow", "dog", "cat", "hen"], 3), ["hen", "cow", "dog"]);
  });

  it("comes soon, then now and then, and waits longer while a child is tapping, but always goes on", () => {
    assert.ok(TRAIN_FIRST_MS >= 6000 && TRAIN_FIRST_MS <= 12000, "after a moment to look at the tiles");
    assert.equal(trainGap(() => 0), TRAIN_GAP_MIN_MS);
    assert.equal(trainGap(() => 0.9999999), TRAIN_GAP_MAX_MS);
    assert.ok(TRAIN_GAP_MIN_MS >= 45000, "a surprise, not a parade");
    // On screen a third of the time at most, even with no taps in a quiet stretch.
    assert.ok((TRAIN_ARRIVE_MS + TRAIN_STOP_MS + TRAIN_LEAVE_MS) / (TRAIN_ARRIVE_MS + TRAIN_STOP_MS + TRAIN_LEAVE_MS + TRAIN_GAP_MIN_MS) < 0.33);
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
    assert.equal(TRAIN_UNITS, trainUnits(3));
    assert.ok(Math.abs(trainUnits(2) - 3.27) < 0.001);
    for (const [h, w] of [[108, 360], [113, 375], [146, 412], [170, 768], [90, 320]]) {
      const u = trainUnit(h, w);
      assert.ok(u * trainUnits(coachesFor(w)) <= w - 16 + 0.01, `${w} wide: the train fits`);
      assert.ok(u <= h * UNIT_SHARE + 0.01);
      if (h >= 108) assert.ok(u >= 55, `${w}x${h}: wagons big enough to tap (${Math.round(u)} px)`);
    }
    const css = await read("jungle.css");
    const train = cssBlock(css, ".train");
    assert.match(train, /--units: calc\(1\.15 \+ 1\.06 \* var\(--cars, 3\)\);/);
    assert.match(train, new RegExp(`--tu: min\\(calc\\(var\\(--jh\\) \\* ${UNIT_SHARE}\\), calc\\(\\(100vw - 16px\\) / var\\(--units\\)\\)\\);`));
    assert.match(train, /--tw: calc\(var\(--tu\) \* var\(--units\)\);/);
    assert.match(await read("js/home-train.mjs"), /el\.style\.setProperty\("--cars", String\(riders\.length\)\);/);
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
    assert.match(calm, /\.train,\n  \.train\.is-arriving,\n  \.train\.is-leaving \{ animation: train-fade-in 0\.3s ease-out; transform: translateX\(var\(--stop\)\); \}/);
    assert.match(calm, /\.train\.is-fading \{ opacity: 0; transition: opacity 0\.3s ease-in; \}/);
    assert.match(trainCss, /@keyframes train-fade-in \{\n  from \{ opacity: 0; \}\n  to \{ opacity: 1; \}\n\}/, "only a fade, no movement");
    assert.match(calm, /\.train \.car-bob,/);
    assert.match(calm, /\.train-btn\.is-up \.train-puff i \{ animation: none; \}/);
    const src = await read("js/home-train.mjs");
    assert.match(src, /matchMedia\("\(prefers-reduced-motion: reduce\)"\)/);
    assert.match(src, /if \(calm\.matches\) return stop\(\);/);
    assert.match(src, /train\.classList\.add\("is-fading"\);\n      return later\(away, CALM_FADE_MS\);/);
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
      { lang: "hi", text: "छुक छुक, रेलगाड़ी!" },
      { lang: "en", text: "Choo choo, train!" }
    ]);
    assert.deepEqual(engineLines("en"), [{ lang: "en", text: "Choo choo, train!" }]);
    assert.deepEqual(engineBoard("hi"), [{ lang: "hi", text: "रेलगाड़ी" }]);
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
    for (const notes of [engineNotes()]) {
      assert.ok(notes.length >= 2);
      for (const n of notes) {
        assert.ok(n.gain > 0 && n.gain <= MAX_GAIN, `gain ${n.gain}`);
        assert.ok(n.attack >= MIN_ATTACK);
        assert.ok(SOFT_WAVES.includes(n.wave));
        for (const f of [n.freq, n.to]) assert.ok(f >= MIN_FREQ && f <= MAX_FREQ, `pitch ${f}`);
      }
      assert.ok(notesLength(notes) < 1.5);
    }
    engineNotes()[0].gain = 1;
    assert.ok(engineNotes()[0].gain <= MAX_GAIN, "a copy each time");
  });

  it("never makes a sound on its own: only a tap on a car does", async () => {
    const src = await read("js/home-train.mjs");
    for (const fn of ["function arrive()", "function stop()", "function leave()", "function away()"]) {
      const body = src.slice(src.indexOf(fn), src.indexOf("\n  }\n", src.indexOf(fn)));
      assert.doesNotMatch(body, /playNotes|playCall|ensureAudio|say\(/, fn);
    }
  });

  it("holds still while a grown-up's keyboard or screen reader is on one of its cars, up to the longest wait", async () => {
    const src = await read("js/home-train.mjs");
    assert.match(src, /if \(keyboardOn\(\) && here < stoppedAt \+ TRAIN_MAX_STOP_MS\)/);
    assert.match(src, /CSS\?\.supports\?\.\("selector\(:focus-visible\)"\)/);
    assert.match(await read("index.html"), /aria-label="Dinosaur and train friends"/);
  });
});
