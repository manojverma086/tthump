/*
 * Animation pass 2, part two (Dec 20, 2026): every Meadow animal does
 * something different on each tap, taking turns, so repeated taps keep
 * surprising a toddler. The first real-phone playtest (Dec 19) saw play
 * stop after a few minutes; more variety on repeat taps is the point.
 *
 * Each of the 8 animals has four tap moves (is-tap1 to is-tap4), with at
 * least three different kinds among them, each with a sound made in code.
 * These tests hold the order, the CSS for every move, the sounds' limits,
 * the reduced-motion rules and the tap speed in place.
 */
import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import {
  CHARACTER_IDS,
  TAP_MOVES,
  TAP_MOVE_MS,
  TAP_REACTIONS,
  tapMove,
  tapMoveFor,
  tapReaction,
  reactionSound
} from "../meadow/js/characters.mjs";
import {
  reactionNotes,
  tapNotes,
  giggleNotes,
  wheeNotes,
  trillNotes,
  yawnNotes,
  notesLength,
  MAX_GAIN,
  MIN_ATTACK,
  SOFT_WAVES,
  MIN_FREQ,
  MAX_FREQ
} from "../meadow/js/sounds.mjs";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const read = (f) => readFile(path.join(root, f), "utf8");

/** A stand-in for the element that holds an animal: classes and data, nothing drawn. */
function fakeHolder() {
  const classes = new Set();
  return {
    dataset: {},
    classList: {
      add: (c) => classes.add(c),
      remove: (...cs) => cs.forEach((c) => classes.delete(c)),
      contains: (c) => classes.has(c)
    },
    get offsetWidth() {
      return 1;
    },
    classes
  };
}

/** Every CSS rule for one animal's move, as { selector, body }. */
function moveRules(css, move, id) {
  const re = new RegExp(`\\.${move} \\.ch-${id} ([^{]+)\\{([^}]*)\\}`, "g");
  return [...css.matchAll(re)].map((m) => ({ selector: m[1].trim(), body: m[2].trim() }));
}

describe("tap reactions: the order", () => {
  it("has four moves that go round: 1, 2, 3, 4, then 1 again", () => {
    assert.deepEqual(TAP_MOVES, ["is-tap1", "is-tap2", "is-tap3", "is-tap4"]);
    const order = Array.from({ length: 9 }, (_, i) => tapMoveFor(i + 1));
    assert.deepEqual(order, ["is-tap1", "is-tap2", "is-tap3", "is-tap4", "is-tap1", "is-tap2", "is-tap3", "is-tap4", "is-tap1"]);
  });

  it("gives every animal its own reactions, in this order", () => {
    assert.deepEqual(TAP_REACTIONS, {
      cow: ["hop", "shimmy", "twirl", "yawn"],
      dog: ["hop", "double-hop", "twirl", "wiggle"],
      cat: ["stretch", "tilt", "yawn", "twirl"],
      crow: ["flap", "double-hop", "wiggle", "twirl"],
      parrot: ["sway", "double-hop", "twirl", "wiggle"],
      monkey: ["spring", "shimmy", "twirl", "wiggle"],
      elephant: ["trunk-up", "trunk-swing", "wiggle", "yawn"],
      hen: ["flap", "peck", "wiggle", "twirl"]
    });
    assert.deepEqual(Object.keys(TAP_REACTIONS).sort(), [...CHARACTER_IDS].sort());
  });

  it("has at least three different kinds of reaction for every animal, never the same twice in a row", () => {
    for (const id of CHARACTER_IDS) {
      const list = TAP_REACTIONS[id];
      assert.equal(list.length, TAP_MOVES.length, id);
      assert.ok(new Set(list).size >= 3, `${id} has ${new Set(list).size} kinds`);
      list.forEach((r, i) => assert.notEqual(r, list[(i + 1) % list.length], `${id} repeats ${r}`));
    }
  });

  it("plays each animal's reactions in turn as the taps come, round and round", () => {
    for (const id of CHARACTER_IDS) {
      const holder = fakeHolder();
      const seen = [];
      for (let i = 0; i < 8; i++) {
        const move = tapMove(holder);
        seen.push(tapReaction(id, move).name);
        // Only the move for this tap is on: the last one came off first.
        assert.deepEqual(TAP_MOVES.filter((m) => holder.classes.has(m)), [move], id);
      }
      assert.deepEqual(seen, [...TAP_REACTIONS[id], ...TAP_REACTIONS[id]], id);
    }
  });

  it("starts again from the first reaction for a newly found friend", () => {
    const holder = fakeHolder();
    tapMove(holder);
    tapMove(holder);
    tapMove(holder);
    assert.equal(tapMove(holder, { first: true }), "is-tap1");
    assert.equal(tapMove(holder), "is-tap2");
  });

  it("falls back gently for an unknown animal or move", () => {
    assert.deepEqual(tapReaction("zebra", "is-tap3"), tapReaction("cow", "is-tap3"));
    assert.equal(tapReaction("dog", "nonsense").name, "hop");
  });
});

