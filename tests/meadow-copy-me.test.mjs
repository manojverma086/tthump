/*
 * Copy me moves (Dec 16, 2026): now and then a found friend does its big
 * move and asks everyone to copy it ("Stomp like the elephant!"). The game
 * waits while they move, then the friend cheers. It never checks or judges.
 */
import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { ANIMALS, COPY_MOVES, HINDI_SPEECH, recordableKeys } from "../meadow/js/data.mjs";
import {
  copyDue,
  copyMoveFor,
  copyPrompt,
  speechText,
  surpriseFor,
  COPY_MIN_GAP,
  COPY_MAX_GAP,
  COPY_FIRST_FIND,
  COPY_MS
} from "../meadow/js/logic.mjs";
import { meadowVoiceLines } from "../scripts/meadow-voice-lines.mjs";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const read = (f) => readFile(path.join(root, f), "utf8");
const between = (src, from, to) => src.slice(src.indexOf(from), src.indexOf(to, src.indexOf(from)));

function seeded(seed) {
  let x = seed >>> 0;
  return () => {
    x = (x * 1664525 + 1013904223) >>> 0;
    return x / 2 ** 32;
  };
}

describe("copy me lines", () => {
  it("has one move and one invitation per animal, in both languages", () => {
    for (const a of ANIMALS) {
      const c = COPY_MOVES[a.id];
      assert.ok(c && c.move && c.hi && c.en, a.id);
      assert.ok(/[ऀ-ॿ]/.test(HINDI_SPEECH.copy[a.id]), a.id);
      assert.match(c.en, / like the /);
      assert.equal(speechText("copy", a.id, "en"), c.en);
      assert.equal(speechText("copy", a.id, "hi"), HINDI_SPEECH.copy[a.id]);
      assert.equal(copyMoveFor(a.id), c.move);
    }
    assert.equal(copyMoveFor("lion"), null);
  });

  it("can be recorded by the family and by the narrator script", () => {
    const keys = recordableKeys();
    const script = meadowVoiceLines().map((l) => l.key);
    for (const a of ANIMALS) {
      for (const l of ["hi", "en"]) {
        assert.ok(keys.includes(`copy:${a.id}:${l}`));
        assert.ok(script.includes(`copy:${a.id}:${l}`));
      }
    }
  });

  it("gives the grown-up a line to join in", () => {
    assert.deepEqual(copyPrompt("hi").map((l) => l.lang), ["hi"]);
    assert.deepEqual(copyPrompt("en").map((l) => l.lang), ["en"]);
    for (const l of copyPrompt("both")) assert.ok(l.text.length > 0);
  });
});

describe("when a copy-me happens", () => {
  it("never on the very first find, and never with a surprise", () => {
    assert.equal(copyDue(1, 0, false, () => 0), false);
    assert.equal(copyDue(COPY_FIRST_FIND, 0, true, () => 0), false);
  });

  it("is spaced out, and comes for sure after a while", () => {
    const last = 10;
    assert.equal(copyDue(last + COPY_MIN_GAP - 1, last, false, () => 0), false);
    assert.equal(copyDue(last + COPY_MAX_GAP, last, false, () => 0.99), true);
  });

  it("meets every child soon in a real run, and never back to back", () => {
    for (let seed = 1; seed < 50; seed++) {
      const rng = seeded(seed);
      let lastCopy = 0, lastSurpriseFind = 0, lastSurprise = null, count = 0;
      for (let finds = 1; finds <= 20; finds++) {
        const s = surpriseFor(finds, lastSurpriseFind, lastSurprise, rng);
        if (s) { lastSurpriseFind = finds; lastSurprise = s; }
        if (copyDue(finds, lastCopy, Boolean(s), rng)) {
          if (lastCopy) assert.ok(finds - lastCopy >= COPY_MIN_GAP);
          lastCopy = finds;
          count++;
        }
      }
      assert.ok(count >= 2, `seed ${seed}: ${count}`);
    }
  });

  it("waits a few seconds, not long", () => {
    assert.ok(COPY_MS >= 3000 && COPY_MS <= 6000);
  });
});

describe("copy me in the game", () => {
  it("follows a find, cheers whatever the child did, and checks nothing", async () => {
    const app = await read("meadow/js/app.mjs");
    const section = between(app, "/* ---------------- copy me moves", "/* ---------------- feed the friends");
    assert.match(app, /copyDue\(peek\.finds, peek\.lastCopyFind, Boolean\(surprise\)\)/);
    assert.match(section, /copyLines\(a, turnLangs\(\)\)/);
    assert.match(section, /phraseLines\("praise"/);
    assert.doesNotMatch(section, /getUserMedia|DeviceMotion|camera|fetch\(|localStorage/);
  });

  it("has a move drawn for every animal", async () => {
    const css = await read("meadow/characters.css");
    for (const m of new Set(Object.values(COPY_MOVES).map((c) => c.move))) {
      assert.match(css, new RegExp(`\\.copy-${m} \\.ch`), m);
    }
  });
});
