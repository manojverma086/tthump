/*
 * A to Z comes alive (CEO build-run ticket, Dec 20, 2026).
 *  - Every tap, the friend does one of four moves (hop, spin, wiggle,
 *    squish), never the same move twice in a row, so repeat taps look new.
 *  - After its sound and its name (the family's take, the Bulbul clip,
 *    else the phone's voice), the friend says a short friendly line in
 *    Hindi or English, e.g. "हाथी! नमस्ते!" / "Elephant says hello!", in the
 *    phone's own voice only: no new clips, no key, nothing sent anywhere.
 *  - It never talks over another voice, stops with everything else, and
 *    with "reduce motion" the moves are off.
 *  - The move starts in the tap's one layout, so taps stay fast.
 */
import { describe, it, before } from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

import {
  MOVES, MOVE_CLASSES, moveFor, FUN_LINES, MAX_LINE_CHARS, friendLines, friendLine,
  lineLanguage, onPhoneVoices, hasHindiVoice, pickFriendVoice, lineTimeoutMs
} from "../js/abc/alive.mjs";
import { LETTERS, letterFor } from "../js/abc/letters.mjs";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const read = (f) => readFile(path.join(root, f), "utf8");
const DEVANAGARI = /[\u0900-\u097F]/;
const EMOJI = /\p{Extended_Pictographic}/u;
const between = (src, from, to) => {
  const a = src.indexOf(from);
  assert.ok(a >= 0, from);
  const b = src.indexOf(to, a + from.length);
  return src.slice(a, b < 0 ? undefined : b);
};

describe("A to Z comes alive: moves", () => {
  it("has at least three different moves, and never the same one twice in a row", () => {
    assert.ok(new Set(MOVES).size >= 3);
    for (let i = 0; i < 40; i++) assert.notEqual(moveFor(i), moveFor(i + 1), `tap ${i}`);
    assert.equal(moveFor(-3), MOVES[0]);
    assert.equal(moveFor("x"), MOVES[0]);
    assert.deepEqual(MOVE_CLASSES, MOVES.map((m) => `abc-move-${m}`));
  });

  it("draws every move in style.css, transform only, and turns them off with reduce motion", async () => {
    const css = await read("style.css");
    for (const cls of MOVE_CLASSES) {
      const rule = css.match(new RegExp(`\\.animal-art\\.${cls}\\s*\\{\\s*animation:\\s*(\\w+)`));
      assert.ok(rule, cls);
      const frames = between(css, `@keyframes ${rule[1]} {`, "\n}\n");
      assert.doesNotMatch(frames.replace(/transform/g, ""), /\b(left|top|width|height|margin)\s*:/, cls);
    }
    const reduce = css.slice(css.indexOf("A to Z comes alive"));
    const block = between(reduce, "@media (prefers-reduced-motion: reduce)", "}\n}");
    for (const cls of MOVE_CLASSES) assert.ok(block.includes(`.animal-art.${cls}`), cls);
    assert.match(block, /animation:\s*none/);
  });

  it("starts the move in the tap's one layout, with the old move taken off first", async () => {
    const js = await read("script.js");
    const body = between(js, "function showAnimal(", "\n  }\n");
    assert.doesNotMatch(body, /offsetWidth/);
    assert.match(body, /animalArt\.classList\.remove\(\.\.\.board\.MOVE_CLASSES\)/);
    assert.match(body, /pairs\.push\(\[animalArt, board\.nextMove\(\)\]\)/);
    // The move goes in with the hop, before replayAnimations does its one layout.
    assert.ok(body.indexOf("board.nextMove()") < body.indexOf("replayAnimations(pairs)"));
  });

  it("ships the new files: page, script and board versions bumped", async () => {
    const html = await read("index.html");
    assert.ok(+html.match(/style\.css\?v=(\d+)/)[1] >= 21);
    assert.ok(+html.match(/script\.js\?v=(\d+)/)[1] >= 21);
    assert.ok(+(await read("script.js")).match(/abc\/board\.mjs\?v=(\d+)/)[1] >= 6);
    assert.ok(+html.match(/style\.css\?v=(\d+)/)[1] >= 22);
    assert.ok(+(await read("script.js")).match(/abc\/board\.mjs\?v=(\d+)/)[1] >= 7);
    assert.match(await read("js/abc/board.mjs"), /\.\/alive\.mjs\?v=2/);
  });
});