describe("tap reactions: the moves in characters.css", () => {
  it("draws every move for every animal, each move different from the others", async () => {
    const css = await read("meadow/characters.css");
    for (const id of CHARACTER_IDS) {
      const looks = TAP_MOVES.map((move) => {
        const rules = moveRules(css, move, id);
        assert.ok(rules.length > 0, `${id} ${move} has no move`);
        return rules.map((r) => `${r.selector}{${r.body}}`).sort().join(" ");
      });
      assert.equal(new Set(looks).size, TAP_MOVES.length, `${id}: two moves look the same`);
    }
  });

  it("uses the right move for each kind: a twirl turns, a wiggle smiles, a yawn gets sleepy", async () => {
    const css = await read("meadow/characters.css");
    for (const id of CHARACTER_IDS) {
      TAP_MOVES.forEach((move, i) => {
        const kind = TAP_REACTIONS[id][i];
        const rules = moveRules(css, move, id);
        const on = (sel) => rules.find((r) => r.selector === sel)?.body || "";
        if (kind === "twirl") assert.match(on(".bob"), /tap-twirl/, `${id} ${move}`);
        if (kind === "wiggle") {
          assert.match(on(".bob"), /tap-wiggle/, `${id} ${move}`);
          assert.match(on(".eyes-happy"), /tap-face-on/, `${id} ${move} happy eyes`);
        }
        if (kind === "wiggle") assert.match(on(".eyes-sleep"), /tap-face-off/, `${id} ${move} hides sleepy eyes`);
        if (kind === "yawn") {
          // Only one pair of eyes at a time, even on a friend that is already happy or eating.
          assert.match(on(".eyes"), /tap-face-off/, `${id} ${move} hides its eyes`);
          assert.match(on(".eyes-happy"), /tap-face-off/, `${id} ${move} hides happy eyes`);
          assert.match(on(".eyes-sleep"), /tap-face-on/, `${id} ${move} sleepy eyes`);
          assert.match(on(".m-open"), /tap-yawn-open/, `${id} ${move} opens wide`);
        }
      });
    }
    for (const k of ["tap-twirl", "tap-wiggle", "tap-yawn-head", "tap-yawn-stretch", "tap-face-on", "tap-face-off", "tap-yawn-open", "tap-yawn-shut"]) {
      assert.match(css, new RegExp(`@keyframes ${k} \\{`), k);
    }
  });

  it("finishes every new move, delays included, before the move comes off", async () => {
    const css = await read("meadow/characters.css");
    const rules = css.match(/\.is-tap[34] [^{]*\{[^}]*\}/g) || [];
    assert.ok(rules.length >= CHARACTER_IDS.length * 2 * 3);
    for (const rule of rules) {
      const anim = rule.match(/animation:\s*([^;}]+)/);
      assert.ok(anim, rule);
      if (/^none\b/.test(anim[1].trim())) continue; // the reduced-motion block keeps a move still
      const words = anim[1].trim().split(/\s+/);
      const times = words.filter((w) => /^[\d.]+s$/.test(w)).map(parseFloat);
      const count = Number(words.find((w) => /^\d+$/.test(w)) || 1);
      const ms = (times[0] * count + (times[1] || 0)) * 1000;
      assert.ok(ms <= TAP_MOVE_MS, `${rule.split("{")[0].trim()} lasts ${ms} ms`);
      assert.doesNotMatch(anim[1], /infinite|forwards|both/, "a tap move never sticks");
    }
  });

  it("keeps still for children's phones set to less motion", async () => {
    const css = await read("meadow/characters.css");
    // The body parts were already still for every move; the new face swaps are too.
    assert.match(css, /@media \(prefers-reduced-motion: reduce\)\s*\{\s*\.ch \.bob, \.ch \.tail, \.ch \.head, \.ch \.trunk, \.ch \.wing,\s*\.ch \.ear-l, \.ch \.ear-r, \.ch \.eyes \{ animation: none !important; \}/);
    const block = css.slice(css.indexOf("/* Less motion: the twirl"));
    for (const part of [".eyes", ".eyes-happy", ".eyes-sleep", ".m-open", ".m-closed"]) {
      for (const move of ["is-tap3", "is-tap4"]) assert.ok(block.includes(`.${move} .ch ${part}`), `${move} ${part}`);
    }
    assert.match(block, /animation: none !important/);
    // Every part the new moves animate is covered by one of the two blocks.
    const still = new Set([".bob", ".tail", ".head", ".trunk", ".wing", ".ear-l", ".ear-r", ".eyes", ".eyes-happy", ".eyes-sleep", ".m-open", ".m-closed"]);
    for (const id of CHARACTER_IDS) {
      for (const move of ["is-tap3", "is-tap4"]) {
        for (const r of moveRules(css, move, id)) assert.ok(still.has(r.selector), `${id} ${move} ${r.selector}`);
      }
    }
  });
});

