// Manoj (Dec 17): "less to do on meadow and rhymes opens in a popup only.
// can we utilise home page for few part only". The home page is now a few
// big play areas, each its own page, and Rhymes & songs is a page of its own.
import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { access, readFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

import { buildPlaylist, lyricLines, lineStarts, lineAt, nextRhyme, artFor, RHYME_ART, LEFT_OUT } from "../rhymes/js/logic.mjs";
import { propSVG, PROP_IDS } from "../rhymes/js/props.mjs";
import { CHARACTER_IDS } from "../meadow/js/characters.mjs";

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");
const read = (f) => readFile(path.join(root, f), "utf8");

async function splash() {
  const html = await read("index.html");
  return html.slice(html.indexOf('<div id="splash"'), html.indexOf('<main id="stage"'));
}

describe("home page: a few big play areas", () => {
  it("shows Meadow Day, Rhymes & songs, Dhol dance party, A to Z and Digger yard as big tiles, each its own page", async () => {
    const s = await splash();
    const tiles = [...s.matchAll(/class="play-tile[ "]/g)];
    assert.equal(tiles.length, 5);
    assert.match(s, /<a id="dholLink" class="play-tile[^"]*"[^>]*href="dhol\/"/);
    assert.ok(!s.includes("play-tile--wide"), "every tile is the same size");
    assert.match(s, /<a id="meadowDayLink" class="play-tile[^"]*"[^>]*href="meadow\/"/);
    assert.match(s, /<a id="diggerLink" class="play-tile[^"]*"[^>]*href="digger\/"/);
    assert.match(s, /<a id="rhymesLink" class="play-tile[^"]*"[^>]*href="rhymes\/"/);
    assert.match(s, /<button id="startBtn" class="play-tile[^"]*"/);
    assert.ok(!s.includes("storiesSplashBtn"), "rhymes no longer open as a popup from home");
  });

  it("gives every tile a Hindi name too", async () => {
    const s = await splash();
    const tiles = s.split('class="play-tile ').slice(1);
    for (const t of tiles) assert.match(t.slice(0, 900), /lang="hi"/);
  });

  it("draws the tile pictures with the games' own animals and rhyme pictures, not emoji", async () => {
    const s = await splash();
    assert.ok(!/🐄|🐕|🦜|🐒|🎵|☀️/.test(s), "no emoji pictures on the tiles");
    const art = await read("js/home-art.mjs");
    assert.match(art, /characterSVG/);
    assert.match(art, /propSVG/);
    const html = await read("index.html");
    assert.match(html, /<script type="module" src="js\/home-art\.mjs\?v=\d+"><\/script>/);
    assert.match(html, /meadow\/characters\.css\?v=\d+/);
    for (const m of s.matchAll(/data-friends="([^"]+)"/g)) {
      for (const id of m[1].split(" ")) assert.ok(CHARACTER_IDS.includes(id), id);
    }
    for (const m of s.matchAll(/data-props="([^"]+)"/g)) {
      for (const id of m[1].split(" ")) assert.ok(PROP_IDS.includes(id), id);
    }
  });

  it("asks for the new stylesheet and script", async () => {
    const html = await read("index.html");
    assert.ok(Number(html.match(/style\.css\?v=(\d+)/)[1]) >= 13);
    assert.ok(Number(html.match(/script\.js\?v=(\d+)/)[1]) >= 12);
  });

  it("sends the sound board's rhymes buttons to the Rhymes page instead of the popup", async () => {
    const src = await read("script.js");
    const fn = src.slice(src.indexOf("function openStoriesFromGesture()"), src.indexOf("storiesBtn.addEventListener"));
    assert.match(fn, /if \(!STORIES_ENABLED\) \{\s*window\.location\.href = "rhymes\/";\s*return;/);
  });
});

