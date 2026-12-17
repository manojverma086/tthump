/*
 * A home icon at the top of Meadow Day (Dec 17, 2026). Manoj saw the 🏠 icon at
 * the top of the other pages but none on Meadow Day, so there was no direct way
 * home during play.
 *
 * The icon sits in the grown-up bar at the top left, like on the other pages.
 * A toddler must not leave the game by a stray tap, so:
 *  1. it is a 3-second hold button, not a link,
 *  2. a quick tap only shows "Grown-ups: hold to go home",
 *  3. only one hint shows at a time,
 *  4. phones get the new files.
 */
import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const read = (f) => readFile(path.join(root, f), "utf8");
const between = (src, from, to) => {
  const start = src.indexOf(from);
  assert.ok(start >= 0, `missing ${from}`);
  return src.slice(start, src.indexOf(to, start));
};
const bar = async () =>
  between(await read("meadow/index.html"), '<nav class="parent-bar" aria-label="Grown-up controls">', "</nav>");

describe("1. a home icon at the top of Meadow Day", () => {
  it("puts a 🏠 button first in the grown-up bar at the top", async () => {
    const b = await bar();
    const first = b.indexOf("<button");
    assert.ok(first >= 0);
    assert.match(b.slice(first), /^<button id="homeGate" class="gate-btn gate-btn--small home-gate" type="button"/);
    assert.match(between(b, 'id="homeGate"', "</button>"), /<span class="gate-ring" aria-hidden="true"><\/span>\s*<span class="gate-label" aria-hidden="true">🏠<\/span>/);
  });

  it("says in its label that grown-ups hold it for 3 seconds to go home", async () => {
    assert.match(await bar(), /id="homeGate"[^>]*aria-label="Grown-ups: press and hold for 3 seconds to go to the home page"/);
  });

  it("is a hold button, not a link, so a tap can't leave the game", async () => {
    const b = await bar();
    assert.doesNotMatch(b, /<a\b/);
    const app = await read("meadow/js/app.mjs");
    assert.match(app, /holdGate\(\$\("homeGate"\), goHome, GATE_HOLD_MS, showHomeHint\);/);
    const logic = await read("meadow/js/logic.mjs");
    assert.match(logic, /GATE_HOLD_MS = 3000/);
  });

  it("goes to the home page when the hold finishes", async () => {
    const app = await read("meadow/js/app.mjs");
    const fn = between(app, "function goHome()", "\n}\n");
    assert.match(fn, /stopAllSound\(\)/);
    assert.match(fn, /location\.href = "\.\.\/"/);
  });

  it("keeps the meadow itself free of links", async () => {
    const html = await read("meadow/index.html");
    const meadow = between(html, '<main id="meadow"', "</main>");
    assert.doesNotMatch(meadow, /<a\b/);
  });
});

describe("2. a quick tap shows a hint", () => {
  it("has a hidden 'hold to go home' hint in the bar", async () => {
    assert.match(await bar(), /<span id="homeHint" class="hold-hint" role="status" hidden>Grown-ups: hold to go home<\/span>/);
  });

  it("shows the hint for a moment, then hides it", async () => {
    const app = await read("meadow/js/app.mjs");
    const fn = between(app, "function showHomeHint()", "\n}\n");
    assert.match(fn, /homeHint\.hidden = false/);
    assert.match(fn, /setTimeout\(\(\) => \(homeHint\.hidden = true\), \d+\)/);
  });
});

describe("3. one hint at a time", () => {
  it("each hint hides the other two", async () => {
    const app = await read("meadow/js/app.mjs");
    const home = between(app, "function showHomeHint()", "\n}\n");
    assert.match(home, /\$\("muteHint"\)\.hidden = true/);
    assert.match(home, /gateHint\.hidden = true/);
    const gate = between(app, "function showGateHint()", "\n}\n");
    assert.match(gate, /\$\("homeHint"\)\.hidden = true/);
    const mute = between(app, "function showMuteHint()", "\n}\n");
    assert.match(mute, /homeHint\.hidden = true/);
  });
});

describe("4. phones get the new files", () => {
  it("bumps the page, the service worker list and the cache together", async () => {
    const html = await read("meadow/index.html");
    const sw = await read("meadow/sw.js");
    const css = +html.match(/meadow\.css\?v=(\d+)/)[1];
    const js = +html.match(/js\/app\.mjs\?v=(\d+)/)[1];
    const cache = +sw.match(/meadow-day-v(\d+)/)[1];
    assert.ok(css >= 13 && js >= 22 && cache >= 22);
    assert.ok(sw.includes(`./meadow.css?v=${css}`));
    assert.ok(sw.includes(`./js/app.mjs?v=${js}`));
  });
});
