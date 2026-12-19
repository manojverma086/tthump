/*
 * A new happening about once a minute (Dec 19, 2026): in the first
 * real-phone playtest the child asked for other apps after a few minutes.
 * Now something small and new (a balloon, butterflies, a ball, a bird, a
 * toy plane) comes into Meadow Day on its own about once a minute, reacts
 * to every tap, and drifts away gently if left alone. These tests cover the
 * picking, the timing and the overlap rules.
 */
import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { ANIMALS } from "../meadow/js/data.mjs";
import { VISITOR_IDS } from "../meadow/js/visitors.mjs";
import {
  happeningById,
  HAPPENINGS,
  HAPPENING_IDS,
  HAPPENING_KEY,
  HAPPENING_FIRST_MS,
  HAPPENING_GAP_MIN_MS,
  HAPPENING_GAP_MAX_MS,
  HAPPENING_STAY_MS,
  HAPPENING_LINGER_MS,
  HAPPENING_REST_MS,
  HAPPENING_RETRY_MS,
  HAPPENING_MIN_PX,
  HAPPENING_MAX_PX,
  HAPPENING_GAP_PX,
  HAPPENING_EDGE_PX,
  happeningGap,
  happeningDue,
  happeningLeavesAt,
  nextHappeningAt,
  HAPPENING_QUIET_MS,
  HAPPENING_DROP,
  HAPPENING_SIDE,
  happeningReachBox,
  happeningSoundDue,
  parseHappeningState,
  happeningOrder,
  afterHappening,
  chooseHappening,
  happeningPlace,
  happeningSweep,
  happeningStillClear,
  boxesOverlap,
  happeningSpeech,
  happeningTurn,
  happeningPrompt,
  happeningNotes,
  happeningArriveNotes,
  happeningArt,
  arriveFrames,
  leaveFrames,
  idleFrames,
  tapFrames
} from "../meadow/js/happenings.mjs";
import { MAX_GAIN, MIN_ATTACK, SOFT_WAVES, MIN_FREQ, MAX_FREQ, notesLength } from "../meadow/js/sounds.mjs";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const read = (f) => readFile(path.join(root, f), "utf8");

function seeded(seed) {
  let x = seed >>> 0;
  return () => {
    x = (x * 1664525 + 1013904223) >>> 0;
    return x / 2 ** 32;
  };
}

/** An open portrait phone: sky from under the grown-up buttons to the grass, nothing in the way. */
const OPEN = { viewWidth: 390, viewHeight: 800, top: 70, skyBottom: 420, bottom: 796, avoid: [], prefer: [] };

/** Plays `count` happenings through localStorage-like JSON, as the page does. */
function run(count, rng, layout = OPEN, start = null) {
  let saved = start;
  const seen = [];
  for (let i = 0; i < count; i++) {
    const pick = chooseHappening(saved, layout, rng);
    assert.ok(pick, `happening ${i} found a place`);
    seen.push(pick.id);
    saved = JSON.stringify(pick.state);
  }
  return seen;
}

