/*
 * Dec 17, 2026, from the 100 simulated testers:
 *  1. fill the screen: a big found friend clear of the scenery, coloured bubbles,
 *     life in the top of the sky (sun face, kite, birds), scenery drawn like the animals,
 *  2. an easier grown-up side: Hindi tips in Devanagari too, tips and language on every
 *     start, a visible "Record your voice" button, and a hint that clouds can be tapped.
 */
import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { ANIMALS, HIDING_SPOTS } from "../meadow/js/data.mjs";
import {
  friendLift,
  MAX_FOUND_PX,
  MIN_FOUND_PX,
  FOUND_TUCK_PX,
  BUBBLE_HUES,
  bubbleBatch,
  skyTapTarget,
  coplayPrompt,
  surprisePrompt,
  SURPRISES,
  rainPrompt,
  copyPrompt,
  cloudHintDue,
  cloudHintPrompt,
  CLOUD_HINT_FIRST_MS,
  CLOUD_HINT_AGAIN_MS,
  MAX_CLOUD_HINTS,
  HINDI_CALLS
} from "../meadow/js/logic.mjs";
import { kiteNotes, SOFT_WAVES, MAX_GAIN, MIN_FREQ, MAX_FREQ } from "../meadow/js/sounds.mjs";
import { sceneryArt, SCENERY_IDS, skyArt, SKY_IDS } from "../meadow/js/scenery.mjs";
const INK = "#3d2e5c"; // the animals' outline colour in characters.mjs

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const read = (f) => readFile(path.join(root, f), "utf8");
const between = (src, from, to) => src.slice(src.indexOf(from), src.indexOf(to, src.indexOf(from)));
const DEVA = /[\u0900-\u097F]/;

// A phone held upright (390 x 844): spots row starts at 560, hiding places 120 px.
const phone = {
  spot: { left: 20, top: 560, width: 120, height: 120 },
  peekerSize: 110,
  sceneryTop: 560,
  skyTop: 150,
  viewWidth: 390,
  viewHeight: 844
};
const restOf = (p) => ({
  cx: p.spot.left + p.spot.width / 2,
  cy: p.spot.top + p.spot.height * 0.7 - p.peekerSize / 2
});