describe("A to Z comes alive: friendly lines", () => {
  it("gives every friend three short lines, each in Hindi and English", () => {
    for (const item of LETTERS) {
      assert.ok(FUN_LINES[item.id], item.id);
      const lines = friendLines(item);
      assert.equal(lines.length, 3, item.id);
      for (const l of lines) {
        assert.match(l.hi, DEVANAGARI, item.id);
        assert.doesNotMatch(l.en, DEVANAGARI, item.id);
        for (const t of [l.hi, l.en]) {
          assert.ok(t.length <= MAX_LINE_CHARS, `${item.id}: ${t}`);
          assert.doesNotMatch(t, EMOJI, t);
          assert.doesNotMatch(t, /https?:|www\.|\.com/i, t);
        }
      }
    }
    assert.equal(Object.keys(FUN_LINES).length, LETTERS.length);
  });

  it("says hello by name, like the ticket: हाथी! / Elephant says hello!", () => {
    const e = letterFor("E");
    assert.deepEqual(friendLine(e, 0), { hi: "हाथी! नमस्ते!", en: "Elephant says hello!" });
    assert.deepEqual(friendLine(e, 1), FUN_LINES.elephant);
    assert.deepEqual(friendLine(e, 3), friendLine(e, 0));
    assert.equal(friendLine(letterFor("I"), 2).en, "Yummy ice cream!");
    assert.equal(friendLine(letterFor("V"), 2).en, "Wave to the van!");
    assert.equal(friendLine(null, 0), null);
  });

  it("says the Hindi name the right way before को (review, Dec 20)", () => {
    const wave = (L) => friendLine(letterFor(L), 2).hi;
    assert.equal(wave("D"), "कुत्ते को हाथ हिलाओ!");
    assert.equal(wave("P"), "तोते को हाथ हिलाओ!");
    assert.equal(wave("E"), "हाथी को हाथ हिलाओ!");
    for (const item of LETTERS) assert.doesNotMatch(wave(item.letter), /(कुत्ता|तोता|घोंसला|छाता) को/, item.id);
  });

  it("gives things you don't wave to a line of their own (review, Dec 20)", () => {
    for (const id of ["icecream", "jalebi", "yogurt", "watermelon", "quilt", "umbrella", "xylophone", "nest"]) {
      const item = LETTERS.find((l) => l.id === id);
      assert.doesNotMatch(friendLine(item, 2).en, /^Wave to/, id);
      assert.doesNotMatch(friendLine(item, 2).hi, /हाथ हिलाओ/, id);
    }
  });

  it("moves the mouth only when a voice really says the line", async () => {
    const board = await read("js/abc/board.mjs");
    const line = between(board, "function sayFriendLine(", "\n}\n");
    assert.ok(line.indexOf('setState(holder, "is-talk"') > line.indexOf("if (!v) return resolve()"));
    const after = between(board, "Then the friend's own short line", "\n}\n");
    assert.doesNotMatch(after.replace(/sayFriendLine[^;]*;/, ""), /is-talk/);
  });

  it("spins round its middle, so it never flips down over the keys", async () => {
    assert.match(await read("style.css"), /\.abc-move-spin\s*\{[^}]*transform-origin:\s*50% 50%/);
  });

  it("follows the family's language pick, taking turns for both", () => {
    assert.equal(lineLanguage("hi", 1), "hi");
    assert.equal(lineLanguage("en", 0), "en");
    assert.deepEqual([0, 1, 2, 3].map((n) => lineLanguage("both", n)), ["hi", "en", "hi", "en"]);
    // A phone with no Hindi voice says it in English, never Hindi in an English voice.
    assert.equal(lineLanguage("hi", 0, false), "en");
    assert.equal(lineLanguage("both", 0, false), "en");
  });

  it("only uses the phone's own voices, never an online one", () => {
    const online = { name: "Google हिन्दी", lang: "hi-IN", localService: false, voiceURI: "g-hi" };
    const lekha = { name: "Lekha", lang: "hi-IN", localService: true, voiceURI: "lekha" };
    const us = { name: "Samantha", lang: "en-US", localService: true, voiceURI: "sam" };
    const rishi = { name: "Rishi", lang: "en_IN", localService: true, voiceURI: "rishi" };
    assert.deepEqual(onPhoneVoices([online, lekha, null]), [lekha]);
    assert.equal(hasHindiVoice([online, us]), false);
    assert.equal(hasHindiVoice([online, lekha]), true);
    assert.equal(pickFriendVoice([online, lekha], "hi"), lekha);
    assert.equal(pickFriendVoice([online], "hi"), null);
    assert.equal(pickFriendVoice([us, rishi], "en"), rishi, "Indian English first");
    assert.equal(pickFriendVoice([us, rishi], "en", "sam"), us, "the family's pick");
    assert.equal(pickFriendVoice([online, lekha], "hi", "g-hi"), lekha, "an online pick is passed over");
    assert.equal(pickFriendVoice([lekha], "en", "lekha"), null, "a Hindi pick doesn't read English");
    assert.ok(lineTimeoutMs("Elephant says hello!") > 1200);
  });

  it("adds no clips, no key and nothing that talks to the internet", async () => {
    const alive = await read("js/abc/alive.mjs");
    assert.doesNotMatch(alive, /fetch\(|XMLHttpRequest|WebSocket|sendBeacon|https?:\/\/|\.mp3|api[_-]?key/i);
    const board = await read("js/abc/board.mjs");
    const line = between(board, "function sayFriendLine(", "\n}\n");
    assert.doesNotMatch(line, /fetch\(|https?:/);
    assert.match(line, /pickFriendVoice\(/);
  });
});

/* ---------------- a tap, played in a pretend phone ---------------- */

const said = [];
let speaking = false;
let voiceList = [];
let onVoices = null;
class Utterance {
  constructor(text) { this.text = text; }
}
const synth = {
  getVoices: () => voiceList,
  addEventListener: (type, fn) => { if (type === "voiceschanged") onVoices = fn; },
  get speaking() { return speaking; },
  pending: false,
  speak(u) {
    said.push({ text: u.text, lang: u.lang, voice: u.voice && u.voice.name });
    setTimeout(() => u.onend && u.onend(), 5);
  },
  cancel() { said.push({ cancel: true }); }
};
const param = () => ({ value: 0, setValueAtTime() {}, linearRampToValueAtTime() {}, exponentialRampToValueAtTime() {} });
const node = () => ({ connect() {}, start() {}, stop() {}, frequency: param(), gain: param(), Q: param(), type: "" });
const ctx = {
  state: "running",
  currentTime: 0,
  sampleRate: 8000,
  createOscillator: node,
  createGain: node,
  createBiquadFilter: node,
  createBufferSource: node,
  createBuffer: (ch, len) => ({ getChannelData: () => new Float32Array(len) })
};
const holder = { classList: { add() {}, remove() {} }, dataset: {}, offsetWidth: 1 };
const setVoices = (list) => { voiceList = list; onVoices && onVoices(); };
const LEKHA = { name: "Lekha", lang: "hi-IN", localService: true };
const RISHI = { name: "Rishi", lang: "en-IN", localService: true };
const GOOGLE_HI = { name: "Google हिन्दी", lang: "hi-IN", localService: false };
const words = () => said.filter((s) => s.text).map((s) => s.text);

describe("A to Z comes alive: a tap on the phone", () => {
  let board;
  before(async () => {
    const store = new Map();
    globalThis.window = globalThis;
    globalThis.speechSynthesis = synth;
    globalThis.SpeechSynthesisUtterance = Utterance;
    globalThis.localStorage = { getItem: (k) => store.get(k) ?? null, setItem: (k, v) => store.set(k, String(v)) };
    globalThis.document = globalThis.document || { hidden: false };
    globalThis.__abcStore = store;
    board = await import("../js/abc/board.mjs");
  });

  it("says the name first, then the friend's own line, one voice at a time", async () => {
    setVoices([GOOGLE_HI, LEKHA, RISHI]);
    said.length = 0;
    await board.play("E", { ctx, master: node(), muted: false, holder });
    const w = words();
    assert.deepEqual(w, ["E for Elephant!", "हाथी!", "हाथी! नमस्ते!"]);
    const last = said.filter((s) => s.text).at(-1);
    assert.equal(last.voice, "Lekha", "the phone's own Hindi voice, not the online one");
  });

  it("says a new line, in the other language, on the next tap", async () => {
    said.length = 0;
    await board.play("E", { ctx, master: node(), muted: false, holder });
    assert.equal(words().at(-1), "Trunk up high!");
    assert.equal(said.filter((s) => s.text).at(-1).voice, "Rishi");
  });

  it("uses English on a phone with no Hindi voice of its own", async () => {
    setVoices([GOOGLE_HI, RISHI]);
    said.length = 0;
    await board.play("C", { ctx, master: node(), muted: false, holder: null }).catch(() => {});
    // Cow's sound is a clip that can't load here; the name and the line still come.
    assert.equal(words().at(-1), "Cow says hello!");
  });

  it("stays quiet with no voice on the phone, and when muted", async () => {
    setVoices([GOOGLE_HI]);
    said.length = 0;
    await board.play("D", { ctx, master: node(), muted: false, holder });
    assert.ok(!words().some((t) => /hello|नमस्ते/.test(t)), words().join(" | "));
    setVoices([LEKHA, RISHI]);
    said.length = 0;
    await board.play("D", { ctx, master: node(), muted: true, holder });
    assert.deepEqual(words(), []);
  });

  it("never talks over a voice that is still going", async () => {
    setVoices([LEKHA, RISHI]);
    __abcStore.set("meadowDay.settings", JSON.stringify({ lang: "en" }));
    said.length = 0;
    const orig = synth.speak;
    synth.speak = (u) => { orig.call(synth, u); speaking = true; }; // the name never finishes
    await board.play("G", { ctx, master: node(), muted: false, holder });
    synth.speak = orig;
    speaking = false;
    assert.deepEqual(words(), ["G for Goat!"]);
  });

  it("a new tap, the grown-ups' panel or mute stops the line before it starts", async () => {
    __abcStore.set("meadowDay.settings", JSON.stringify({ lang: "hi" }));
    said.length = 0;
    const going = board.play("M", { ctx, master: node(), muted: false, holder });
    setTimeout(() => board.stop(), 300); // during the monkey's call
    await going;
    assert.deepEqual(words(), []);
    assert.ok(said.some((s) => s.cancel));
  });

  it("hands script.js a new move class every tap", () => {
    const a = board.nextMove();
    const b = board.nextMove();
    assert.ok(MOVE_CLASSES.includes(a) && MOVE_CLASSES.includes(b));
    assert.notEqual(a, b);
    assert.deepEqual(board.MOVE_CLASSES, MOVE_CLASSES);
  });
});