describe("what can happen", () => {
  it("is a small set of new things, none of them a meadow animal or a visitor, each in Hindi and English", () => {
    assert.ok(HAPPENINGS.length >= 4);
    assert.equal(new Set(HAPPENING_IDS).size, HAPPENING_IDS.length);
    const taken = new Set([...ANIMALS.map((a) => a.id), ...VISITOR_IDS]);
    for (const h of HAPPENINGS) {
      assert.ok(!taken.has(h.id), h.id);
      assert.ok(h.hi && h.en, h.id);
      for (const t of [h.deva, h.line.deva, h.prompt.deva]) assert.match(t, /[\u0900-\u097F]/, `${h.id} Devanagari`);
      assert.ok(h.line.en && h.prompt.en && h.line.hi && h.prompt.hi, h.id);
      assert.ok(Array.isArray(h.where) && h.where.length && h.where.every((w) => w === "sky" || w === "ground"), h.id);
    }
  });

  it("has no words about winning, losing, hurrying or time running out", () => {
    const all = JSON.stringify(HAPPENINGS).toLowerCase();
    assert.doesNotMatch(all, /\b(hurry|quick|fast|lose|lost|win|score|points|time'?s up|gone|missed|jaldi)\b/);
  });
});

describe("which one comes (picking)", () => {
  it("every one comes round before any comes again, and never the same twice in a row", () => {
    for (const seed of [1, 2, 3, 7, 42, 99]) {
      const seen = run(HAPPENING_IDS.length * 6, seeded(seed));
      for (let i = 1; i < seen.length; i++) assert.notEqual(seen[i], seen[i - 1], `seed ${seed} at ${i}`);
      // The first bag, and every full bag after it, holds each one once.
      for (let b = 0; b < 6; b++) {
        const bag = seen.slice(b * HAPPENING_IDS.length, (b + 1) * HAPPENING_IDS.length);
        assert.deepEqual([...bag].sort(), [...HAPPENING_IDS].sort(), `seed ${seed} bag ${b}`);
      }
    }
  });

  it("is random on the phone: different seeds give different orders", () => {
    const orders = new Set([1, 2, 3, 4, 5, 6, 7, 8].map((s) => run(HAPPENING_IDS.length, seeded(s)).join(",")));
    assert.ok(orders.size >= 3);
  });

  it("starts fresh from odd or missing saved data", () => {
    for (const saved of [null, undefined, "", "not json", "{}", "[]", '{"bag":"x","last":5}', '{"bag":["ufo","ball","ball"],"last":"ufo"}', { bag: null }]) {
      const pick = chooseHappening(saved, OPEN, seeded(3));
      assert.ok(pick && HAPPENING_IDS.includes(pick.id), JSON.stringify(saved));
      assert.equal(pick.state.last, pick.id);
      assert.ok(pick.state.bag.every((x) => HAPPENING_IDS.includes(x)));
      assert.ok(!pick.state.bag.includes(pick.id));
    }
    assert.deepEqual(parseHappeningState('{"bag":["ball","ball","ufo","plane"],"last":"ufo"}'), { bag: ["ball", "plane"], last: null });
  });

  it("a new bag never starts with the one that just came", () => {
    for (const last of HAPPENING_IDS) {
      for (let s = 1; s < 30; s++) {
        const { order } = happeningOrder({ bag: [], last }, seeded(s));
        assert.notEqual(order[0], last);
        assert.equal(order.at(-1), last, "only tried again if nothing else fits");
        assert.deepEqual([...order].sort(), [...HAPPENING_IDS].sort());
      }
    }
  });

  it("when the next one has no room, another that fits comes instead, and the bag keeps the one skipped", () => {
    // Only sky: the ball (ground only) can't come.
    const skyOnly = { ...OPEN, skyBottom: 796, bottom: 796 };
    const saved = { bag: ["ball", "plane"], last: "bird" };
    const pick = chooseHappening(saved, skyOnly, seeded(1));
    assert.equal(pick.id, "plane");
    assert.deepEqual(pick.state, { bag: ["ball"], last: "plane" });
    assert.deepEqual(afterHappening(["ball", "plane"], "ufo"), { bag: ["ball", "plane"], last: null });
  });

  it("is kept under its own key on the phone", () => {
    assert.equal(HAPPENING_KEY, "meadowDay.happening");
  });
});

describe("when it comes and goes (timing)", () => {
  it("the first comes after about a minute of play, then about once a minute", () => {
    assert.ok(HAPPENING_FIRST_MS >= 45000 && HAPPENING_FIRST_MS <= 75000);
    assert.ok(HAPPENING_GAP_MIN_MS >= 45000 && HAPPENING_GAP_MAX_MS <= 75000 && HAPPENING_GAP_MIN_MS < HAPPENING_GAP_MAX_MS);
    for (const r of [0, 0.25, 0.5, 0.999, 1, -3, 7, NaN]) {
      const g = happeningGap(() => r);
      assert.ok(Number.isInteger(g) && g >= HAPPENING_GAP_MIN_MS && g <= HAPPENING_GAP_MAX_MS, `${r} gave ${g}`);
    }
    const gaps = new Set(Array.from({ length: 20 }, (_, i) => happeningGap(seeded(i + 1))));
    assert.ok(gaps.size > 5, "the gap varies, so it never feels like a clock");
  });

  it("comes only when it's due, nothing else is here, and no moment is going on", () => {
    const at = { playedMs: 60000, dueAt: 55000 };
    assert.equal(happeningDue(at), true);
    assert.equal(happeningDue({ ...at, playedMs: 54000 }), false);
    assert.equal(happeningDue({ ...at, onScreen: true }), false, "one at a time");
    assert.equal(happeningDue({ ...at, busy: true }), false, "waits for a friend's moment or the rain");
    assert.equal(happeningDue({ ...at, away: true }), false, "not behind the grown-ups panel or with the phone away");
    assert.equal(happeningDue({ playedMs: NaN, dueAt: 0 }), false);
    assert.equal(happeningDue(), false);
  });

  it("left alone it stays a while, and after a tap it never leaves in the middle of play", () => {
    assert.ok(HAPPENING_STAY_MS >= 10000, "long enough to find it");
    assert.equal(happeningLeavesAt(60000), 60000 + HAPPENING_STAY_MS);
    assert.equal(happeningLeavesAt(60000, null), 60000 + HAPPENING_STAY_MS);
    assert.equal(happeningLeavesAt(60000, 62000), 60000 + HAPPENING_STAY_MS, "an early tap changes nothing");
    const late = 60000 + HAPPENING_STAY_MS - 1000;
    assert.equal(happeningLeavesAt(60000, late), late + HAPPENING_LINGER_MS, "a late tap keeps it a while longer");
    assert.ok(Number.isNaN(happeningLeavesAt(undefined)));
  });

  it("the next comes about a minute after the last one came, with a quiet spell after one leaves", () => {
    for (let s = 1; s < 20; s++) {
      const at = nextHappeningAt(60000, 80000, seeded(s));
      assert.ok(at >= 60000 + HAPPENING_GAP_MIN_MS && at <= 60000 + HAPPENING_GAP_MAX_MS, `${at}`);
    }
    // One that stayed a long time (tapped a lot): the next still waits a quiet spell after it leaves.
    assert.equal(nextHappeningAt(60000, 140000, seeded(1)), 140000 + HAPPENING_QUIET_MS);
    assert.equal(nextHappeningAt(NaN, 30000), 30000 + HAPPENING_QUIET_MS);
  });

  it("fast taps never pile up sounds", () => {
    assert.ok(HAPPENING_REST_MS >= 300 && HAPPENING_REST_MS <= 800);
    assert.equal(happeningSoundDue(0, 1000), true);
    assert.equal(happeningSoundDue(1000, 1000 + HAPPENING_REST_MS - 1), false);
    assert.equal(happeningSoundDue(1000, 1000 + HAPPENING_REST_MS), true);
    assert.equal(happeningSoundDue(1000, NaN), false);
  });

  it("with no room, it looks again a little later rather than waiting a whole minute", () => {
    assert.ok(HAPPENING_RETRY_MS >= 3000 && HAPPENING_RETRY_MS <= 20000);
  });
});

describe("where it goes (overlap rules)", () => {
  const box = (left, top, w, h) => ({ left, top, right: left + w, bottom: top + h });
  const padded = (r) => ({ left: r.left - HAPPENING_GAP_PX, top: r.top - HAPPENING_GAP_PX, right: r.right + HAPPENING_GAP_PX, bottom: r.bottom + HAPPENING_GAP_PX });

  /** A random portrait or sideways phone with random things on it. */
  function randomScene(rng) {
    const landscape = rng() < 0.4;
    const viewWidth = landscape ? 640 + Math.round(rng() * 300) : 320 + Math.round(rng() * 120);
    const viewHeight = landscape ? 320 + Math.round(rng() * 120) : 600 + Math.round(rng() * 300);
    const top = 56 + Math.round(rng() * 20);
    const skyBottom = Math.round(viewHeight * (0.45 + rng() * 0.2));
    const things = () =>
      Array.from({ length: 2 + Math.floor(rng() * 6) }, () => {
        const w = 40 + rng() * 160;
        const h = 40 + rng() * 160;
        return box(rng() * (viewWidth - w), rng() * (viewHeight - h), w, h);
      });
    return { viewWidth, viewHeight, top, skyBottom, bottom: viewHeight - 4, avoid: things(), prefer: things() };
  }

  it("its whole path, from the screen's edge to where it rests, never covers anything it must avoid", () => {
    let placed = 0;
    for (let s = 1; s <= 400; s++) {
      const rng = seeded(s);
      const layout = randomScene(rng);
      for (const id of HAPPENING_IDS) {
        const plan = happeningPlace(id, layout, rng);
        if (!plan) continue;
        placed++;
        const sweep = happeningSweep(plan, layout.viewWidth);
        for (const r of layout.avoid) assert.ok(!boxesOverlap(sweep, padded(r)), `seed ${s} ${id}`);
      }
    }
    assert.ok(placed > 400, `placed ${placed}`);
  });

  it("stays on screen, under the grown-up buttons, big enough for a small finger", () => {
    for (let s = 1; s <= 200; s++) {
      const rng = seeded(s);
      const layout = randomScene(rng);
      for (const id of HAPPENING_IDS) {
        const p = happeningPlace(id, layout, rng);
        if (!p) continue;
        assert.ok(p.size >= HAPPENING_MIN_PX && p.size <= HAPPENING_MAX_PX);
        assert.ok(p.left >= HAPPENING_EDGE_PX && p.left + p.size <= layout.viewWidth - HAPPENING_EDGE_PX, `seed ${s} ${id} x`);
        assert.ok(p.top >= layout.top && p.top + p.size <= layout.bottom, `seed ${s} ${id} y`);
        assert.ok(p.from === "left" || p.from === "right");
      }
    }
  });

  it("goes where it belongs: the ball on the grass, the balloon and the plane in the sky", () => {
    for (let s = 1; s <= 50; s++) {
      const ball = happeningPlace("ball", OPEN, seeded(s));
      assert.equal(ball.where, "ground");
      assert.ok(ball.top >= OPEN.skyBottom);
      for (const id of ["balloon", "plane"]) {
        const p = happeningPlace(id, OPEN, seeded(s));
        assert.equal(p.where, "sky");
        assert.ok(p.top + p.size <= OPEN.skyBottom);
      }
    }
  });

  it("keeps clear of the sun, kite and clouds when it can, and only gives that up when nothing else fits", () => {
    // The sky is half taken by the sun; the other half is free.
    const sun = box(195, 70, 195, 350);
    for (let s = 1; s <= 50; s++) {
      const p = happeningPlace("balloon", { ...OPEN, prefer: [sun] }, seeded(s));
      assert.ok(!boxesOverlap(happeningSweep(p, OPEN.viewWidth), padded(sun)), `seed ${s}`);
    }
    // The whole sky is "preferred clear": it still comes, as nothing it must avoid is there.
    const wholeSky = box(0, 0, 390, 420);
    assert.ok(happeningPlace("plane", { ...OPEN, prefer: [wholeSky] }, seeded(1)));
  });

  it("the grown-up buttons, a friend, the wish bubble and the visitor in the usual places never get covered", () => {
    // Feed the friends on a 390 x 800 phone, as the page measures it.
    const buttons = box(10, 10, 160, 44);
    const coplay = box(25, 64, 340, 64);
    const diner = box(95, 380, 200, 200);
    const wish = box(270, 350, 90, 90);
    const visitor = box(290, 300, 82, 82);
    const tray = box(30, 600, 330, 90);
    const sceneSwitch = box(110, 710, 170, 76);
    const layout = { ...OPEN, top: 58, skyBottom: 430, avoid: [buttons, coplay, diner, wish, visitor, tray, sceneSwitch] };
    for (let s = 1; s <= 100; s++) {
      const pick = chooseHappening(null, layout, seeded(s));
      if (!pick) continue;
      const sweep = happeningSweep(pick.plan, layout.viewWidth);
      for (const r of layout.avoid) assert.ok(!boxesOverlap(sweep, padded(r)), `seed ${s} ${pick.id}`);
    }
  });

  it("gives up rather than cover something: no room means no happening this time", () => {
    const full = { ...OPEN, avoid: [box(0, 0, 390, 800)] };
    for (const id of HAPPENING_IDS) assert.equal(happeningPlace(id, full, seeded(1)), null);
    assert.equal(chooseHappening(null, full, seeded(1)), null);
    assert.equal(happeningPlace("ball", { ...OPEN, viewWidth: 40 }, seeded(1)), null);
    assert.equal(happeningPlace("ufo", OPEN, seeded(1)), null);
    assert.equal(happeningPlace("ball", { ...OPEN, top: NaN }, seeded(1)), null);
  });

  it("says when something has come where it rests, so it can fade away instead of covering it", () => {
    const rest = box(100, 100, 80, 80);
    assert.equal(happeningStillClear(rest, []), true);
    assert.equal(happeningStillClear(rest, [box(300, 300, 50, 50)]), true);
    assert.equal(happeningStillClear(rest, [box(150, 150, 50, 50)]), false);
    assert.equal(happeningStillClear(null, []), false);
  });

  it("its path starts just off its own side of the screen, and is as tall as its highest hop", () => {
    const reach = happeningById.ball.reach;
    const l = happeningSweep({ id: "ball", left: 50, top: 100, size: 100, from: "left" }, 390);
    assert.deepEqual(l, { left: -100, top: 100 - 100 * reach, right: 150 + 100 * HAPPENING_SIDE, bottom: 200 + 100 * HAPPENING_DROP });
    const r = happeningSweep({ id: "ball", left: 200, top: 100, size: 100, from: "right" }, 390);
    assert.equal(r.left, 200 - 100 * HAPPENING_SIDE);
    assert.equal(r.right, 490);
    assert.equal(happeningSweep(null, 390), null);
  });

  it("no move, on the way in, at rest or on a tap, carries the drawing past the room its path keeps", () => {
    // Every translate in every keyframe, as a share of its size: up to `reach` above, a little below and to the sides.
    const pct = (t, axis) => {
      const out = [];
      for (const m of t.matchAll(/translate(Y|X)?\(([^)]*)\)/g)) {
        const parts = m[2].split(",").map((x) => x.trim());
        const xy = m[1] === "Y" ? [null, parts[0]] : m[1] === "X" ? [parts[0], null] : [parts[0], parts[1] ?? "0"];
        const v = xy[axis === "x" ? 0 : 1];
        if (v && v.endsWith("%")) out.push(parseFloat(v) / 100);
      }
      return out;
    };
    for (const h of HAPPENINGS) {
      assert.ok(h.reach > 0 && h.reach < 0.5, h.id);
      const frames = [...arriveFrames(h.id, -300), ...idleFrames(h.id), ...tapFrames(h.id), ...leaveFrames(h.id, 300)];
      for (const f of frames) {
        for (const y of pct(f.transform, "y")) {
          assert.ok(y >= -h.reach, `${h.id} rises ${y} past its reach ${h.reach}`);
          assert.ok(y <= HAPPENING_DROP, `${h.id} drops ${y}`);
        }
        for (const x of pct(f.transform, "x")) assert.ok(Math.abs(x) <= HAPPENING_SIDE, `${h.id} sways ${x}`);
      }
    }
  });

  it("its whole reach, hops included, stays under the grown-up buttons", () => {
    for (let s = 1; s <= 100; s++) {
      for (const id of HAPPENING_IDS) {
        const p = happeningPlace(id, OPEN, seeded(s));
        if (p) assert.ok(happeningReachBox(p).top >= OPEN.top - 0.5, `${id} seed ${s}`);
      }
    }
  });
});

describe("what a tap does", () => {
  it("says its name, then its line, a name and its line in one language", () => {
    assert.deepEqual(happeningSpeech("balloon", 1, ["hi"]), [{ text: "गुब्बारा!", lang: "hi" }]);
    assert.deepEqual(happeningSpeech("balloon", 2, ["en"]), [{ text: "The red balloon floats up high!", lang: "en" }]);
    assert.deepEqual(happeningSpeech("ball", 1, ["hi", "en"]).map((l) => l.lang), ["hi", "en"]);
    assert.deepEqual(happeningSpeech("ufo", 1, ["en"]), []);
    assert.deepEqual(happeningSpeech("ball", 0, ["en"]), []);
    assert.deepEqual([1, 2, 3, 4, 5].map(happeningTurn), [0, 0, 1, 1, 2]);
  });

  it("the grown-up's line follows the language, Hindi first in Both", () => {
    assert.deepEqual(happeningPrompt("bird", "both").map((l) => l.lang), ["hi", "en"]);
    assert.equal(happeningPrompt("bird", "hi").length, 1);
    assert.match(happeningPrompt("bird", "hi")[0].deva, /[\u0900-\u097F]/);
    assert.equal(happeningPrompt("bird", "en")[0].lang, "en");
    assert.deepEqual(happeningPrompt("ufo", "en"), []);
  });

  it("every sound is soft, short and made in code", () => {
    for (const notes of [...HAPPENING_IDS.map(happeningNotes), happeningArriveNotes()]) {
      assert.ok(notes.length > 0);
      assert.ok(notesLength(notes) <= 1.2);
      for (const x of notes) {
        assert.ok(x.gain > 0 && x.gain <= MAX_GAIN);
        assert.ok(x.attack >= MIN_ATTACK);
        assert.ok(SOFT_WAVES.includes(x.wave));
        for (const f of [x.freq, x.to]) assert.ok(f >= MIN_FREQ && f <= MAX_FREQ, `${f} Hz`);
      }
    }
    // The arrival is quieter than any tap sound: a hello, not an alarm.
    const loudestTap = Math.min(...HAPPENING_IDS.map((id) => Math.max(...happeningNotes(id).map((x) => x.gain))));
    assert.ok(Math.max(...happeningArriveNotes().map((x) => x.gain)) < loudestTap);
    assert.deepEqual(happeningNotes("ufo"), []);
  });

  it("every one is drawn here, with nothing fetched", () => {
    for (const id of HAPPENING_IDS) {
      const svg = happeningArt(id);
      assert.match(svg, /^<svg class="happening-art happening-/);
      assert.doesNotMatch(svg, /href|url\(|<image|https?:/);
    }
    assert.equal(happeningArt("ufo"), "");
  });

  it("comes in from its side and drifts back the same way; moves and wiggles are gentle", () => {
    for (const id of HAPPENING_IDS) {
      const a = arriveFrames(id, -300);
      assert.match(a[0].transform, /translate\(-300px/);
      assert.equal(a[0].opacity, 0);
      assert.match(a.at(-1).transform, /translate\(0, 0\)/);
      const l = leaveFrames(id, 300);
      assert.match(l[0].transform, /translate\(0, 0\)/);
      assert.match(l.at(-1).transform, /translate\(300px/);
      assert.equal(l.at(-1).opacity, 0, "fades as it goes: no pop, no sound");
      assert.ok(idleFrames(id).length >= 3);
      assert.ok(tapFrames(id).length >= 3);
    }
  });
});

describe("in the page", () => {
  const sectionOf = (app) => app.slice(app.indexOf("/* ---------------- a new happening about once a minute"), app.indexOf("/* ---------------- start ----------------"));

  it("checks for a happening each second of play, so pauses don't count", async () => {
    const app = await read("meadow/js/app.mjs");
    const tick = app.slice(app.indexOf("function tick("), app.indexOf("/** Go to the sunset"));
    assert.match(tick, /playedMs \+= 1000;[\s\S]*maybeHappening\(\)/);
    const start = app.slice(app.indexOf("function startPlay("), app.indexOf("function tick("));
    assert.match(start, /resetHappenings\(\)/);
    const night = app.slice(app.indexOf("function goNight("), app.indexOf("function goNight(") + 300);
    assert.match(night, /clearHappening\(\)/);
  });

  it("waits for a friend's moment, the rain and the grown-ups panel, and one at a time", async () => {
    const section = sectionOf(await read("meadow/js/app.mjs"));
    const maybe = section.slice(section.indexOf("function maybeHappening("), section.indexOf("function happeningArrives("));
    for (const re of [/isBusy\(peek\)/, /isBusy\(feed\)/, /is-raining/, /!parentEl\.hidden/, /!guidedEl\.hidden/, /document\.hidden/, /if \(happening\.el\)/, /HAPPENING_RETRY_MS/]) assert.match(maybe, re);
    // Nothing new once the sunset is near, and one already here heads home; while it rests it keeps checking it covers nobody.
    assert.match(maybe, /sessionPhase\(session, Date\.now\(\)\) !== "day"/);
    assert.match(maybe, /evening \|\| playedMs >= happeningLeavesAt/);
    assert.match(maybe, /const away = evening/);
    assert.match(maybe, /happeningInTheWay\(\)/);
  });

  it("keeps clear of the animals, the wish bubble, the visitor and the grown-up buttons", async () => {
    const app = await read("meadow/js/app.mjs");
    const section = sectionOf(app);
    const layout = section.slice(section.indexOf("function happeningLayout("), section.indexOf("function maybeHappening("));
    for (const re of [/\.parent-bar/, /layoutBox\(visitorEl\)/, /dinerEl\.parentElement/, /layoutBox\(dinerEl\)/, /layoutBox\(wishEl\)/, /spotEls\(\)/, /liftPlanFor\(el, peeker\)\.box/, /peekCaption/, /feedCaption/, /screenBox\(trayEl\)/, /\.scene-switch/, /layoutBox\(wandEl\)/]) assert.match(layout, re);
    // The found friend's lift uses the same plan as the page uses to lift it.
    assert.match(app, /function liftFriend\(spotEl\) \{[\s\S]*?liftPlanFor\(spotEl, peeker\)/);
    // A fading one stops where it is, can't be tapped, and isn't faded twice.
    const fade = section.slice(section.indexOf("function happeningInTheWay("), section.indexOf('window.addEventListener("resize", happeningInTheWay)'));
    assert.match(fade, /if \(!el \|\| happening\.fading\) return;/);
    assert.match(fade, /pointerEvents = "none"/);
    assert.match(fade, /happening\.move\.pause\(\)/);
    const scene = app.slice(app.indexOf("function setScene("), app.indexOf("/* ---------------- session + sunset"));
    assert.match(scene, /placeVisitor\(\);\s*happeningInTheWay\(\)/);
    assert.match(section, /window\.addEventListener\("resize", happeningInTheWay\)/);
    assert.match(section, /zIndex: "2"/, "a found friend (z 3) always stays in front");
  });

  it("every tap answers at once, talks only when all is quiet, and a tap on the way out brings it back", async () => {
    const section = sectionOf(await read("meadow/js/app.mjs"));
    const tap = section.slice(section.indexOf("function tapHappening("), section.indexOf("function happeningLeaves("));
    const sound = tap.indexOf("happeningSoundDue(");
    assert.ok(tap.indexOf("tapFrames(") < sound && tap.indexOf("sparkle(") < sound, "the wiggle and sparkle come before any check");
    assert.match(tap, /narratorQuiet\(\)/);
    assert.match(tap, /happening\.leaving && !happening\.fading/);
    assert.match(tap, /\.reverse\(\)/);
    const arrive = section.slice(section.indexOf("function happeningArrives("), section.indexOf("function tapHappening("));
    assert.match(arrive, /addEventListener\("pointerdown"/);
    assert.match(arrive, /if \(nothingTalking\(\)\) playNotes\(happeningArriveNotes\(\)\)/);
  });

  it("sends nothing off the phone, plays no files and uses no child's name", async () => {
    const [mod, app] = await Promise.all([read("meadow/js/happenings.mjs"), read("meadow/js/app.mjs")]);
    for (const src of [mod, sectionOf(app)]) {
      assert.doesNotMatch(src, /fetch\(|XMLHttpRequest|sendBeacon|WebSocket|https?:\/\//);
      assert.doesNotMatch(src, /\.(mp3|wav|ogg|png|jpg|webp)["']/);
      assert.doesNotMatch(src, /childName|settings\.name/);
    }
    assert.doesNotMatch(mod, /^import /m);
  });

  it("reaches phones and works offline", async () => {
    const [sw, app, html] = await Promise.all([read("meadow/sw.js"), read("meadow/js/app.mjs"), read("meadow/index.html")]);
    const v = app.match(/from "\.\/happenings\.mjs\?v=(\d+)"/)[1];
    assert.ok(sw.includes(`"./js/happenings.mjs?v=${v}"`));
    const appV = html.match(/js\/app\.mjs\?v=(\d+)/)[1];
    assert.ok(+appV >= 26 && sw.includes(`"./js/app.mjs?v=${appV}"`));
    assert.ok(+sw.match(/meadow-day-v(\d+)/)[1] >= 27);
  });
});