describe("1. the found friend fills the sky", () => {
  it("grows much bigger than before and stands on top of the scenery", () => {
    const lift = friendLift(phone);
    assert.ok(lift.size >= MIN_FOUND_PX && lift.size <= MAX_FOUND_PX, String(lift.size));
    assert.ok(lift.scale >= 1.4, `scale ${lift.scale}`);
    const rest = restOf(phone);
    const bottom = rest.cy + lift.dy + lift.size / 2;
    assert.ok(Math.abs(bottom - (phone.sceneryTop + FOUND_TUCK_PX)) <= 1, `bottom ${bottom}`);
  });

  it("stays on screen at the sides and never goes up under the grown-up's line", () => {
    for (const left of [0, 135, 290]) {
      const p = { ...phone, spot: { ...phone.spot, left } };
      const lift = friendLift(p);
      const rest = restOf(p);
      const cx = rest.cx + lift.dx;
      const top = rest.cy + lift.dy - lift.size / 2;
      assert.ok(cx - lift.size / 2 >= 0 && cx + lift.size / 2 <= p.viewWidth, `left ${left}: cx ${cx}`);
      assert.ok(top >= p.skyTop - 1, `left ${left}: top ${top}`);
    }
  });

  it("shrinks to fit a short landscape screen, still above the grown-up's line", () => {
    const p = { ...phone, sceneryTop: 230, skyTop: 70, viewWidth: 844, viewHeight: 390, spot: { left: 300, top: 230, width: 110, height: 110 } };
    const lift = friendLift(p);
    const top = restOf(p).cy + lift.dy - lift.size / 2;
    assert.ok(top >= p.skyTop - 1, `top ${top}`);
    assert.ok(lift.size <= 230 - 70 + FOUND_TUCK_PX);
  });

  it("stays where it is if the screen can't be measured", () => {
    assert.deepEqual(friendLift({ ...phone, sceneryTop: NaN }), { dx: 0, dy: 0, scale: 1, size: 110 });
    assert.deepEqual(friendLift({ ...phone, peekerSize: 0 }), { dx: 0, dy: 0, scale: 1, size: 0 });
  });

  it("lifts on a find, drops back when the next friend hides, and re-fits on resize", async () => {
    const [app, css] = await Promise.all([read("meadow/js/app.mjs"), read("meadow/meadow.css")]);
    assert.match(app, /liftFriend\(el\);\s*el\.classList\.add\("reveal"\)/);
    assert.match(between(app, "function hideNextAnimal(", "\n}\n"), /"is-lifted"/);
    assert.match(app, /addEventListener\("resize"/);
    assert.match(css, /\.spot\.reveal \.peeker\.is-lifted \{[^}]*var\(--lift-y/);
    assert.match(css, /\.spot\.wiggle \.peeker\.is-lifted/);
  });
});

describe("1. hiding places drawn like the animals", () => {
  it("has a drawing for every hiding place, with the animals' ink outline", () => {
    assert.deepEqual([...SCENERY_IDS].sort(), HIDING_SPOTS.map((s) => s.id).sort());
    for (const s of HIDING_SPOTS) {
      const svg = sceneryArt(s.id);
      assert.match(svg, /^<svg class="scenery scenery-/, s.id);
      assert.ok(svg.includes(INK), `${s.id} uses the animals' ink`);
      assert.ok(!svg.includes(s.emoji), `${s.id} is no longer an emoji`);
    }
    assert.equal(sceneryArt("nope"), "");
  });

  it("draws the sun face, kite and birds", () => {
    for (const id of ["sunface", "kite", "birds"]) {
      assert.ok(SKY_IDS.includes(id), id);
      assert.match(skyArt(id), /^<svg /, id);
    }
    assert.match(skyArt("kite"), /class="kite-body"/);
  });

  it("uses no outside files or links in the new art", async () => {
    const src = await read("meadow/js/scenery.mjs");
    assert.doesNotMatch(src, /https?:\/\/(?!www\.w3\.org\/2000\/svg)/);
    assert.doesNotMatch(src, /<image|href=|url\(/);
  });

  it("shows the drawing in place of the emoji on each hiding place", async () => {
    const app = await read("meadow/js/app.mjs");
    assert.match(app, /sceneryArt\(spot\.id\) \|\| spot\.emoji/);
  });
});

describe("1. coloured bubbles", () => {
  it("gives every bubble in one blow its own colour", () => {
    for (const seed of [0, 0.3, 0.6, 0.99]) {
      const batch = bubbleBatch(0, () => seed);
      const hues = batch.map((b) => b.hue);
      assert.ok(hues.every((h) => BUBBLE_HUES.includes(h)));
      assert.equal(new Set(hues).size, hues.length, `seed ${seed}`);
    }
  });

  it("paints each bubble with its colour", async () => {
    const [app, css] = await Promise.all([read("meadow/js/app.mjs"), read("meadow/meadow.css")]);
    assert.match(app, /setProperty\("--hue", String\(b\.hue\)\)/);
    assert.match(css, /hsl\(var\(--hue/);
  });
});

describe("1. something to tap in the top of the sky", () => {
  it("knows a tap on the kite", () => {
    const rects = { kite: { left: 20, top: 100, right: 80, bottom: 180 }, sun: { left: 300, top: 40, right: 370, bottom: 110 }, clouds: [], skyBottom: 400 };
    assert.equal(skyTapTarget({ x: 50, y: 140 }, rects), "kite");
    assert.equal(skyTapTarget({ x: 200, y: 300 }, rects), "sky");
    assert.equal(skyTapTarget({ x: 330, y: 70 }, rects), "sun");
  });

  it("gives the kite a soft, short 'wheee'", () => {
    const notes = kiteNotes();
    assert.ok(notes.length >= 1);
    for (const n of notes) {
      assert.ok(SOFT_WAVES.includes(n.type || "sine"));
      assert.ok(n.gain <= MAX_GAIN * 0.6);
      for (const f of [n.freq, n.to].filter((x) => x !== undefined)) {
        assert.ok(f >= MIN_FREQ && f <= MAX_FREQ, String(f));
      }
      assert.ok(n.start + n.dur <= 1);
    }
  });

  it("loops the kite on a tap; the birds only glide by and can't be tapped", async () => {
    const [app, css] = await Promise.all([read("meadow/js/app.mjs"), read("meadow/meadow.css")]);
    assert.match(app, /replay\(kiteEl, "is-looping"\)/);
    assert.match(css, /\.birds \{[^}]*pointer-events: none/);
  });
});

describe("2. Hindi tips in Devanagari as well as English letters", () => {
  const checkHi = (lines, label) => {
    const hi = lines.find((l) => l.lang === "hi");
    assert.ok(hi, label);
    assert.match(hi.deva || "", DEVA, `${label} has Devanagari`);
    assert.doesNotMatch(hi.text, DEVA, `${label} keeps the English-letters line`);
  };

  it("has Devanagari for every animal's hiding, found and hungry line", () => {
    for (const a of ANIMALS) {
      for (const moment of ["hiding", "found", "hungry"]) checkHi(coplayPrompt(moment, a.id, "both"), `${a.id} ${moment}`);
      assert.match(HINDI_CALLS[a.id] || "", DEVA, `${a.id} call`);
    }
    checkHi(coplayPrompt("night", null, "hi"), "night");
  });

  it("has Devanagari for surprises, rain, copy-me and the cloud hint", () => {
    for (const k of SURPRISES) checkHi(surprisePrompt(k, "both"), k);
    checkHi(rainPrompt("both"), "rain");
    checkHi(copyPrompt("both"), "copy");
    checkHi(cloudHintPrompt("both"), "cloud hint");
  });

  it("leaves English-only play in English", () => {
    for (const lines of [coplayPrompt("found", "cow", "en"), cloudHintPrompt("en")]) {
      assert.deepEqual(lines.map((l) => l.lang), ["en"]);
      assert.equal(lines[0].deva, undefined);
    }
  });

  it("shows the Devanagari line first with the English-letters line small under it", async () => {
    const [app, css] = await Promise.all([read("meadow/js/app.mjs"), read("meadow/meadow.css")]);
    assert.match(app, /coplay-deva/);
    assert.match(app, /coplay-roman/);
    assert.match(css, /\.coplay-roman \{[^}]*font-size: 12px/);
  });
});

describe("2. a hint that clouds can be tapped", () => {
  it("comes after a while without rain, at most twice", () => {
    assert.equal(cloudHintDue(CLOUD_HINT_FIRST_MS - 1000, 0, false), false);
    assert.equal(cloudHintDue(CLOUD_HINT_FIRST_MS, 0, false), true);
    assert.equal(cloudHintDue(CLOUD_HINT_FIRST_MS + 1000, 1, false), false);
    assert.equal(cloudHintDue(CLOUD_HINT_FIRST_MS + CLOUD_HINT_AGAIN_MS, 1, false), true);
    assert.equal(cloudHintDue(10 * 60 * 1000, MAX_CLOUD_HINTS, false), false);
    assert.equal(cloudHintDue(10 * 60 * 1000, 0, true), false, "no hint once they've made rain");
    assert.equal(cloudHintDue(NaN, 0, false), false);
  });

  it("says 3 taps bring rain, in the play language", () => {
    assert.match(cloudHintPrompt("en")[0].text, /3 times/);
    assert.match(cloudHintPrompt("hi")[0].deva, /3 बार/);
  });

  it("is checked once a second during play and stops after rain", async () => {
    const app = await read("meadow/js/app.mjs");
    assert.match(between(app, "function tick(", "\n}\n"), /maybeCloudHint\(\)/);
    assert.match(between(app, "function startRain(", "\n}\n"), /rainedThisPlay = true/);
    assert.match(between(app, "function maybeCloudHint(", "\n}\n"), /"is-hinting"/);
  });
});

describe("2. a visible way into the quick recording", () => {
  it("puts a big 'Record your voice' button first in the grown-ups panel", async () => {
    const [html, app] = await Promise.all([read("meadow/index.html"), read("meadow/js/app.mjs")]);
    const panel = between(html, 'id="panelMain"', "</section>");
    assert.ok(panel.indexOf('id="quickRecord"') > -1);
    assert.ok(panel.indexOf('id="quickRecord"') < panel.indexOf('id="openVoices"'));
    assert.match(panel, /6 lines your child hears most/);
    assert.match(app, /\$\("quickRecord"\)\.addEventListener\("click", \(\) => openGuided\(\)\)/);
  });

  it("folds the long list of every line away", async () => {
    const html = await read("meadow/index.html");
    const box = between(html, '<details class="more-lines-box">', "</details>");
    assert.match(box, /id="voiceList"/);
  });
});

describe("offline copy stays in step", () => {
  it("caches the new art file and the same versions the page loads", async () => {
    const [sw, html, app] = await Promise.all([read("meadow/sw.js"), read("meadow/index.html"), read("meadow/js/app.mjs")]);
    const appV = html.match(/js\/app\.mjs\?v=(\d+)/)[1];
    const cssV = html.match(/meadow\.css\?v=(\d+)/)[1];
    assert.ok(sw.includes(`./js/app.mjs?v=${appV}`));
    assert.ok(sw.includes(`./meadow.css?v=${cssV}`));
    for (const m of app.matchAll(/from "\.\/(\w+\.mjs\?v=\d+)"/g)) {
      assert.ok(sw.includes(`./js/${m[1]}`), m[1]);
    }
    assert.ok(sw.includes("./js/scenery.mjs?v="));
  });
});
