// Manoj said "Build all three" (Dec 20). The third is the digger yard: a
// page of its own, with a home tile. Tap the digger and it scoops sand into
// the truck while everyone counts "एक, दो, तीन!". Three scoops fill the
// truck, which honks and drives off; each load builds a piece of a little
// house (floor, walls, roof), and three animals move in. Our own machines
// drawn in code with no faces or brand names, sounds made in code, no
// scores, no timers, no failure sounds, nothing sent off the phone.
import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

import {
  SCOOPS_PER_LOAD,
  LOADS_PER_HOUSE,
  SCOOP_MS,
  SAND_LANDS_MS,
  TRUCK_TRIP_MS,
  newYard,
  scoop,
  HOUSE_COLOURS,
  houseColour,
  HOUSE_FRIENDS,
  friendsFor,
  langOrder,
  countLines,
  machineLines,
  sayLines,
  GROWN_LINE,
  MAX_GAIN,
  SOUND_NAMES,
  soundParts,
  SETTINGS_KEY,
  normalizeDiggerSettings,
  meadowLang,
  angleTo,
  armReach
} from "../digger/js/logic.mjs";
import { diggerSVG, armSVG, bucketSVG, bucketLoadSVG, truckSVG, mixerSVG, drumSVG, sandSVG, houseSVG } from "../digger/js/art.mjs";
import { CHARACTER_IDS } from "../meadow/js/characters.mjs";

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");
const read = (f) => readFile(path.join(root, f), "utf8");

describe("digger yard: scoops, loads and houses", () => {
  it("three scoops fill the truck, three loads build a house", () => {
    assert.equal(SCOOPS_PER_LOAD, 3);
    assert.equal(LOADS_PER_HOUSE, 3);
    let y = newYard();
    const seen = [];
    for (let i = 0; i < 9; i++) {
      const r = scoop(y);
      seen.push([r.count, r.full, r.stage ?? null, !!r.done]);
      y = r.yard;
    }
    assert.deepEqual(seen, [
      [1, false, null, false], [2, false, null, false], [3, true, 1, false],
      [1, false, null, false], [2, false, null, false], [3, true, 2, false],
      [1, false, null, false], [2, false, null, false], [3, true, 3, true]
    ]);
    assert.deepEqual(y, { scoops: 0, loads: 3, houses: 1 });
  });

  it("keeps going after a house: the next load starts a new one, never stops or scores", () => {
    let y = { scoops: 2, loads: 3, houses: 1 };
    const r = scoop(y);
    assert.equal(r.full, true);
    assert.equal(r.newHouse, true);
    assert.equal(r.stage, 1);
    assert.deepEqual(r.yard, { scoops: 0, loads: 1, houses: 1 });
    // A broken or missing yard starts fresh, never throws.
    assert.equal(scoop(undefined).count, 1);
    assert.equal(scoop(null).yard.scoops, 1);
  });

  it("every house gets a new colour and three Meadow Day friends", () => {
    assert.ok(HOUSE_COLOURS.length >= 3);
    assert.notDeepEqual(houseColour(0), houseColour(1));
    assert.deepEqual(houseColour(HOUSE_COLOURS.length), houseColour(0));
    assert.deepEqual(houseColour(-1), HOUSE_COLOURS[HOUSE_COLOURS.length - 1]);
    assert.deepEqual(houseColour("x"), houseColour(0));
    for (const id of HOUSE_FRIENDS) assert.ok(CHARACTER_IDS.includes(id), id + " is a Meadow Day friend");
    assert.deepEqual(friendsFor(0), ["cow", "dog", "cat"]);
    assert.deepEqual(friendsFor(1), ["monkey", "hen", "elephant"]);
    for (let n = 0; n < 8; n++) assert.equal(new Set(friendsFor(n)).size, 3);
  });

  it("the timings are calm, and the sand lands before the next scoop", () => {
    assert.ok(SCOOP_MS >= 1200 && SCOOP_MS <= 2200);
    assert.ok(SAND_LANDS_MS < SCOOP_MS);
    assert.ok(TRUCK_TRIP_MS >= 2500 && TRUCK_TRIP_MS <= 5000);
  });
});

