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
  nextVisitor,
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
    assert.match(section, /visitorEl\.addEventListener\("pointerdown"/);
    // Sound and move come straight from the tap; speech only when the game is quiet.
    const tap = section.slice(section.indexOf('visitorEl.addEventListener("pointerdown"'));
    assert.ok(tap.indexOf("playNotes(visitorNotes(") < tap.indexOf("narratorQuiet()"));
    assert.match(tap, /if \(narratorQuiet\(\)\) say\(visitorSpeech\(/);
    assert.ok(VISITOR_ARRIVE_MS > 0 && VISITOR_ARRIVE_MS <= 3000);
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
