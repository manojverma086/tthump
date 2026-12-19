/*
 * Today's visitor (Dec 19, 2026): in the first real-phone playtest the
 * child lost interest after a few minutes, and testers said there was "too
 * little to come back to". Now a different friend visits Meadow Day each
 * time play starts, picked on the phone, and reacts to every tap.
 */
import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { ANIMALS } from "../meadow/js/data.mjs";
import {
  VISITORS,
  VISITOR_IDS,
  VISITOR_KEY,
  VISITOR_ARRIVE_MS,
  VISITOR_REST_MS,
  VISITOR_MIN_PX,
  VISITOR_TUCK_PX,
  nextVisitor,
  visitorSoundDue,
  visitorTurn,
  visitorPlace,
  parseVisitorState,
  visitorMove,
  visitorSpeech,
  visitorPrompt,
  visitorNotes,
  arriveNotes,
  visitorArt
} from "../meadow/js/visitors.mjs";
import { notesLength, MAX_GAIN, MIN_ATTACK, SOFT_WAVES, MIN_FREQ, MAX_FREQ } from "../meadow/js/sounds.mjs";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const read = (f) => readFile(path.join(root, f), "utf8");

function seeded(seed) {
  let x = seed >>> 0;
  return () => {
    x = (x * 1664525 + 1013904223) >>> 0;
    return x / 2 ** 32;
  };
}

/** Plays `visits` visits through localStorage-like JSON, as the page does. */
function visits(count, rng, start = null) {
  let saved = start;
  const seen = [];
  for (let i = 0; i < count; i++) {
    const { id, state } = nextVisitor(saved, rng);
    seen.push(id);
    saved = JSON.stringify(state);
  }
  return seen;
}

describe("who visits", () => {
  it("are friends who are not in the hiding game, each with Hindi and English", () => {
    assert.ok(VISITORS.length >= 5);
    const animals = new Set(ANIMALS.map((a) => a.id));
    for (const v of VISITORS) {
      assert.ok(!animals.has(v.id), `${v.id} is already a meadow animal`);
      assert.ok(v.hi && v.en && v.deva, v.id);
      assert.match(v.deva, /[\u0900-\u097F]/, `${v.id} Hindi speech in Devanagari`);
      assert.match(v.line.deva, /[\u0900-\u097F]/, `${v.id} line in Devanagari`);
      assert.match(v.came.deva, /[\u0900-\u097F]/, `${v.id} arrival in Devanagari`);
    }
    assert.equal(new Set(VISITOR_IDS).size, VISITOR_IDS.length);
  });

  it("someone always comes, even on the very first visit or with odd saved data", () => {
    for (const saved of [null, undefined, "", "not json", "{}", "[]", '{"bag":"x","last":5}', '{"bag":["lion","peacock","peacock"],"last":"lion"}', { bag: null }]) {
      const { id, state } = nextVisitor(saved, seeded(1));
      assert.ok(VISITOR_IDS.includes(id), `from ${JSON.stringify(saved)}`);
      assert.equal(state.last, id);
      assert.ok(state.bag.every((x) => VISITOR_IDS.includes(x)));
    }
  });

  it("is never the same friend two visits in a row", () => {
    for (let s = 1; s <= 30; s++) {
      const seen = visits(200, seeded(s));
      for (let i = 1; i < seen.length; i++) assert.notEqual(seen[i], seen[i - 1], `seed ${s}, visit ${i}`);
    }
  });

  it("brings every friend once before any comes again", () => {
    for (let s = 1; s <= 30; s++) {
      const seen = visits(VISITORS.length * 10, seeded(s));
      for (let i = 0; i < seen.length; i += VISITORS.length) {
        assert.deepEqual(new Set(seen.slice(i, i + VISITORS.length)).size, VISITORS.length, `seed ${s}, round ${i / VISITORS.length}`);
      }
    }
  });

  it("doesn't repeat the last friend when a new round starts, even with an unlucky dice", () => {
    // A dice that always puts the same order back.
    const same = () => 0.999;
    let saved = null;
    let prev = null;
    for (let i = 0; i < 40; i++) {
      const { id, state } = nextVisitor(saved, same);
      if (prev) assert.notEqual(id, prev);
      prev = id;
      saved = state;
    }
  });

  it("keeps only friend names in the saved state (nothing about the child)", () => {
    const { state } = nextVisitor(null, seeded(4));
    assert.deepEqual(Object.keys(state).sort(), ["bag", "last"]);
    assert.ok(JSON.stringify(state).length < 200);
    assert.equal(parseVisitorState(JSON.stringify(state)).last, state.last);
  });
});