describe("tap reactions: the sounds", () => {
  it("gives each reaction a sound that fits it, all made in code", () => {
    assert.equal(reactionSound("twirl", 2), "whee");
    assert.equal(reactionSound("wiggle", 3), "trill");
    assert.equal(reactionSound("yawn", 3), "yawn");
    assert.equal(reactionSound("hop", 0), "boop");
    assert.equal(reactionSound("shimmy", 1), "giggle");
    for (const id of CHARACTER_IDS) {
      assert.deepEqual(reactionNotes("boop", id), tapNotes(id));
      assert.deepEqual(reactionNotes("giggle", id), giggleNotes(id));
      assert.deepEqual(reactionNotes("whee", id), wheeNotes(id));
      assert.deepEqual(reactionNotes("trill", id), trillNotes(id));
      assert.deepEqual(reactionNotes("yawn", id), yawnNotes(id));
      const sounds = TAP_MOVES.map((m) => tapReaction(id, m).sound);
      assert.equal(sounds[0], "boop", id);
      assert.equal(sounds[1], "giggle", id);
      assert.ok(new Set(sounds).size >= 3, `${id} sounds ${sounds}`);
    }
  });

  it("keeps every new sound quiet, soft-edged, short and in a friendly pitch range", () => {
    for (const id of CHARACTER_IDS) {
      for (const make of [wheeNotes, trillNotes, yawnNotes]) {
        const notes = make(id);
        assert.ok(notes.length >= 2, `${id} ${make.name}`);
        assert.ok(notesLength(notes) <= 0.6, `${id} ${make.name} lasts ${notesLength(notes)} s`);
        for (const n of notes) {
          assert.ok(n.gain > 0 && n.gain <= MAX_GAIN, `${id} ${make.name} gain ${n.gain}`);
          assert.ok(n.attack >= MIN_ATTACK && n.dur > n.attack && n.start >= 0, `${id} ${make.name}`);
          assert.ok(SOFT_WAVES.includes(n.wave), `${id} ${make.name} wave`);
          for (const f of [n.freq, n.to]) assert.ok(f >= MIN_FREQ && f <= MAX_FREQ, `${id} ${make.name} pitch ${f}`);
        }
      }
      // A yawn ends on a small lift, never a falling "you lost".
      const last = yawnNotes(id).at(-1);
      assert.ok(last.to > last.freq, `${id} yawn ends rising`);
      // A yawn is softer than a giggle: a sleepy sound, never a startle.
      const loudest = (ns) => Math.max(...ns.map((n) => n.gain));
      assert.ok(loudest(yawnNotes(id)) < loudest(giggleNotes(id)), id);
    }
  });

  it("waits for the reaction's sound before the narrator speaks, and not after a quick boop", async () => {
    const app = await read("meadow/js/app.mjs");
    const fn = app.slice(app.indexOf("function tapSound(id, move)"), app.indexOf("\n}\n", app.indexOf("function tapSound(id, move)")));
    assert.match(fn, /tapReaction\(id, move\)/);
    assert.match(fn, /reactionNotes\(sound, id\)/);
    assert.match(fn, /sound === "boop" \? 0 : Math\.ceil\(notesLength\(notes\) \* 1000\)/);
    assert.match(app, /const pause = tapSound\(a\.id, tapMove\(peeker\)\);\s*friendSays\(\[\.\.\.\(pause \? \[\{ pause \}\] : \[\]\)/);
  });

  it("fades the last tap's sound when a new tap comes, so fast taps never pile up louder", async () => {
    const app = await read("meadow/js/app.mjs");
    assert.match(app, /playNotes\(notes, tapFader\(\)\)/);
    const fader = app.slice(app.indexOf("function tapFader()"), app.indexOf("\n}\n", app.indexOf("function tapFader()")));
    assert.match(fader, /old\.gain\.linearRampToValueAtTime\(0, now \+ TAP_FADE_S\)/);
    assert.match(fader, /fader\.connect\(master\)/);
    assert.match(app, /const TAP_FADE_S = 0\.03;/);
    assert.match(app, /function playNotes\(notes, out = master\)[\s\S]{0,900}g\.connect\(out\)/);
  });

  it("adds no sound files and nothing that talks to the internet", async () => {
    for (const f of ["meadow/js/sounds.mjs", "meadow/js/characters.mjs"]) {
      const src = await read(f);
      assert.doesNotMatch(src, /fetch\(|XMLHttpRequest|sendBeacon|WebSocket|https?:|\.mp3|\.wav|\.ogg/, f);
    }
    const css = await read("meadow/characters.css");
    assert.doesNotMatch(css, /url\(|@import|https?:/);
  });
});

describe("tap reactions: fast on a cheap phone", () => {
  it("reacts on the touch itself: the move starts before the sound", async () => {
    const app = await read("meadow/js/app.mjs");
    assert.match(app, /dinerEl\.addEventListener\("pointerdown"[\s\S]{0,200}tapSound\(feed\.animal\.id, tapMove\(dinerEl\)\)/);
    assert.match(app, /tapSound\(a\.id, tapMove\(peeker\)\)/);
    // A new round of hide and seek takes every move off the hiding friend.
    assert.match(app, /peeker\.classList\.remove\(\.\.\.TAP_MOVES, /);
  });

  it("does one layout at most per tap, like before", async () => {
    const holder = fakeHolder();
    let layouts = 0;
    Object.defineProperty(holder, "offsetWidth", { get: () => ++layouts });
    tapMove(holder);
    assert.equal(layouts, 1);
  });

  it("picks the move, the reaction and its notes in well under a millisecond a tap", () => {
    const holder = fakeHolder();
    const taps = 4000;
    const t0 = process.hrtime.bigint();
    for (let i = 0; i < taps; i++) {
      const id = CHARACTER_IDS[i % CHARACTER_IDS.length];
      const move = tapMove(holder);
      reactionNotes(tapReaction(id, move).sound, id);
    }
    const perTapMs = Number(process.hrtime.bigint() - t0) / 1e6 / taps;
    // The browser check (tests/browser/page-check.mjs) times real taps at 4x
    // slowdown against the 100 ms limit; this keeps the new work tiny.
    assert.ok(perTapMs < 0.5, `${perTapMs.toFixed(3)} ms a tap`);
  });

  it("taps a found friend and the hungry friend through all four moves in the browser check", async () => {
    const check = await read("tests/browser/page-check.mjs");
    assert.match(check, /tapAll\(page, "#spots \.spot\.reveal", 4, /);
    assert.match(check, /tapAll\(page, "#diner", 4, /);
  });

  it("ships the new files to phones: cache and file versions bumped together", async () => {
    const [sw, html, app] = await Promise.all([read("meadow/sw.js"), read("meadow/index.html"), read("meadow/js/app.mjs")]);
    assert.match(sw, /const CACHE = "meadow-day-v33";/);
    assert.ok(sw.includes('"./characters.css?v=5"') && html.includes('href="characters.css?v=5"'));
    assert.ok(sw.includes('"./js/characters.mjs?v=3"') && app.includes('"./characters.mjs?v=3"'));
    assert.ok(sw.includes('"./js/sounds.mjs?v=9"') && app.includes('"./sounds.mjs?v=9"'));
    assert.ok(sw.includes('"./js/app.mjs?v=30"') && html.includes("js/app.mjs?v=30"));
    // The other pages that share the animals load the same new versions.
    for (const f of ["index.html", "dhol/index.html", "rhymes/index.html"]) {
      assert.match(await read(f), /characters\.css\?v=5/, f);
    }
    for (const f of ["dhol/js/app.mjs", "rhymes/js/app.mjs", "js/home-art.mjs", "js/abc/board.mjs", "js/abc/art.mjs"]) {
      assert.match(await read(f), /meadow\/js\/characters\.mjs\?v=3/, f);
    }
    // ...and the files that load those modules ask for the new copies too.
    assert.ok(+(await read("dhol/index.html")).match(/js\/app\.mjs\?v=(\d+)/)[1] >= 4);
    assert.ok(+(await read("rhymes/index.html")).match(/js\/app\.mjs\?v=(\d+)/)[1] >= 6);
    const home = await read("index.html");
    assert.ok(+home.match(/js\/home-art\.mjs\?v=(\d+)/)[1] >= 3);
    assert.ok(+home.match(/script\.js\?v=(\d+)/)[1] >= 20);
    assert.ok(+(await read("script.js")).match(/abc\/board\.mjs\?v=(\d+)/)[1] >= 5);
    assert.match(await read("js/abc/board.mjs"), /\.\/art\.mjs\?v=2/);
  });
});
