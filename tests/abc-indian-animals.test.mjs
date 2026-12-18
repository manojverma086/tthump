/*
 * A to Z with Indian animals (Manoj, Dec 17: "Do A to Z too").
 * The board now shows friends Indian toddlers know, drawn in the
 * Meadow Day style, with Hindi names, and sounds made in code or
 * public-domain clips. Grown-up buttons need a 3-second hold.
 */
import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { readFile, access } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

import { LETTERS, HINDI_LETTER, letterFor, bubbleText, spokenLines } from "../js/abc/letters.mjs";
import { artSVG, ABC_ANIMAL_IDS, ABC_THING_IDS } from "../js/abc/art.mjs";
import { ABC_CALLS, abcCall } from "../js/abc/sounds.mjs";
import {
  MAX_GAIN,
  MIN_ATTACK,
  SOFT_WAVES,
  CALL_MIN_FREQ,
  CALL_MAX_FREQ,
  MAX_CUTOFF,
  MAX_CALL_SECONDS,
  ANIMAL_CALLS,
  callLength
} from "../meadow/js/sounds.mjs";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const read = (f) => readFile(path.join(root, f), "utf8");
const DEVANAGARI = /[\u0900-\u097F]/;
const EMOJI = /\p{Extended_Pictographic}/u;

describe("A to Z: the letters", () => {
  it("has one friend for each letter, A to Z in order", () => {
    assert.deepEqual(LETTERS.map((l) => l.letter).join(""), "ABCDEFGHIJKLMNOPQRSTUVWXYZ");
    assert.equal(new Set(LETTERS.map((l) => l.id)).size, 26);
  });

  it("starts each English name with its letter and gives a Hindi name in Devanagari", () => {
    for (const l of LETTERS) {
      assert.equal(l.en[0].toUpperCase(), l.letter, l.id);
      assert.match(l.hi, DEVANAGARI, l.id);
      assert.match(l.enHi, DEVANAGARI, l.id);
      assert.match(HINDI_LETTER[l.letter], DEVANAGARI, l.letter);
    }
  });

  it("uses everyday Indian animals, not the old faraway ones", () => {
    const names = LETTERS.map((l) => l.en).join(" ");
    for (const gone of ["Alligator", "Iguana", "Narwhal", "Quokka", "Unicorn", "Vampire", "X-ray", "Koala", "Walrus", "Penguin", "Jellyfish"]) {
      assert.ok(!names.includes(gone), gone);
    }
    for (const want of ["Cow", "Dog", "Elephant", "Hen", "Monkey", "Parrot", "Tiger", "Buffalo", "Goat"]) {
      assert.ok(names.includes(want), want);
    }
    assert.equal(letterFor("c").hi, "गाय");
    assert.equal(letterFor("E").hi, "हाथी");
    assert.ok(!letterFor("?"));
  });

  it("writes the bubble and the spoken lines in each language mode", () => {
    const cow = letterFor("C");
    assert.equal(bubbleText(cow), "C is for Cow!");
    assert.deepEqual(spokenLines(cow, "en"), [{ key: "abc:cow:en", lang: "en", text: "C for Cow!" }]);
    assert.deepEqual(spokenLines(cow, "hi").map((l) => l.lang), ["hi"]);
    assert.match(spokenLines(cow, "hi")[0].text, /गाय/);
    assert.deepEqual(spokenLines(cow, "both"), [{ key: "abc:cow:en", lang: "en", text: "C for Cow!" }, { key: "abc:cow:hiname", lang: "hi", text: "गाय!" }]);
    for (const l of LETTERS) assert.ok(spokenLines(l, "both").length >= 1, l.id);
  });
});

describe("A to Z: the pictures", () => {
  it("draws every friend as a Meadow Day style SVG, with no emoji", () => {
    for (const l of LETTERS) {
      const svg = artSVG(l.art);
      assert.match(svg, /^\s*<svg /, l.id);
      assert.ok(svg.length > 300, `${l.id} has a real drawing`);
      assert.ok(!EMOJI.test(svg), `${l.id} has no emoji`);
      assert.match(svg, /class="[^"]*\bch\b/, `${l.id} breathes and blinks with Meadow Day's CSS`);
      assert.match(svg, /class="bob"/, l.id);
    }
    assert.match(artSVG({ abc: "flower" }), /<svg /);
    assert.equal(artSVG(null), "");
  });

  it("gives every new drawing eyes that blink", () => {
    for (const id of [...ABC_ANIMAL_IDS, ...ABC_THING_IDS]) {
      assert.match(artSVG({ abc: id }), /class="eyes( part)?"/, id);
    }
  });

  it("only blinks the eyes of the chicks in the nest, not the whole chicks", () => {
    const nest = artSVG({ abc: "nest" });
    const eyes = nest.slice(nest.indexOf('class="eyes'));
    const group = eyes.slice(0, eyes.indexOf("</g>"));
    assert.ok(!/ellipse[^>]*rx="(1[5-9]|[2-9]\d)/.test(group), "no chick bodies inside the eyes group");
  });
});

