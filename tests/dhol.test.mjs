// Manoj approved the Dhol dance party on Dec 16 ("Build it") and asked for it
// on Dec 17 as the fourth play area: tap the big dhol and the meadow friends
// dance to the child's own beat; hold it for a drum roll.
import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { access, readFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

import {
  DANCERS, REST_AFTER_MS, ROLL_HOLD_MS, MAX_ROLL_MS, MIN_BEAT_MS, MAX_BEAT_MS, DEFAULT_BEAT_MS, CHING_EVERY,
  MAX_CONFETTI, NUDGE_AFTER_MS, WELCOME, DHOL_MAX_GAIN, MIN_ATTACK, SOFT_WAVES, FILTERS, MAX_PART_SECONDS, QUIET_SCALE,
  beatSide, beatTempo, recentBeats, danceMode, stepSide, beatHasChing, nudgeDue, rollOver,
  dhumSound, takSound, chingSound, rollSound, beatSound, normalizeDholSettings, confettiPieces
} from "../dhol/js/logic.mjs";
import { dholSVG, manjiraSVG } from "../dhol/js/art.mjs";
import { CHARACTER_IDS } from "../meadow/js/characters.mjs";

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");
const read = (f) => readFile(path.join(root, f), "utf8");

describe("Dhol dance party page", () => {
  it("exists, is in the sitemap and llms.txt, and sends nothing off the phone", async () => {
    await access(path.join(root, "dhol/index.html"));
    const html = await read("dhol/index.html");
    const csp = html.match(/Content-Security-Policy" content="([^"]+)"/)[1];
    assert.match(csp, /default-src 'self'/);
    assert.match(csp, /connect-src 'self';/);
    assert.ok(!/https?:\/\/(?!toddlerclicks\.com)/.test(csp));
    assert.match(html, /<link rel="canonical" href="https:\/\/toddlerclicks\.com\/dhol\/">/);
    assert.match(await read("sitemap.xml"), /<loc>https:\/\/toddlerclicks\.com\/dhol\/<\/loc>/);
    assert.match(await read("llms.txt"), /\(https:\/\/toddlerclicks\.com\/dhol\/\)/);
  });

  it("loads no outside sounds or pictures: everything is drawn and made in code", async () => {
    const app = await read("dhol/js/app.mjs");
    assert.ok(!/fetch\(|new Audio\(|\.mp3|https?:\/\//.test(app));
    assert.ok(!/localStorage\.setItem\((?!SETTINGS_KEY)/.test(app), "only the dhol settings are saved");
  });

  it("keeps the way home and the settings behind a double tap", async () => {
    const html = await read("dhol/index.html");
    assert.match(html, /<button id="homeGate" class="gate-btn[^"]*"[^>]*aria-label="Grown-ups: double tap to go to the home page"/);
    assert.match(html, /<button id="grownGate" class="gate-btn[^"]*"[^>]*aria-label="Grown-ups: double tap for settings"/);
    assert.match(html, /<span id="holdHint" class="hold-hint" role="status" hidden>Grown-ups: double tap · दो बार टैप करें<\/span>/);
    assert.doesNotMatch(html, /hold 3 sec|press and hold/);
    const app = await read("dhol/js/app.mjs");
    assert.match(app, /import \{ doubleTapGate \} from "\.\.\/\.\.\/meadow\/js\/gate\.mjs\?v=\d+";/);
    assert.match(app, /doubleTapGate\(\$\("homeGate"\), goHome, showHint\)/);
    assert.match(app, /doubleTapGate\(\$\("grownGate"\), openGrownUps, showHint\)/);
    assert.doesNotMatch(app, /holdGate|GATE_HOLD_MS/);
    assert.ok(!/href="\.\.\/"/.test(html), "no plain link home a toddler could tap");
  });

  it("starts each beat on the finger's touch, so it feels instant", async () => {
    const app = await read("dhol/js/app.mjs");
    assert.match(app, /dhol\.addEventListener\("pointerdown"/);
    assert.match(app, /manjira\.addEventListener\("pointerdown"/);
    assert.match(app, /latencyHint: "interactive"/);
  });

  it("has words for the grown-up in English and Hindi, and no failure sounds, scores or timers", async () => {
    const html = await read("dhol/index.html");
    assert.ok(!/score|timer|countdown|wrong|try again/i.test(html));
    assert.match(html, /Grown-ups: tap the dhol together/);
    assert.match(html, /<span lang="hi">बड़ों के लिए/);
    assert.match(html, /Dhol dance party <span lang="hi">ढोल डांस पार्टी<\/span>/);
  });
});

describe("home page: the fourth tile", () => {
  it("draws the dhol on its tile, not an emoji", async () => {
    const html = await read("index.html");
    const tile = html.match(/<a id="dholLink"[^>]*>([\s\S]*?)<\/a>/)[1];
    assert.match(tile, /data-dhol="1"/);
    assert.match(tile, /lang="hi">ढोल डांस पार्टी/);
    assert.ok(!/🥁/.test(tile));
    const art = await read("js/home-art.mjs");
    assert.match(art, /import \{ dholSVG \} from "\.\.\/dhol\/js\/art\.mjs\?v=\d+"/);
  });
});

describe("the dancers", () => {
  it("are all eight Meadow Day friends", () => {
    assert.equal(DANCERS.length, 8);
    assert.equal(new Set(DANCERS).size, 8);
    for (const id of DANCERS) assert.ok(CHARACTER_IDS.includes(id), id);
  });
});

describe("the beat", () => {
  it("left side is the deep dhum, right side the bright tak", () => {
    assert.equal(beatSide(10, 0, 100), "dhum");
    assert.equal(beatSide(49, 0, 100), "dhum");
    assert.equal(beatSide(60, 0, 100), "tak");
    assert.equal(beatSide(150, 100, 100), "tak");
    assert.equal(beatSide(5, 0, 0), "dhum");
  });

  it("dances at the child's own speed", () => {
    assert.equal(beatTempo([0, 400, 800, 1200]), 400);
    assert.equal(beatTempo([0, 300, 600]), 300);
  });

  it("ignores one odd tap", () => {
    assert.equal(beatTempo([0, 500, 1000, 1080, 1580]), 500);
  });

  it("keeps the dance step between a gentle slowest and fastest", () => {
    assert.equal(beatTempo([0, 50, 100, 150]), MIN_BEAT_MS);
    assert.equal(beatTempo([0, 2000, 4000]), MAX_BEAT_MS);
    assert.equal(beatTempo([0]), DEFAULT_BEAT_MS);
    assert.equal(beatTempo([]), DEFAULT_BEAT_MS);
  });

  it("starts the count again after a long pause", () => {
    assert.equal(beatTempo([0, 300, 600, 600 + REST_AFTER_MS + 500]), DEFAULT_BEAT_MS);
    assert.equal(beatTempo([0, 300, 600, 600 + REST_AFTER_MS + 500, 1100 + REST_AFTER_MS + 500]), 500);
    assert.equal(beatTempo([0, REST_AFTER_MS + 100]), DEFAULT_BEAT_MS);
  });

  it("keeps only the beats it needs", () => {
    const now = 100000;
    const kept = recentBeats([1, 2, now - 900, now - 600, now - 400, now - 300, now - 200, now - 100, now], now);
    assert.ok(kept.length <= 5);
    assert.equal(kept.at(-1), now);
    assert.ok(!kept.includes(1));
  });

  it("dances after a beat, rests when the taps stop, spins on a drum roll", () => {
    assert.equal(danceMode(0, 5000), "wait");
    assert.equal(danceMode(1000, 1000 + REST_AFTER_MS - 1), "dance");
    assert.equal(danceMode(1000, 1000 + REST_AFTER_MS), "rest");
    assert.equal(danceMode(1000, 1200, true), "spin");
    assert.equal(danceMode(0, 0, true), "spin");
  });

  it("leans left then right, step by step", () => {
    assert.deepEqual([0, 1, 2, 3].map(stepSide), ["l", "r", "l", "r"]);
  });

  it("rings the manjira on every 4th beat", () => {
    const rings = [1, 2, 3, 4, 5, 6, 7, 8].filter(beatHasChing);
    assert.deepEqual(rings, [CHING_EVERY, CHING_EVERY * 2]);
    assert.equal(beatHasChing(0), false);
  });

  it("a hold soon becomes a drum roll, and a roll never runs on and on", () => {
    assert.ok(ROLL_HOLD_MS >= 300 && ROLL_HOLD_MS <= 700);
    assert.ok(MAX_ROLL_MS <= 5000);
    assert.equal(rollOver(0, MAX_ROLL_MS - 1), false);
    assert.equal(rollOver(0, MAX_ROLL_MS), true);
  });

  it("wiggles the dhol to invite a tap only when nothing is going on", () => {
    assert.equal(nudgeDue(0, NUDGE_AFTER_MS - 1), false);
    assert.equal(nudgeDue(0, NUDGE_AFTER_MS), true);
    assert.equal(nudgeDue(0, NUDGE_AFTER_MS, true), false);
  });

  it("plays a short welcome tune that ends with a ching", () => {
    assert.ok(WELCOME.length >= 3 && WELCOME.length <= 6);
    assert.ok(WELCOME.at(-1).at <= 1500);
    assert.equal(WELCOME.at(-1).ching, true);
    for (let i = 1; i < WELCOME.length; i++) assert.ok(WELCOME[i].at > WELCOME[i - 1].at);
  });
});

describe("dhol sounds are soft, short and made in code", () => {
  const all = [
    ["dhum", dhumSound()], ["tak", takSound()], ["ching", chingSound()],
    ...[0, 1, 2, 3].map((i) => [`roll ${i}`, rollSound(i)])
  ];
  for (const [name, parts] of all) {
    it(`${name}: nothing loud, sharp or long`, () => {
      assert.ok(parts.length > 0);
      for (const p of parts) {
        assert.ok(p.gain > 0 && p.gain <= DHOL_MAX_GAIN, `${name} gain ${p.gain}`);
        assert.ok(p.attack >= MIN_ATTACK, `${name} fades in`);
        assert.ok(p.dur > 0 && p.start + p.dur <= MAX_PART_SECONDS, `${name} is short`);
        if (p.kind === "tone") {
          assert.ok(SOFT_WAVES.includes(p.wave), `${name} wave ${p.wave}`);
          assert.ok(p.freq >= 60 && p.freq <= 1600 && p.to >= 60 && p.to <= 1600, `${name} pitch`);
        } else {
          assert.equal(p.kind, "noise");
          assert.ok(FILTERS.includes(p.filter), `${name} filter`);
          assert.ok(p.gain <= 0.12, `${name} slap stays soft`);
        }
      }
    });
  }

  it("the manjira is much softer than the drum", () => {
    const peak = (parts) => Math.max(...parts.map((p) => p.gain));
    assert.ok(peak(chingSound()) <= peak(dhumSound()) / 4);
  });

  it("a drum-roll stroke is softer than a beat", () => {
    const peak = (parts) => Math.max(...parts.map((p) => p.gain));
    for (const i of [0, 1, 2, 3]) assert.ok(peak(rollSound(i)) < peak(dhumSound()));
  });

  it("'quieter dhol' halves every sound", () => {
    for (const [loud, soft] of [[dhumSound(), dhumSound(true)], [takSound(), takSound(true)], [chingSound(), chingSound(true)], [rollSound(1), rollSound(1, true)]]) {
      loud.forEach((p, i) => assert.ok(Math.abs(soft[i].gain - p.gain * QUIET_SCALE) < 0.002));
    }
  });

  it("picks the sound for each side", () => {
    assert.deepEqual(beatSound("tak"), takSound());
    assert.deepEqual(beatSound("dhum"), dhumSound());
  });
});

describe("settings and confetti", () => {
  it("only keeps 'quieter', and only when it's really on", () => {
    assert.deepEqual(normalizeDholSettings(null), { quiet: false });
    assert.deepEqual(normalizeDholSettings({ quiet: "yes", name: "x" }), { quiet: false });
    assert.deepEqual(normalizeDholSettings({ quiet: true }), { quiet: true });
  });

  it("throws a little confetti, never too much", () => {
    const pieces = confettiPieces(99, () => 0.5);
    assert.equal(pieces.length, MAX_CONFETTI);
    assert.ok(MAX_CONFETTI <= 20);
    for (const c of pieces) assert.ok(c.x >= 0 && c.x <= 100);
    assert.equal(confettiPieces(-3).length, 0);
  });
});

describe("dhol and manjira pictures", () => {
  it("are drawn as SVG with two sides to tap", () => {
    assert.match(dholSVG(), /^<svg class="dhol-art" viewBox="0 0 240 170"/);
    assert.match(dholSVG(), /dhol-head--dhum/);
    assert.match(dholSVG(), /dhol-head--tak/);
    assert.match(manjiraSVG(), /^<svg class="manjira-art" viewBox="0 0 120 120"/);
  });
});
