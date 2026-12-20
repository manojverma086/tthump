// Manoj (Dec 20): "Can we add some interesting animals like jurasic park
// animals moving in jungle on home page". The home page now has a jungle
// along the bottom with three friendly dinosaurs of the game's own (a
// long-neck, a three-horn and a little one), drawn in code, walking slowly
// behind the play tiles. A tap makes one smile, hop, play soft notes and
// say its name in Hindi and English. Nothing from any film or franchise.
import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

import {
  DINOS,
  DINO_IDS,
  dinoSVG,
  treeSVG,
  fernSVG,
  dinoNotes,
  nameOrder,
  nameLines,
  onPhoneVoices,
  HAPPY_MS,
  NAME_MS,
  MAX_GAIN,
  MIN_ATTACK,
  SOFT_WAVES,
  MIN_FREQ,
  MAX_FREQ
} from "../js/jungle/dinos.mjs";
import { notesLength } from "../meadow/js/sounds.mjs";

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");
const read = (f) => readFile(path.join(root, f), "utf8");
const JUNGLE_FILES = ["js/jungle/dinos.mjs", "js/home-jungle.mjs", "jungle.css"];

async function splash() {
  const html = await read("index.html");
  return html.slice(html.indexOf('<div id="splash"'), html.indexOf('<main id="stage"'));
}