describe("digger yard: words in Hindi and English", () => {
  it("counts एक, दो, तीन in the family's language, Hindi first", () => {
    assert.deepEqual(langOrder("hi"), ["hi"]);
    assert.deepEqual(langOrder("en"), ["en"]);
    assert.deepEqual(langOrder("both"), ["hi", "en"]);
    assert.deepEqual(langOrder(undefined), ["hi", "en"]);
    assert.deepEqual(countLines(1, "both"), [{ lang: "hi", text: "एक!" }, { lang: "en", text: "One!" }]);
    assert.deepEqual(countLines(3, "en"), [{ lang: "en", text: "Three!" }]);
    assert.deepEqual(countLines(0, "hi"), []);
    assert.deepEqual(countLines(4, "hi"), []);
  });

  it("names the machines and says the truck going and the house being ready", () => {
    assert.deepEqual(machineLines("digger", "hi"), [{ lang: "hi", text: "खुदाई वाली गाड़ी" }]);
    assert.deepEqual(machineLines("truck", "en"), [{ lang: "en", text: "Truck" }]);
    assert.deepEqual(machineLines("mixer", "both").map((l) => l.text), ["मिक्सर", "Mixer"]);
    assert.deepEqual(machineLines("rocket", "both"), []);
    assert.deepEqual(sayLines("off", "en"), [{ lang: "en", text: "Off goes the truck!" }]);
    assert.deepEqual(sayLines("off", "hi"), [{ lang: "hi", text: "ट्रक चल पड़ा!" }]);
    assert.deepEqual(sayLines("done", "hi"), [{ lang: "hi", text: "जानवरों का घर बन गया!" }]);
    assert.deepEqual(sayLines("nope", "hi"), []);
  });

  it("nothing it says is a judgement, a score or a hurry", () => {
    const all = [
      ...[1, 2, 3].flatMap((n) => countLines(n, "both")),
      ...["digger", "truck", "mixer"].flatMap((m) => machineLines(m, "both")),
      ...["off", "done"].flatMap((k) => sayLines(k, "both")),
      { text: GROWN_LINE.en }, { text: GROWN_LINE.hi }
    ].map((l) => l.text).join(" ");
    assert.doesNotMatch(all, /\b(wrong|oops|try again|hurry|quick|fast|score|points?|win|lose)\b|गलत|जल्दी/i);
  });

  it("reads the family's language from Meadow Day's settings on this phone, safely", () => {
    assert.equal(meadowLang('{"lang":"hi"}'), "hi");
    assert.equal(meadowLang({ lang: "en" }), "en");
    assert.equal(meadowLang('{"lang":"fr"}'), "both");
    assert.equal(meadowLang("not json"), "both");
    assert.equal(meadowLang(null), "both");
    assert.equal(SETTINGS_KEY, "diggerYard.settings");
    assert.deepEqual(normalizeDiggerSettings({ quiet: true }), { quiet: true });
    assert.deepEqual(normalizeDiggerSettings({ quiet: "yes" }), { quiet: false });
    assert.deepEqual(normalizeDiggerSettings(null), { quiet: false });
  });
});

