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
  JUNGLE_GAP,
  MIN_JUNGLE,
  designedJungle,
  jungleHeight
} from "../js/jungle/dinos.mjs";
import { notesLength, MAX_GAIN, MIN_ATTACK, SOFT_WAVES, MIN_FREQ, MAX_FREQ } from "../meadow/js/sounds.mjs";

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
    const jungle = s.indexOf('<div id="jungle" class="jungle"');
    assert.ok(jungle > s.indexOf('class="play-areas"'), "jungle comes after the tiles");
    assert.ok(jungle > s.indexOf('class="splash-about"'), "and after the parents' link");
    assert.match(s, /<div id="jungle" class="jungle" role="group" aria-label="Dinosaur and train friends"><\/div>/);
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
    assert.deepEqual(nameLines("threehorn", "hi"), [{ lang: "hi", text: "सींगू डायनो" }]);
    assert.deepEqual(nameLines("nobody", "both"), []);
  });

  it("only uses voices the phone calls its own, and only a Hindi voice for a Hindi name", async () => {
    const voices = [
      { name: "Lekha", lang: "hi-IN", localService: true },
      { name: "Microsoft Swara Online (Natural)", lang: "hi-IN", localService: false },
      { name: "Old voice", lang: "en-IN" },
      { name: "Rishi", lang: "en_IN", localService: true }
    ];
    assert.deepEqual(onPhoneVoices(voices, "en").map((v) => v.name), ["Lekha", "Old voice", "Rishi"]);
    assert.deepEqual(onPhoneVoices(voices, "hi").map((v) => v.name), ["Lekha"]);
    assert.deepEqual(onPhoneVoices(null, "hi"), []);
    const src = await read("js/home-jungle.mjs");
    assert.match(src, /chooseVoice\(onPhoneVoices\(voices, line\.lang\), line\.lang, line\.lang === "hi" \? prefs\.voiceHi : prefs\.voiceEn\)/);
    assert.match(src, /if \(!voice\) continue;/);
    assert.match(src, /addEventListener\?\.\("voiceschanged", refreshVoices\)/, "the voice list is ready before the first tap");
  });

  it("starts sound only inside a real tap, never after the home screen is gone, and hushes for a play area", async () => {
    const src = await read("js/home-jungle.mjs");
    const click = src.slice(src.indexOf("function onClick"), src.indexOf("if (jungle && splash)"));
    assert.match(click, /speak\(btn\)/);
    const down = src.slice(src.indexOf("function onPointerDown"), src.indexOf("function onClick"));
    assert.doesNotMatch(down, /speak\(|ensureAudio|speechSynthesis/, "the touch itself only draws");
    // The name is said straight from the click: no timer that could go off after A to Z starts.
    const speak = src.slice(src.indexOf("function speak("), src.indexOf("function onPointerDown"));
    assert.doesNotMatch(speak, /setTimeout/);
    assert.match(speak, /if \(!jungle\.isConnected\) return;/);
    const say = src.slice(src.indexOf("function say("), src.indexOf("function hush"));
    assert.match(say, /if \(!jungle\.isConnected \|\| !\("speechSynthesis" in window\)\) return;/);
    assert.match(src, /tile\.addEventListener\("pointerdown", hush/);
    // Only cancels speech that is going, so a line on iPhone isn't swallowed.
    assert.match(say, /if \(synth\.speaking \|\| synth\.pending\) synth\.cancel\(\);/);
    // Fast taps don't pile up: one tune per dino at a time.
    assert.match(src, /if \(ctx\.currentTime < \(busyUntil\[id\] \|\| 0\)\) return;/);
    // A tapped dino stands still to smile (the browser check measures this).
    assert.match(src, /hold\(walk, true\);/);
    assert.match(src, /if \(stop\) a\.pause\(\);/);
    // Older iPhones don't know :focus-visible; asking would throw and freeze a dino.
    assert.match(src, /CSS\?\.supports\?\.\("selector\(:focus-visible\)"\)/);
    // The name cloud never reaches up behind the words or the parents' link.
    assert.match(src, /if \(top < ceiling\)/);
    assert.ok(HAPPY_MS >= 1000 && HAPPY_MS <= 2500);
    assert.equal(NAME_MS, HAPPY_MS, "the name never rides off on a walking dino");
  });

  it("shows the name too, so a family without a phone voice still sees it", async () => {
    const src = await read("js/home-jungle.mjs");
    assert.match(src, /<span class="dino-name" data-for="\$\{d\.id\}" aria-hidden="true">/);
    assert.match(src, /<span class="sr-only">\$\{d\.en\}<\/span> <span class="sr-only" lang="hi">\$\{d\.hi\}<\/span>/, "each dino is named for screen readers, the Hindi marked as Hindi");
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

  it("only takes the room under everything else, with a gap, or stays away", () => {
    assert.ok(JUNGLE_GAP >= 16);
    assert.ok(MIN_JUNGLE >= 64, "dinos big enough to tap");
    // A tall phone: the designed size fits.
    assert.equal(jungleHeight(860, 178), Math.floor(designedJungle(860)));
    // Less room: it shrinks to leave the gap.
    assert.equal(jungleHeight(640, 110), 110 - JUNGLE_GAP);
    // No real room (a short phone on its side): not shown.
    assert.equal(jungleHeight(360, 60), 0);
    assert.equal(jungleHeight(360, MIN_JUNGLE + JUNGLE_GAP - 1), 0);
    for (const h of [360, 568, 640, 667, 720, 860, 1024]) {
      for (const room of [0, 40, 90, 150, 400]) {
        const j = jungleHeight(h, room);
        assert.ok(j === 0 || (j >= MIN_JUNGLE && j + JUNGLE_GAP <= room), `${h}/${room} -> ${j}`);
      }
    }
  });

  it("measures the home screen to fit, and never restyles a tile or a line", async () => {
    const src = await read("js/home-jungle.mjs");
    assert.match(src, /jungleHeight\(innerHeight, innerHeight - padTop - \(bottom - top\)\)/);
    assert.match(src, /jungle\.hidden = !h;/);
    assert.match(src, /new ResizeObserver/);
    const css = await read("jungle.css");
    assert.doesNotMatch(css, /\.play-(areas|tile)|\.home-(ask|promise)|\.splash-about|padding-bottom/, "no tile or line is restyled");
    // The tallest dino, mid-hop, fits under the top of the jungle:
    // bottom 9% + height (0.9 * 0.833 of the jungle) * 1.16 for the hop.
    assert.match(css, /--dw: calc\(var\(--jh\) \* 0\.9 \* var\(--size\)\);/);
    assert.ok(0.09 + 0.9 * 0.833 * 1.16 < 1);
    for (const d of DINOS) assert.ok(d.size <= 1);
  });

  it("keeps everything that moves inside the screen's width", async () => {
    const css = await read("jungle.css");
    const clip = css.slice(css.indexOf("\n.jungle-clip {"), css.indexOf("}", css.indexOf("\n.jungle-clip {")));
    assert.match(clip, /overflow: hidden;\s*overflow: clip;/);
    const walk = css.slice(css.indexOf("\n.dino-walk {"), css.indexOf("}", css.indexOf("\n.dino-walk {")));
    assert.match(walk, /width: var\(--dw\);/, "each dino walks in its own small box, not a screen-wide one");
  });

  it("walks with transforms only, and stands still when the phone asks for less motion", async () => {
    const css = await read("jungle.css");
    for (const kf of css.match(/@keyframes [\s\S]*?\n\}/g) || []) {
      assert.doesNotMatch(kf.replace(/transform:/g, ""), /\b(left|top|width|height|margin)\s*:/, kf.slice(0, 30));
    }
    // Nothing inside the SVG is animated: that redraws it every frame and slows taps on a cheap phone.
    assert.doesNotMatch(css, /\.dino-art [^{]*\{[^}]*animation/, "only HTML boxes move");
    assert.match(css, /\.dino-waddle \{[^}]*animation: dino-waddle/);
    const calm = css.slice(css.indexOf("@media (prefers-reduced-motion: reduce)"));
    assert.match(calm, /\.dino-walk \{ animation: none; transform: translateX\(calc\(\(100vw - var\(--dw\)\) \* var\(--rest\)\)\); \}/);
    assert.match(calm, /\.dino-face \{ animation: none;/);
    assert.match(calm, /\.dino-walk\.is-happy \.dino-hop \{ animation: none; \}/, "no hop either");
    assert.match(css, /\.dino-walk\.is-happy \.dino-hop \{ animation: dino-hop/, "the hop is on the picture, so a long press stays on the button");
  });

  it("the browser check opens the home page on small phones and taps the dinos", async () => {
    const check = await read("tests/browser/page-check.mjs");
    assert.match(check, /width: 360, height: 640/);
    assert.match(check, /width: 740, height: 360/);
    assert.match(check, /async function checkHomeLayout/);
    assert.match(check, /async function tapDino/);
    assert.match(check, /async function stillHome/);
    assert.match(check, /reducedMotion: "reduce"/);
    assert.match(check, /comes within reach of/);
  });
});