describe("home page dino jungle: on the page", () => {
  it("has the jungle inside the home screen, after the tiles and the parents' link", async () => {
    const s = await splash();
    assert.match(s, /<div id="splash" class="[^"]*\bhas-jungle\b/);
    const jungle = s.indexOf('<div id="jungle" class="jungle"');
    assert.ok(jungle > s.indexOf('class="play-areas"'), "jungle comes after the tiles");
    assert.ok(jungle > s.indexOf('class="splash-about"'), "and after the parents' link");
    assert.match(s, /<div id="jungle" class="jungle" role="group" aria-label="Dinosaur friends"><\/div>/);
  });

  it("loads its own stylesheet and script, and the four tiles are unchanged", async () => {
    const html = await read("index.html");
    assert.match(html, /<link rel="stylesheet" href="jungle\.css\?v=\d+">/);
    assert.match(html, /<script type="module" src="js\/home-jungle\.mjs\?v=\d+"><\/script>/);
    const s = await splash();
    assert.equal([...s.matchAll(/class="play-tile[ "]/g)].length, 4);
  });

  it("talks to nothing on the internet: same page policy, no fetches, no outside addresses", async () => {
    const html = await read("index.html");
    const csp = html.match(/Content-Security-Policy" content="([^"]+)"/)[1];
    assert.equal(
      csp,
      "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; media-src 'self' data: blob:; connect-src 'self' https://formspree.io http://127.0.0.1:8787 http://127.0.0.1:8788; font-src 'self'; object-src 'none'; base-uri 'self'; form-action 'self' https://formspree.io"
    );
    for (const f of JUNGLE_FILES) {
      const src = await read(f);
      assert.doesNotMatch(src, /\bfetch\(|XMLHttpRequest|sendBeacon|WebSocket|https?:\/\//, f);
      assert.doesNotMatch(src, /\burl\(/, `${f}: no pictures loaded from files`);
    }
  });
});

describe("home page dino jungle: the dinosaurs", () => {
  it("has three friends, each with an English and a Hindi name", () => {
    assert.deepEqual(DINO_IDS, ["longneck", "threehorn", "little"]);
    for (const d of DINOS) {
      assert.ok(d.en.length > 3, d.id);
      assert.match(d.hi, /[\u0900-\u097F]/, `${d.id} has a Hindi name in Devanagari`);
      assert.ok(d.size > 0 && d.size <= 1);
      assert.ok(d.lap >= 30, `${d.id} walks slowly (a lap of ${d.lap} s)`);
      assert.ok(d.start >= 0 && d.start < 1 && d.rest >= 0 && d.rest <= 1);
    }
  });

  it("are our own: no film, franchise or famous dinosaur names anywhere", async () => {
    const banned = /jurass?ic|jurasic|t[- ]?rex|tyranno|raptor|velocirap|barney|littlefoot|land before time|dino ?charge|spike\b|yoshi|rexy|blue\b|indominus|park\b/i;
    for (const f of JUNGLE_FILES) assert.doesNotMatch(await read(f), banned, f);
    for (const d of DINOS) assert.doesNotMatch(d.en + " " + d.hi, banned);
  });

  it("are drawn in code, with the same parts, and nothing sharp or scary", () => {
    for (const id of DINO_IDS) {
      const svg = dinoSVG(id);
      assert.match(svg, new RegExp(`^<svg class="dino-art dino-${id}" viewBox="0 0 240 200"`));
      for (const part of ["d-bob", "d-legs-back", "d-tail", "d-body", "d-legs-front", "d-head", "d-eyes", "d-eyes-happy", "d-m-closed", "d-m-open"]) {
        assert.ok(svg.includes(`class="${part}"`), `${id} has ${part}`);
      }
      assert.equal((svg.match(/class="leg leg-a"/g) || []).length, 2, `${id} has two legs in each step`);
      assert.equal((svg.match(/class="leg leg-b"/g) || []).length, 2);
      assert.doesNotMatch(svg, /<image|href=|<text|<script|on[a-z]+=/i, `${id}: shapes only`);
      assert.doesNotMatch(svg, /tooth|teeth|fang|claw|sharp|angry|roar/i, id);
      // Horns, bumps and tails are round shapes: the only straight-edged
      // lines in a dino are the rounded leg capsules (rx) and the curvy paths.
      assert.doesNotMatch(svg, /<polygon|<polyline|<line\b/, `${id}: no pointed polygons`);
      for (const rect of svg.match(/<rect [^>]+>/g) || []) assert.match(rect, /rx="\d+/, `${id}: legs are round capsules`);
    }
    assert.equal(dinoSVG("nobody"), "");
  });

  it("are drawn friendly: every dino smiles, and its open mouth is a round 'aah' with no teeth", () => {
    for (const id of DINO_IDS) {
      const svg = dinoSVG(id);
      const open = svg.slice(svg.indexOf('class="d-m-open"'), svg.indexOf("</g>", svg.indexOf('class="d-m-open"')));
      assert.equal((open.match(/<ellipse /g) || []).length, 2, `${id}: mouth and tongue only`);
      assert.match(svg, /class="d-cheek"/, `${id} has rosy cheeks`);
    }
  });

  it("stand in a jungle of round trees and leafy ferns, also drawn in code", () => {
    for (const k of [0, 1, 2]) assert.match(treeSVG(k), /^<svg class="jungle-tree-art"/);
    assert.match(fernSVG(), /^<svg class="jungle-fern-art"/);
    assert.doesNotMatch(treeSVG(0) + fernSVG(), /<image|href=/);
  });
});

describe("home page dino jungle: sounds and names", () => {
  it("gives each dino a few soft notes, as quiet and round as Meadow Day's", () => {
    for (const id of DINO_IDS) {
      const notes = dinoNotes(id);
      assert.ok(notes.length >= 2, id);
      for (const n of notes) {
        assert.ok(n.gain > 0 && n.gain <= MAX_GAIN, `${id} gain ${n.gain}`);
        assert.ok(n.attack >= MIN_ATTACK, `${id} fades in`);
        assert.ok(SOFT_WAVES.includes(n.wave), `${id} uses a soft wave`);
        for (const f of [n.freq, n.to]) assert.ok(f >= MIN_FREQ && f <= MAX_FREQ, `${id} pitch ${f}`);
      }
      assert.ok(notesLength(notes) < 1, `${id} is short`);
    }
    assert.deepEqual(dinoNotes("nobody"), []);
    // A copy each time, so nothing can change the table.
    dinoNotes("little")[0].gain = 1;
    assert.ok(dinoNotes("little")[0].gain <= MAX_GAIN);
  });

  it("says the name in the family's language from Meadow Day's setting, Hindi first for both", () => {
    assert.deepEqual(nameOrder("hi"), ["hi"]);
    assert.deepEqual(nameOrder("en"), ["en"]);
    assert.deepEqual(nameOrder("both"), ["hi", "en"]);
    assert.deepEqual(nameOrder(undefined), ["hi", "en"]);
    assert.deepEqual(nameLines("longneck", "both"), [
      { lang: "hi", text: "लंबू डायनो" },
      { lang: "en", text: "Long-neck dino" }
    ]);
    assert.deepEqual(nameLines("little", "en"), [{ lang: "en", text: "Little dino" }]);
    assert.deepEqual(nameLines("nobody", "both"), []);
  });

  it("only uses the phone's own built-in voices, never one that works over the internet", () => {
    const voices = [
      { name: "Lekha", lang: "hi-IN", localService: true },
      { name: "Microsoft Swara Online (Natural)", lang: "hi-IN", localService: false },
      { name: "Old voice", lang: "en-IN" }
    ];
    assert.deepEqual(onPhoneVoices(voices).map((v) => v.name), ["Lekha", "Old voice"]);
    assert.deepEqual(onPhoneVoices(null), []);
    const app = readFile(path.join(root, "js/home-jungle.mjs"), "utf8");
    return app.then((src) => {
      assert.match(src, /const voices = onPhoneVoices\(/);
      assert.match(src, /if \(!voice\) continue;/);
    });
  });

  it("starts sound only inside a real tap, and stops talking when a play area is tapped", async () => {
    const src = await read("js/home-jungle.mjs");
    const click = src.slice(src.indexOf("function onClick"), src.indexOf("if (jungle)"));
    assert.match(click, /speak\(btn\)/);
    const down = src.slice(src.indexOf("function onPointerDown"), src.indexOf("function onClick"));
    assert.doesNotMatch(down, /speak\(|ensureAudio|speechSynthesis/, "the touch itself only draws");
    assert.match(src, /tile\.addEventListener\("pointerdown", hush/);
    // Only cancels speech that is going, so a line on iPhone isn't swallowed.
    assert.match(src, /if \(synth\.speaking \|\| synth\.pending\) synth\.cancel\(\);/);
    assert.ok(HAPPY_MS >= 1000 && HAPPY_MS <= 2500);
    assert.ok(NAME_MS >= HAPPY_MS);
  });

  it("shows the name too, so a family without a phone voice still sees it", async () => {
    const src = await read("js/home-jungle.mjs");
    assert.match(src, /class="dino-name" aria-hidden="true"/);
    assert.match(src, /aria-label="\$\{d\.en\}, \$\{d\.hi\}"/, "each dino button is named for screen readers");
  });
});

describe("home page dino jungle: never in the way", () => {
  it("sits behind the tiles at the bottom of the screen and takes no taps except on a dino", async () => {
    const css = await read("jungle.css");
    const jungle = css.slice(css.indexOf("\n.jungle {"), css.indexOf("}", css.indexOf("\n.jungle {")));
    assert.match(jungle, /position: fixed;/);
    assert.match(jungle, /bottom: 0;/);
    assert.match(jungle, /z-index: 0;/);
    assert.match(jungle, /pointer-events: none;/);
    const walk = css.slice(css.indexOf("\n.dino-walk {"), css.indexOf("}", css.indexOf("\n.dino-walk {")));
    assert.match(walk, /pointer-events: none;/);
    const dino = css.slice(css.indexOf("\n.dino {"), css.indexOf("}", css.indexOf("\n.dino {")));
    assert.match(dino, /pointer-events: auto;/);
    const style = await read("style.css");
    const areas = style.slice(style.indexOf("\n.play-areas {"), style.indexOf("}", style.indexOf("\n.play-areas {")));
    assert.match(areas, /z-index: 1;/, "the tiles are above the jungle");
  });

  it("only lifts the tiles on a tall screen; on a short one nothing moves", async () => {
    const css = await read("jungle.css");
    const lift = css.match(/@media \(min-height: (\d+)px\) \{\s*\.splash--home\.has-jungle \{ padding-bottom/);
    assert.ok(lift && Number(lift[1]) >= 700);
    assert.equal((css.match(/padding-bottom/g) || []).length, 1, "the home page's spacing changes only there");
    assert.doesNotMatch(css, /\.play-(areas|tile)|\.home-(ask|promise)|\.splash-about/, "and no tile or line is restyled");
  });

  it("walks with transforms only, and stands still when the phone asks for less motion", async () => {
    const css = await read("jungle.css");
    for (const kf of css.match(/@keyframes [\s\S]*?\n\}/g) || []) {
      assert.doesNotMatch(kf.replace(/transform:/g, ""), /\b(left|top|width|height|margin)\s*:/, kf.slice(0, 30));
    }
    const calm = css.slice(css.indexOf("@media (prefers-reduced-motion: reduce)"));
    assert.match(calm, /\.dino-walk \{ animation: none; transform: translateX\(calc\(\(100% - var\(--dw\)\) \* var\(--rest\)\)\); \}/);
    assert.match(calm, /\.dino-face \{ animation: none;/);
    assert.match(calm, /\.dino-walk\.is-happy \.dino[\s,]/, "no hop either");
  });

  it("the browser check opens the home page on small phones and taps the dinos", async () => {
    const check = await read("tests/browser/page-check.mjs");
    assert.match(check, /width: 360, height: 640/);
    assert.match(check, /width: 740, height: 360/);
    assert.match(check, /async function checkHomeLayout/);
    assert.match(check, /async function tapDino/);
  });
});