describe("what a tap does", () => {
  it("alternates the friend's own move with a happy bounce", () => {
    for (const v of VISITORS) {
      assert.equal(visitorMove(v.id, 1), v.move);
      assert.equal(visitorMove(v.id, 2), "bounce");
      assert.equal(visitorMove(v.id, 3), v.move);
    }
    assert.equal(visitorMove("lion", 1), null);
  });

  it("names the friend, then says its line, in the moment's language", () => {
    const v = VISITORS[0];
    assert.deepEqual(visitorSpeech(v.id, 1, ["hi"]), [{ text: `${v.deva}!`, lang: "hi" }]);
    assert.deepEqual(visitorSpeech(v.id, 1, ["en"]), [{ text: `${v.en}!`, lang: "en" }]);
    assert.deepEqual(visitorSpeech(v.id, 2, ["hi", "en"]), [{ text: v.line.deva, lang: "hi" }, { text: v.line.en, lang: "en" }]);
    assert.deepEqual(visitorSpeech("lion", 1, ["en"]), []);
  });

  it("gives the grown-up a line to say together, Hindi first in both", () => {
    for (const v of VISITORS) {
      assert.deepEqual(visitorPrompt(v.id, "hi").map((l) => l.lang), ["hi"]);
      assert.deepEqual(visitorPrompt(v.id, "en").map((l) => l.lang), ["en"]);
      const both = visitorPrompt(v.id, "both");
      assert.deepEqual(both.map((l) => l.lang), ["hi", "en"]);
      assert.ok(both[0].deva && both[0].text);
      for (const l of both) assert.ok(l.text.length < 50, l.text);
    }
    assert.deepEqual(visitorPrompt("lion", "both"), []);
  });
});

describe("fast taps and languages", () => {
  it("a tap soon after the last sound moves but makes no new sound", () => {
    assert.equal(visitorSoundDue(0, 1000), true);
    assert.equal(visitorSoundDue(1000, 1000 + VISITOR_REST_MS - 1), false);
    assert.equal(visitorSoundDue(1000, 1000 + VISITOR_REST_MS), true);
    assert.equal(visitorSoundDue(NaN, 5000), true);
    assert.equal(visitorSoundDue(1000, NaN), false);
    // A toddler mashing it 10 times a second for 3 seconds hears at most 6 sounds.
    let last = 0;
    let sounds = 0;
    for (let t = 1; t <= 3000; t += 100) if (visitorSoundDue(last, t)) { last = t; sounds++; }
    assert.ok(sounds <= Math.ceil(3000 / VISITOR_REST_MS), `${sounds} sounds`);
  });

  it("a name and its line share one language", () => {
    assert.equal(visitorTurn(1), visitorTurn(2));
    assert.equal(visitorTurn(3), visitorTurn(4));
    assert.notEqual(visitorTurn(2), visitorTurn(3));
    assert.equal(visitorTurn(0), 0);
  });

  it("the grown-up's Hindi line says namaste", () => {
    assert.match(visitorPrompt("peacock", "hi")[0].deva, /नमस्ते/);
  });
});