describe("digger yard: soft sounds made in code", () => {
  it("every sound is short and quiet, and quiet mode halves it", () => {
    for (const name of ["scoop", "pour", "honk", "drive", "mixer", "boing", "build", "ready"]) assert.ok(SOUND_NAMES.includes(name), name);
    for (const name of SOUND_NAMES) {
      const parts = soundParts(name);
      assert.ok(parts.length > 0, name);
      for (const p of parts) {
        assert.ok(p.gain > 0 && p.gain <= MAX_GAIN, name + " gain " + p.gain);
        assert.ok(p.start + p.dur <= 1.2, name + " is short");
        if (p.kind === "tone") assert.ok(p.freq >= 120 && p.freq <= 1200 && p.to >= 120 && p.to <= 1200, name + " pitch");
        else assert.equal(p.kind, "noise");
      }
      const quiet = soundParts(name, true);
      quiet.forEach((p, i) => assert.ok(Math.abs(p.gain - parts[i].gain / 2) < 0.002, name + " quiet"));
    }
    assert.ok(MAX_GAIN <= 0.16);
  });

  it("hands out copies, so nothing can change the table", () => {
    const a = soundParts("honk");
    a[0].gain = 9;
    assert.notEqual(soundParts("honk")[0].gain, 9);
    assert.deepEqual(soundParts("nope"), []);
  });

  it("no failure sound: a busy digger just bounces with a happy boing", async () => {
    const app = await read("digger/js/app.mjs");
    assert.match(app, /"boing"/);
    assert.doesNotMatch(app, /buzz|"(fail|wrong|error)"/i);
  });
});

describe("digger yard: the arm reaches the sand and the truck", () => {
  it("works out angles from straight up, clockwise", () => {
    assert.equal(angleTo({ x: 0, y: 0 }, { x: 0, y: -10 }), 0);
    assert.equal(angleTo({ x: 0, y: 0 }, { x: 10, y: 0 }), 90);
    assert.equal(angleTo({ x: 0, y: 0 }, { x: -10, y: 0 }), -90);
  });

  it("is as long as halfway between its two reaches, and turns left to the sand, right to the truck", () => {
    const r = armReach({ x: 100, y: 100 }, { x: 40, y: 120 }, { x: 180, y: 110 });
    assert.equal(r.length, Math.round((Math.hypot(60, 20) + Math.hypot(80, 10)) / 2));
    assert.ok(r.sand < -90 && r.sand > -180);
    assert.ok(r.truck > 90 && r.truck < 180);
  });
});

describe("digger yard: our own friendly art", () => {
  const all = [diggerSVG(), armSVG(), bucketSVG(), bucketLoadSVG(), truckSVG(), mixerSVG(), drumSVG(), sandSVG(), ...HOUSE_COLOURS.map(houseSVG)];

  it("draws every machine and the house as plain SVG with no faces, teeth, words or brands", async () => {
    for (const svg of all) {
      assert.match(svg, /^<svg [^>]*viewBox="[^"]+"/);
      assert.ok(svg.endsWith("</svg>"));
      assert.match(svg, /aria-hidden="true"/);
      assert.doesNotMatch(svg, /<text|<image|href=|https?:/);
      assert.doesNotMatch(svg, /eye|mouth|smile|teeth|tooth|face/i);
      assert.doesNotMatch(svg, /JCB|CAT|Caterpillar|Tata|Mahindra|Volvo|Komatsu|Bob the Builder/);
    }
    const art = await read("digger/js/art.mjs");
    assert.doesNotMatch(art, /JCB|Caterpillar|Bob the Builder|Tonka/i);
  });

  it("the truck has three heaps that show one by one, and the house builds in three stages", () => {
    const t = truckSVG();
    for (const n of [1, 2, 3]) assert.match(t, new RegExp(`class="load load-${n}"`));
    const h = houseSVG(HOUSE_COLOURS[0]);
    for (const n of [1, 2, 3]) assert.match(h, new RegExp(`class="stage stage-${n}"`));
    assert.ok(h.includes(HOUSE_COLOURS[0].wall) && h.includes(HOUSE_COLOURS[0].roof));
    assert.equal((h.match(/fill="#e8f6ff"/g) || []).length, 3, "three windows for three friends");
  });
});