describe("Rhymes & songs page", () => {
  it("exists, is in the sitemap and llms.txt, and sends nothing off the phone", async () => {
    await access(path.join(root, "rhymes/index.html"));
    const html = await read("rhymes/index.html");
    const csp = html.match(/Content-Security-Policy" content="([^"]+)"/)[1];
    assert.match(csp, /default-src 'self'/);
    assert.match(csp, /connect-src 'self';/);
    assert.ok(!/https?:\/\/(?!toddlerclicks\.com)/.test(csp));
    assert.match(await read("sitemap.xml"), /<loc>https:\/\/toddlerclicks\.com\/rhymes\/<\/loc>/);
    assert.match(await read("llms.txt"), /\(https:\/\/toddlerclicks\.com\/rhymes\/\)/);
  });

  it("keeps the way home and the settings behind a double tap", async () => {
    const html = await read("rhymes/index.html");
    assert.match(html, /<button id="homeGate" class="gate-btn[^"]*"[^>]*aria-label="Grown-ups: double tap to go to the home page"/);
    assert.match(html, /<button id="grownGate" class="gate-btn[^"]*"[^>]*aria-label="Grown-ups: double tap for settings"/);
    assert.match(html, /<span id="holdHint" class="hold-hint" role="status" hidden>Grown-ups: double tap · दो बार टैप करें<\/span>/);
    assert.doesNotMatch(html, /hold 3 sec|press and hold/);
    const app = await read("rhymes/js/app.mjs");
    assert.match(app, /import \{ doubleTapGate \} from "\.\.\/\.\.\/meadow\/js\/gate\.mjs\?v=\d+";/);
    assert.match(app, /doubleTapGate\(\$\("homeGate"\), goHome, showHint\)/);
    assert.match(app, /doubleTapGate\(\$\("grownGate"\), openGrownUps, showHint\)/);
    assert.doesNotMatch(app, /holdGate|GATE_HOLD_MS/);
    assert.ok(!/href="\.\.\/"/.test(html), "no plain link home a toddler could tap");
  });

  it("shares the language pick with Meadow Day", async () => {
    const app = await read("rhymes/js/app.mjs");
    assert.match(app, /const SETTINGS_KEY = "meadowDay\.settings"/);
  });

  it("has no failure sounds, scores or timers on screen", async () => {
    const html = await read("rhymes/index.html");
    assert.ok(!/score|timer|countdown|wrong/i.test(html));
  });
});

describe("rhymes list", () => {
  const hi = [
    { id: "machli-jal-ki-rani", title: "मछली", segments: [{ text: "मछली जल की रानी है" }] },
    { id: "lakdi-ki-kathi", title: "x", segments: [{ text: "x" }] },
    { id: "empty", title: "e", segments: [] }
  ];
  const en = [{ id: "twinkle-star", title: "Twinkle", segments: [{ text: "Twinkle, twinkle" }] }];

  it("puts Hindi first unless the family picked English", () => {
    assert.deepEqual(buildPlaylist(hi, en, "both").map((r) => r.id), ["machli-jal-ki-rani", "twinkle-star"]);
    assert.deepEqual(buildPlaylist(hi, en, "hi").map((r) => r.id), ["machli-jal-ki-rani", "twinkle-star"]);
    assert.deepEqual(buildPlaylist(hi, en, "en").map((r) => r.id), ["twinkle-star", "machli-jal-ki-rani"]);
  });

  it("leaves out the film song and rhymes with no words", () => {
    assert.ok(LEFT_OUT.has("lakdi-ki-kathi"));
    const ids = buildPlaylist(hi, en).map((r) => r.id);
    assert.ok(!ids.includes("lakdi-ki-kathi"));
    assert.ok(!ids.includes("empty"));
  });

  it("tags each rhyme with its language and picture", () => {
    const [m, t] = buildPlaylist(hi, en);
    assert.equal(m.lang, "hi");
    assert.equal(t.lang, "en");
    assert.deepEqual(m.art, { prop: "fish", friend: "cat" });
  });

  it("copes with missing packs", () => {
    assert.deepEqual(buildPlaylist(undefined, null), []);
  });

  it("has a picture and a meadow friend for every rhyme on the site", async () => {
    const packs = await Promise.all(["stories/hi.json", "stories/en.json"].map(async (f) => JSON.parse(await read(f)).rhymes));
    const list = buildPlaylist(packs[0], packs[1]);
    assert.ok(list.length >= 9);
    for (const r of list) {
      assert.ok(RHYME_ART[r.id], `art for ${r.id}`);
      assert.ok(PROP_IDS.includes(r.art.prop), r.art.prop);
      assert.ok(CHARACTER_IDS.includes(r.art.friend), r.art.friend);
    }
    assert.deepEqual(artFor("unknown"), { prop: "star", friend: "cow" });
  });

  it("draws every rhyme picture as an SVG", () => {
    for (const id of PROP_IDS) assert.match(propSVG(id), /^<svg class="prop prop-[a-z]+" viewBox="0 0 200 200"/);
    assert.equal(propSVG("nope"), "");
  });
});

describe("words move along with a recording", () => {
  it("shares the recording out by line length", () => {
    const starts = lineStarts(["ab", "abcd", "ab"], 8000);
    assert.deepEqual(starts, [0, 2000, 6000]);
    assert.equal(lineAt(starts, 0), 0);
    assert.equal(lineAt(starts, 2500), 1);
    assert.equal(lineAt(starts, 7999), 2);
  });

  it("starts every line at 0 when the length is unknown", () => {
    assert.deepEqual(lineStarts(["a", "b"], NaN), [0, 0]);
  });

  it("skips blank lines and goes round to the first rhyme after the last", () => {
    assert.deepEqual(lyricLines({ segments: [{ text: " a " }, { text: "" }, { text: "b" }] }), ["a", "b"]);
    const list = [{ id: "a" }, { id: "b" }];
    assert.equal(nextRhyme(list, "a").id, "b");
    assert.equal(nextRhyme(list, "b").id, "a");
    assert.equal(nextRhyme([], "a"), null);
  });
});