describe("where the visitor stands", () => {
  // Rough page numbers for real phones: the top of the hiding places, the
  // bottom of the sun and of the grown-up buttons.
  const phones = [
    { name: "320x568", viewWidth: 320, viewHeight: 568, groundTop: 138, rightCeiling: 119, leftCeiling: 58 },
    { name: "360x640", viewWidth: 360, viewHeight: 640, groundTop: 286, rightCeiling: 125, leftCeiling: 58 },
    { name: "360x740", viewWidth: 360, viewHeight: 740, groundTop: 386, rightCeiling: 133, leftCeiling: 58 },
    { name: "412x915", viewWidth: 412, viewHeight: 915, groundTop: 540, rightCeiling: 147, leftCeiling: 58 },
    { name: "640x360 sideways", viewWidth: 640, viewHeight: 360, groundTop: 246, rightCeiling: 103, leftCeiling: 58, landscape: true },
    { name: "740x360 sideways", viewWidth: 740, viewHeight: 360, groundTop: 240, rightCeiling: 103, leftCeiling: 58, landscape: true }
  ];
  for (const p of phones) {
    it(`on ${p.name}: on the screen, big enough, never over a hiding place`, () => {
      const at = visitorPlace(p);
      assert.ok(at, "placed");
      assert.ok(at.size >= VISITOR_MIN_PX, `size ${at.size}`);
      assert.ok(at.left >= 0 && at.left + at.size <= p.viewWidth, `x ${at.left}`);
      assert.ok(at.top >= 0, `top ${at.top}`);
      // Its feet at most tuck onto the top edge of the hiding places.
      assert.ok(at.top + at.size <= p.groundTop + VISITOR_TUCK_PX, `bottom ${at.top + at.size}`);
      if (at.side === "right") assert.ok(at.top >= p.rightCeiling, "under the sun");
      if (at.side === "left") assert.ok(at.top >= p.leftCeiling, "under the grown-up buttons");
    });
  }

  it("stands on the right in portrait, and on the left sideways (the game buttons are on the right)", () => {
    assert.equal(visitorPlace(phones[1]).side, "right");
    const side = visitorPlace(phones[4]);
    assert.equal(side.side, "left");
    // Clear of the kite (left ~7% to ~15%) and of the hungry friend in the middle.
    assert.ok(side.left >= 0.16 * 640 && side.left + side.size <= 0.33 * 640, `x ${side.left} to ${side.left + side.size}`);
  });

  it("moves to the left when the sun leaves no room on the right", () => {
    assert.equal(visitorPlace(phones[0]).side, "left");
  });

  it("in Feed, never covers the hungry friend or its wish bubble", () => {
    // Rough boxes from meadow.css on real phones, with the grass top as the ground.
    const feeds = [
      { name: "360x640", viewWidth: 360, viewHeight: 640, groundTop: 352, rightCeiling: 125, leftCeiling: 58,
        diner: { left: 100, top: 208, right: 260, bottom: 368 }, wish: { left: 264, top: 178, right: 334, bottom: 254 } },
      { name: "412x915", viewWidth: 412, viewHeight: 915, groundTop: 503, rightCeiling: 147, leftCeiling: 58,
        diner: { left: 123, top: 485, right: 288, bottom: 650 }, wish: { left: 290, top: 455, right: 364, bottom: 535 } },
      { name: "640x360 sideways", viewWidth: 640, viewHeight: 360, groundTop: 180, rightCeiling: 103, leftCeiling: 58, landscape: true,
        diner: { left: 259, top: 60, right: 381, bottom: 182 }, wish: { left: 360, top: 14, right: 430, bottom: 90 } }
    ];
    for (const f of feeds) {
      const at = visitorPlace({ ...f, avoid: [f.diner, f.wish] });
      const me = { left: at.left, top: at.top, right: at.left + at.size, bottom: at.top + at.size };
      for (const r of [f.diner, f.wish]) {
        const hit = me.left < r.right && r.left < me.right && me.top < r.bottom && r.top < me.bottom;
        assert.ok(!hit, `${f.name}: visitor ${JSON.stringify(me)} covers ${JSON.stringify(r)}`);
      }
      assert.ok(at.size >= VISITOR_MIN_PX && at.top >= 0 && me.right <= f.viewWidth, f.name);
    }
  });

  it("gives up cleanly with missing numbers", () => {
    assert.equal(visitorPlace({ groundTop: NaN, viewWidth: 360, viewHeight: 640 }), null);
    assert.equal(visitorPlace({ groundTop: 300, viewWidth: 0, viewHeight: 640 }), null);
  });
});

