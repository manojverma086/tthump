/*
 * A way back home from Meadow Day (Dec 17, 2026). Manoj asked on Dec 16 how to
 * get from Meadow Day to the other sections, like Rhymes & songs, because he saw
 * no button for the home page during play.
 *
 * The way home is for grown-ups only: a toddler's tap must never leave the game.
 *  1. the grown-ups panel (behind the 3-second hold) opens with a big Home button,
 *  2. a quick tap on the settings button says what holding it does,
 *  3. the sunset screen has its own "Home: hold 3 sec" button,
 *  4. nothing a toddler can tap in the meadow links away,
 *  5. phones get the new files.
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

describe("1. the grown-ups panel opens with the way home", () => {
  it("has a big Home button first in the panel, going to the home page", async () => {
    const html = await read("meadow/index.html");
    const panel = between(html, '<div id="panelMain">', 'id="timeLeft"');
    assert.match(panel, /<a id="homeLink" class="big-btn home-link" href="\.\.\/">🏠 Home page/);
    assert.match(panel, /A to Z animal sounds, Rhymes &amp; songs/);
  });

  it("keeps a Home link in the panel footer, so the family voices screen has one too", async () => {
    const html = await read("meadow/index.html");
    const foot = between(html, '<footer class="parent-foot">', "</footer>");
    assert.match(foot, /<a id="footHome" class="foot-link" href="\.\.\/">🏠 Home page<\/a>/);
  });

  it("sits behind the 3-second hold, inside the grown-ups overlay", async () => {
    const html = await read("meadow/index.html");
    const overlay = between(html, '<div id="parent" class="parent-overlay" hidden>', 'id="guided"');
    assert.ok(overlay.includes('id="homeLink"') && overlay.includes('id="footHome"'));
    const app = await read("meadow/js/app.mjs");
    assert.match(app, /holdGate\(\$\("meadowGate"\), openParent, GATE_HOLD_MS, showGateHint\)/);
  });

  it("saves the panel's settings before leaving", async () => {
    const app = await read("meadow/js/app.mjs");
    const leave = between(app, 'for (const id of ["homeLink", "footHome"])', "\n}\n");
    assert.match(leave, /addEventListener\("click"/);
    assert.match(leave, /closeParent\(\)/);
  });
});

describe("2. a quick tap on the settings button says what holding does", () => {
  it("shows a short hint, and never opens anything on a tap", async () => {
    const html = await read("meadow/index.html");
    const bar = between(html, '<nav class="parent-bar" aria-label="Grown-up controls">', "</nav>");
    assert.match(bar, /<span id="gateHint" class="hold-hint" role="status" hidden>Grown-ups: hold for settings &amp; home<\/span>/);
    assert.match(bar, /id="meadowGate"[^>]*aria-label="Grown-ups: press and hold for 3 seconds for settings and the home page"/);
    const app = await read("meadow/js/app.mjs");
    const hint = between(app, "function showGateHint()", "\n}\n");
    assert.match(hint, /gateHint\.hidden = false/);
    assert.match(hint, /setTimeout\(\(\) => \(gateHint\.hidden = true\), \d+\)/);
    assert.ok(!/openParent|location/.test(hint), "a tap only shows the hint");
  });

  it("never shows the mute hint and the settings hint at once", async () => {
    const app = await read("meadow/js/app.mjs");
    assert.match(between(app, "function showGateHint()", "\n}\n"), /\$\("muteHint"\)\.hidden = true/);
    assert.match(between(app, "function showMuteHint()", "\n}\n"), /gateHint\.hidden = true/);
  });
});

describe("3. the sunset screen has its own way home", () => {
  it("offers Play again and Home, each behind a 3-second hold", async () => {
    const html = await read("meadow/index.html");
    const night = between(html, '<section id="night"', "</section>");
    assert.match(night, /<button id="nightGate" class="gate-btn gate-btn--night"[\s\S]*?Play again: hold 3 sec/);
    assert.match(night, /<button id="nightHome" class="gate-btn gate-btn--night"[^>]*aria-label="Grown-ups: press and hold for 3 seconds to go to the home page"[\s\S]*?🏠 Home: hold 3 sec/);
    const app = await read("meadow/js/app.mjs");
    assert.match(app, /holdGate\(\$\("nightHome"\), goHome\)/);
    const go = between(app, "function goHome()", "\n}\n");
    assert.match(go, /stopAllSound\(\)/);
    assert.match(go, /location\.href = "\.\.\/"/);
  });
});

describe("4. a toddler can't leave by accident", () => {
  it("has no link in the meadow or on the sunset screen", async () => {
    const html = await read("meadow/index.html");
    const meadow = between(html, '<main id="meadow"', "</main>");
    const night = between(html, '<section id="night"', "</section>");
    assert.ok(!/<a\s/.test(meadow), "no link in the meadow");
    assert.ok(!/<a\s/.test(night), "no link on the sunset screen");
  });

  it("goes only to this site's own home page", async () => {
    const html = await read("meadow/index.html");
    for (const m of html.matchAll(/<a [^>]*href="([^"]+)"/g)) {
      assert.ok(!/^[a-z]+:|^\/\//i.test(m[1]), `stays on this site: ${m[1]}`);
    }
    const app = await read("meadow/js/app.mjs");
    for (const m of app.matchAll(/location\.href = "([^"]+)"/g)) assert.equal(m[1], "../");
  });
});

describe("5. phones get the new files", () => {
  it("bumps the page, stylesheet, script and offline cache versions together", async () => {
    const html = await read("meadow/index.html");
    const sw = await read("meadow/sw.js");
    const css = Number(html.match(/meadow\.css\?v=(\d+)/)[1]);
    const app = Number(html.match(/js\/app\.mjs\?v=(\d+)/)[1]);
    assert.ok(css >= 11 && app >= 19);
    assert.ok(sw.includes(`./meadow.css?v=${css}`) && sw.includes(`./js/app.mjs?v=${app}`));
    assert.ok(Number(sw.match(/meadow-day-v(\d+)/)[1]) >= 19);
  });

  it("styles the sunset buttons side by side and the Home button as a big button", async () => {
    const css = await read("meadow/meadow.css");
    assert.match(css, /\.night-gates \{[^}]*display: flex/);
    assert.match(css, /\.home-link \{[^}]*text-decoration: none/);
  });
});