describe("A to Z: the sounds", () => {
  const codeCalls = LETTERS.filter((l) => !l.sound.clip).map((l) => [l.id, l.sound.abc ? abcCall(l.sound.abc) : ANIMAL_CALLS[l.sound.meadow].syllables]);

  it("gives every letter a sound: a code-made call or a public-domain clip", async () => {
    for (const l of LETTERS) {
      const s = l.sound;
      assert.ok(s.clip || s.abc || s.meadow, l.id);
      if (s.abc) assert.ok(ABC_CALLS[s.abc], `${l.id} call exists`);
      if (s.meadow) assert.ok(ANIMAL_CALLS[s.meadow], `${l.id} Meadow call exists`);
      if (s.clip) {
        assert.match(s.clip, /^meadow\/audio\/animals\/(cow|hen|parrot|crow)\.mp3$/, `${l.id} uses a CC0 BigSoundBank clip`);
        await access(path.join(root, s.clip));
      }
    }
  });

  it("keeps calls quiet, click-free, short and in a friendly range, like Meadow Day", () => {
    for (const [id, notes] of codeCalls) {
      assert.ok(notes.length >= 1, id);
      assert.ok(callLength(notes) <= MAX_CALL_SECONDS, `${id} is short`);
      notes.forEach((s, i) => {
        const tag = `${id}[${i}]`;
        assert.ok(s.gain > 0 && s.gain <= MAX_GAIN, `${tag} gain ${s.gain}`);
        assert.ok(s.attack >= MIN_ATTACK && s.attack < s.dur, `${tag} fades in`);
        assert.ok(s.start >= 0, tag);
        if (s.noise) {
          assert.ok(s.cutoff && s.gain <= 0.06, `${tag} noise stays soft and filtered`);
        } else {
          assert.ok([...SOFT_WAVES, "sawtooth"].includes(s.wave), `${tag} wave ${s.wave}`);
          if (!SOFT_WAVES.includes(s.wave)) assert.ok(s.cutoff, `${tag}: a sawtooth must be filtered`);
          for (const [t, f] of s.pitch) {
            assert.ok(t >= 0 && t <= 1, tag);
            assert.ok(f >= CALL_MIN_FREQ && f <= CALL_MAX_FREQ, `${tag} pitch ${f}`);
          }
        }
        for (const [, c] of s.cutoff || []) assert.ok(c <= MAX_CUTOFF, `${tag} cutoff ${c}`);
        if (s.q) assert.ok(s.q <= 6, `${tag} resonance stays gentle`);
        if (s.wobble) assert.ok(s.wobble.depth <= 0.05, `${tag} wobble is small`);
      });
    }
  });

  it("makes the code-made calls sound different from each other", () => {
    const shapes = new Set(codeCalls.map(([, n]) => JSON.stringify(n)));
    assert.equal(shapes.size, codeCalls.length);
  });

  it("no longer plays the old Pixabay clips on the board", async () => {
    const [src, board] = await Promise.all([read("script.js"), read("js/abc/board.mjs")]);
    assert.ok(!/sounds\/[a-z]-/.test(src), "script.js");
    assert.ok(!/sounds\/[a-z]-/.test(board), "board.mjs");
    assert.ok(!/pixabay/i.test(src));
    for (const gone of ["a-alligator", "i-iguana", "n-narwhal", "q-quokka", "u-unicorn", "v-bat", "x-fish"]) {
      await assert.rejects(access(path.join(root, `sounds/${gone}.mp3`)), gone);
    }
    // Meadow Day still uses these four.
    for (const kept of ["d-dog", "c-cat", "m-monkey", "e-elephant"]) await access(path.join(root, `sounds/${kept}.mp3`));
  });
});

describe("A to Z: the page", () => {
  it("shows a picture holder and the names, not an emoji", async () => {
    const html = await read("index.html");
    assert.match(html, /<span id="animalArt" class="animal-art"/);
    assert.ok(!/id="animalEmoji"/.test(html));
    assert.ok(Number(html.match(/script\.js\?v=(\d+)/)[1]) >= 13);
    assert.ok(Number(html.match(/style\.css\?v=(\d+)/)[1]) >= 14);
  });

  it("loads the board from this site only", async () => {
    const src = await read("script.js");
    assert.match(src, /import\("\.\/js\/abc\/board\.mjs\?v=\d+"\)/);
    for (const f of ["js/abc/board.mjs", "js/abc/art.mjs", "js/abc/letters.mjs", "js/abc/sounds.mjs"]) {
      const code = await read(f);
      assert.ok(!/https?:\/\//.test(code.replace(/\/\*[\s\S]*?\*\//g, "")), `${f} calls no outside site`);
    }
  });

  it("speaks in the family's Meadow Day language", async () => {
    const board = await read("js/abc/board.mjs");
    assert.match(board, /"meadowDay\.settings"/);
    assert.match(board, /chooseVoice\(/);
    assert.match(board, /speechSynthesis\.cancel\(\)/);
  });

  it("goes home only after a grown-up's 3-second hold", async () => {
    const [html, src] = await Promise.all([read("index.html"), read("script.js")]);
    assert.match(html, /<a id="homeBtn" class="parent-pill hold-pill" href="\.\/" aria-label="Home: grown-ups press and hold for 3 seconds">/);
    assert.match(html, /<span id="homeHint" class="pill-hint[^"]*" role="status" hidden>/);
    assert.match(src, /const HOME_HOLD_MS = 3000;/);
    assert.match(src, /homeBtn\.addEventListener\("pointerdown", beginHomeHold\)/);
    assert.match(src, /homeBtn\.addEventListener\("click", \(e\) => e\.preventDefault\(\)\)/);
  });

  it("keeps the home page's A to Z tile", async () => {
    const html = await read("index.html");
    assert.match(html, /<button id="startBtn"[^>]*>[\s\S]*?A to Z animal sounds/);
  });
});