describe("visitor sounds stay soft", () => {
  const all = [...VISITORS.map((v) => [v.id, visitorNotes(v.id)]), ["arrive", arriveNotes()]];
  for (const [name, notes] of all) {
    it(name, () => {
      assert.ok(notes.length > 0);
      assert.ok(notesLength(notes) <= 1.2, "short");
      for (const n of notes) {
        assert.ok(SOFT_WAVES.includes(n.wave), "soft wave");
        assert.ok(n.gain > 0 && n.gain <= MAX_GAIN * 0.7, "quiet");
        assert.ok(n.attack >= MIN_ATTACK, "fades in");
        for (const f of [n.freq, n.to]) assert.ok(f >= MIN_FREQ && f <= MAX_FREQ, `pitch ${f}`);
      }
    });
  }
});

describe("visitor drawings", () => {
  it("are original SVG with no files, in the meadow's ink outline", () => {
    for (const v of VISITORS) {
      const svg = visitorArt(v.id);
      assert.match(svg, /^<svg class="visitor-art visitor-[a-z]+" viewBox="0 0 200 200"/);
      assert.match(svg, /#3d2e5c/);
      assert.doesNotMatch(svg, /<image|href=|url\(|<script/);
    }
    assert.equal(visitorArt("lion"), "");
  });

  it("has a CSS move for each friend, and the bounce", async () => {
    const css = await read("meadow/meadow.css");
    for (const move of [...new Set(VISITORS.map((v) => v.move)), "bounce", "arriving"]) {
      assert.match(css, new RegExp(`\\.visitor\\.is-${move}\\s*\\{`), move);
    }
    // Sideways phones move it clear of the game buttons on the right.
    const land = css.slice(css.lastIndexOf("@media (orientation: landscape) and (max-height: 620px)"));
    assert.match(land, /\.visitor\s*\{[^}]*left:/);
  });
});

describe("the visitor in the page", () => {
  it("comes on every start of play and answers every tap at once", async () => {
    const [app, html] = await Promise.all([read("meadow/js/app.mjs"), read("meadow/index.html")]);
    assert.match(html, /<button id="visitor" class="visitor" type="button"[^>]*hidden><\/button>/);
    const start = app.slice(app.indexOf("function startPlay("), app.indexOf("function tick("));
    assert.match(start, /welcomeVisitor\(\)/);
    const section = app.slice(app.indexOf("/* ---------------- today's visitor"), app.indexOf("/* ---------------- start ----------------"));
    assert.match(section, /nextVisitor\(saved\)/);
    assert.match(section, /localStorage\.setItem\(VISITOR_KEY/);
    // Private mode: the bag is also kept in memory, so no friend comes twice in a row.
    assert.match(section, /visitorMemory = state/);
    assert.match(section, /visitorEl\.addEventListener\("pointerdown"/);
    assert.match(section, /visitorEl\.addEventListener\("keydown"/);
    // Move and sparkle come straight from the tap, before anything that can wait.
    const tap = section.slice(section.indexOf("function tapVisitor("), section.indexOf('visitorEl.addEventListener("pointerdown"'));
    assert.ok(tap.indexOf("replay(visitorEl") < tap.indexOf("visitorSoundDue("));
    assert.ok(tap.indexOf("sparkle(") < tap.indexOf("visitorSoundDue("));
    assert.ok(tap.indexOf("playNotes(notes)") < tap.indexOf("narratorQuiet()"));
    // Speech only when the game is quiet, after the friend's own sound.
    assert.match(tap, /if \(narratorQuiet\(\)\)/);
    assert.match(tap, /\{ pause: Math\.round\(notesLength\(notes\) \* 1000\) \}/);
    assert.match(tap, /visitorTurn\(visitor\.taps\)/);
    assert.ok(VISITOR_ARRIVE_MS > 0 && VISITOR_ARRIVE_MS <= 3000);
  });

  it("never talks over the game, even while a line is still loading", async () => {
    const app = await read("meadow/js/app.mjs");
    const sayFn = app.slice(app.indexOf("async function say("), app.indexOf("// One moment of play"));
    assert.match(sayFn, /sayingToken = token/);
    assert.match(sayFn, /if \(sayingToken === token\) sayingToken = -1/);
    const section = app.slice(app.indexOf("/* ---------------- today's visitor"), app.indexOf("/* ---------------- start ----------------"));
    const quiet = section.slice(section.indexOf("function nothingTalking("), section.indexOf("function visitorArrives("));
    assert.match(quiet, /sayInFlight\(\)/);
    assert.match(quiet, /isBusy\(peek\)/);
    assert.match(quiet, /isBusy\(feed\)/);
    assert.match(quiet, /peek\.talking/);
    assert.match(quiet, /!muted/);
  });

  it("arrives after the opening line, never behind the grown-ups panel, and stands clear of the spots", async () => {
    const app = await read("meadow/js/app.mjs");
    const section = app.slice(app.indexOf("/* ---------------- today's visitor"), app.indexOf("/* ---------------- start ----------------"));
    const arrive = section.slice(section.indexOf("function visitorArrives("), section.indexOf("// After walking in"));
    assert.match(arrive, /!parentEl\.hidden/);
    assert.match(arrive, /!guidedEl\.hidden/);
    assert.match(arrive, /document\.hidden/);
    assert.match(arrive, /nothingTalking\(\)/);
    assert.match(arrive, /placeVisitor\(\)/);
    assert.match(section, /window\.addEventListener\("resize", placeVisitor\)/);
    const scene = app.slice(app.indexOf("function setScene("), app.indexOf("/* ---------------- session + sunset"));
    assert.match(scene, /placeVisitor\(\)/);
    const place = section.slice(section.indexOf("function placeVisitor("), section.indexOf('window.addEventListener("resize", placeVisitor)'));
    assert.match(place, /avoid: feeding \? \[box\(dinerEl\), box\(wishEl\)\]/);
  });

  it("sends nothing off the phone and plays no files", async () => {
    const [mod, app] = await Promise.all([read("meadow/js/visitors.mjs"), read("meadow/js/app.mjs")]);
    const section = app.slice(app.indexOf("/* ---------------- today's visitor"), app.indexOf("/* ---------------- start ----------------"));
    for (const src of [mod, section]) {
      assert.doesNotMatch(src, /fetch\(|XMLHttpRequest|sendBeacon|WebSocket|https?:\/\//);
      assert.doesNotMatch(src, /\.(mp3|wav|ogg|png|jpg|webp)["']/);
      assert.doesNotMatch(src, /childName|settings\.name/);
    }
    assert.doesNotMatch(mod, /^import /m);
    assert.equal(VISITOR_KEY, "meadowDay.visitor");
  });

  it("reaches phones and works offline", async () => {
    const [sw, app] = await Promise.all([read("meadow/sw.js"), read("meadow/js/app.mjs")]);
    const v = app.match(/from "\.\/visitors\.mjs\?v=(\d+)"/)[1];
    assert.ok(sw.includes(`"./js/visitors.mjs?v=${v}"`));
    assert.ok(+sw.match(/meadow-day-v(\d+)/)[1] >= 26);
  });
});