describe("digger yard: the page", () => {
  it("talks to nothing on the internet and keeps everything on this phone", async () => {
    const html = await read("digger/index.html");
    const csp = html.match(/Content-Security-Policy" content="([^"]+)"/)[1];
    assert.equal(
      csp,
      "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; media-src 'self' data: blob:; connect-src 'self'; font-src 'self'; object-src 'none'; base-uri 'self'; form-action 'none'"
    );
    for (const f of ["digger/js/app.mjs", "digger/js/logic.mjs", "digger/js/art.mjs", "digger/digger.css"]) {
      const s = await read(f);
      assert.doesNotMatch(s, /fetch\(|XMLHttpRequest|sendBeacon|WebSocket|navigator\.geolocation|googleapis|gtag|analytics/, f);
      assert.doesNotMatch(s, /https?:\/\//, f);
    }
    assert.doesNotMatch(html, /<script[^>]+src="https?:|<link[^>]+href="https?:\/\/(?!toddlerclicks\.com)/);
  });

  it("speaks only with voices on the phone, through Meadow Day's voice chooser", async () => {
    const app = await read("digger/js/app.mjs");
    assert.match(app, /chooseVoice/);
    assert.match(app, /speechSynthesis/);
    assert.match(app, /localService/);
  });

  it("has no score, timer, ad or sign-up", async () => {
    const [html, app] = await Promise.all([read("digger/index.html"), read("digger/js/app.mjs")]);
    const text = html.replace(/<script type="application\/ld\+json">[\s\S]*?<\/script>/, "").replace(/<meta [^>]+>/g, "");
    assert.doesNotMatch(text, /score|timer|countdown|level up|sign up|log in|advert/i);
    assert.doesNotMatch(app, /setInterval/);
  });

  it("calms down with reduced motion: no swinging arm or driving truck, only gentle fades", async () => {
    const css = await read("digger/digger.css");
    const rm = css.slice(css.indexOf("@media (prefers-reduced-motion: reduce)"));
    assert.ok(rm.length > 40);
    for (const sel of [".yard.is-scooping .arm", ".mixer.is-turning .drum", ".site.is-growing", ".cloud"]) assert.ok(rm.includes(sel), sel);
    assert.match(rm, /animation: none/);
    assert.match(rm, /\.truck\.is-trip \{ animation: truck-fade/);
  });

  it("a grown-up gets home and to the settings with a double tap, like the other pages", async () => {
    const [html, app] = await Promise.all([read("digger/index.html"), read("digger/js/app.mjs")]);
    assert.match(html, /id="homeGate"/);
    assert.match(html, /id="grownGate"/);
    assert.match(app, /meadow\/js\/gate\.mjs\?v=\d+/);
  });

  it("game lines wait their turn, so the count is never cut off; machine names only when nothing talks", async () => {
    const app = await read("digger/js/app.mjs");
    assert.match(app, /function say\(lines, \{ interrupt = false, ifQuiet = false \} = \{\}\)/);
    assert.match(app, /if \(interrupt && busy\) synth\.cancel\(\);/);
    assert.match(app, /if \(ifQuiet && busy\) return;/);
    assert.match(app, /say\(countLines\(step\.count, meadow\(\)\.lang\)\);/);
    assert.match(app, /say\(machineLines\("truck", meadow\(\)\.lang\), \{ ifQuiet: true \}\)/);
    assert.match(app, /say\(machineLines\("mixer", meadow\(\)\.lang\), \{ ifQuiet: true \}\)/);
    assert.match(app, /\{ interrupt: true \}\);/, "only a friend in the house interrupts");
    assert.match(app, /document\.hidden/, "nothing is said from a hidden page");
    assert.match(app, /u\.volume = settings\.quiet \? /);
  });

  it("a burst of taps on the truck or mixer gives one honk or turn, and the busy boing is spaced out", async () => {
    const app = await read("digger/js/app.mjs");
    assert.match(app, /const MACHINE_REST_MS = (\d+);/);
    assert.ok(+app.match(/const MACHINE_REST_MS = (\d+);/)[1] >= 400);
    assert.match(app, /if \(!machineTap\("truck"\)\) return;/);
    assert.match(app, /if \(!machineTap\("mixer"\)\) return;/);
    assert.match(app, /now - lastBoing > 400/);
  });

  it("a hidden page finishes its scoop or trip at once and quietly, and sound wakes after a call", async () => {
    const app = await read("digger/js/app.mjs");
    const settle = app.slice(app.indexOf("function settle()"), app.indexOf("function settle()") + 500);
    assert.match(settle, /for \(const id of timers\) clearTimeout\(id\);/);
    assert.match(settle, /buildStep\(pending\)/);
    assert.match(settle, /scooping = false;/);
    assert.match(settle, /truckAway = false;/);
    assert.match(app, /if \(document\.hidden\) \{\n    hush\(\);\n    settle\(\);/);
    assert.match(app, /addEventListener\("pagehide", \(\) => \{\n  hush\(\);\n  settle\(\);/);
    assert.match(app, /ctx\.state !== "running" && ctx\.state !== "closed"\) ctx\.resume\(\)/);
  });

  it("friends in the house can't be reached before the roof is on, and answer a keyboard too", async () => {
    const [css, app] = await Promise.all([read("digger/digger.css"), read("digger/js/app.mjs")]);
    const at = css.indexOf("\n.house-friend {");
    const friend = css.slice(at, css.indexOf("}", at));
    assert.match(friend, /visibility: hidden/);
    assert.match(css, /\.site\.is-done \.house-friend \{ opacity: 1; visibility: visible; pointer-events: auto; \}/);
    assert.match(app, /siteEl\.addEventListener\("keydown"/);
    assert.doesNotMatch(css, /^\s*inset:/m, "old iPhones don't know inset");
    assert.doesNotMatch(css, /\.site \.stage \{[^}]*transition/, "nothing animates inside the house picture");
  });

  it("taps react straight away on pointerdown", async () => {
    const app = await read("digger/js/app.mjs");
    assert.match(app, /addEventListener\("pointerdown"/);
  });

  it("asks for the same file versions everywhere, so phones get the new copies", async () => {
    const [html, app, home, homeArt] = await Promise.all([read("digger/index.html"), read("digger/js/app.mjs"), read("index.html"), read("js/home-art.mjs")]);
    const v = (s, re) => +(s.match(re) || [])[1];
    const artV = v(app, /\.\/art\.mjs\?v=(\d+)/);
    assert.ok(artV >= 1);
    assert.equal(v(homeArt, /digger\/js\/art\.mjs\?v=(\d+)/), artV, "home tile and page use the same art");
    assert.match(html, /js\/app\.mjs\?v=\d+/);
    assert.match(html, /digger\.css\?v=\d+/);
    assert.ok(v(home, /style\.css\?v=(\d+)/) >= 23);
    assert.ok(v(home, /home-art\.mjs\?v=(\d+)/) >= 4);
  });
});

describe("digger yard: on the home page", () => {
  it("is a tile like the others, with its own picture and Hindi name", async () => {
    const [home, homeArt] = await Promise.all([read("index.html"), read("js/home-art.mjs")]);
    assert.match(home, /<a id="diggerLink" class="play-tile play-tile--digger" href="digger\/">/);
    assert.match(home, /<span class="play-tile-name">Digger yard<\/span>/);
    assert.match(home, /lang="hi">खुदाई वाली गाड़ी<\/span>/);
    assert.match(homeArt, /diggerSVG/);
  });

  it("is listed for search and for helpers", async () => {
    const [sitemap, llms] = await Promise.all([read("sitemap.xml"), read("llms.txt")]);
    assert.match(sitemap, /<loc>https:\/\/toddlerclicks\.com\/digger\/<\/loc>/);
    assert.match(llms, /Digger yard/);
  });
});
