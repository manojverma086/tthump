/*
 * Fixes from the Dec 16, 2026 toddler playtest of Meadow Day:
 *  1. a found friend stays to play while the child keeps tapping it,
 *  2. one stray tap on the speaker button no longer mutes the game,
 *  3. the recorded animal calls play at an even loudness.
 */
import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { execFile } from "node:child_process";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { promisify } from "node:util";
import { ANIMALS } from "../meadow/js/data.mjs";
import {
  friendLeavesAt,
  FRIEND_MIN_STAY_MS,
  FRIEND_CALM_MS,
  FRIEND_DUCK_MS,
  MUTE_HOLD_MS,
  GATE_HOLD_MS,
  gateProgress
} from "../meadow/js/logic.mjs";
import {
  soundingLevel,
  clipLevelGain,
  CLIP_TARGET_LEVEL,
  CLIP_MAX_BOOST,
  CLIP_PEAK_LIMIT,
  CLIP_MOODS
} from "../meadow/js/sounds.mjs";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const run = promisify(execFile);
const app = () => readFile(path.join(root, "meadow/js/app.mjs"), "utf8");
const db = (x) => 20 * Math.log10(x);
const ffmpeg = await run("ffmpeg", ["-version"]).then(() => true, () => false);

describe("a found friend stays to play", () => {
  it("stays a good while after it is found", () => {
    assert.ok(FRIEND_MIN_STAY_MS >= 4000);
    assert.equal(friendLeavesAt(1000, 1000), 1000 + Math.max(FRIEND_MIN_STAY_MS, FRIEND_CALM_MS));
  });

  it("stays longer with every tap, and a tap never sends it away sooner", () => {
    const found = 0;
    let leave = friendLeavesAt(found, found);
    for (let tap = 500; tap <= 60000; tap += 1500) {
      const next = friendLeavesAt(found, tap);
      assert.ok(next >= leave, `tap at ${tap} moved the leave earlier`);
      assert.ok(next >= tap + FRIEND_CALM_MS, `leaves only after a calm pause from the tap at ${tap}`);
      leave = next;
    }
  });

  it("moves on gently: a calm pause of a few seconds, then a slow duck", () => {
    assert.ok(FRIEND_CALM_MS >= 3000 && FRIEND_CALM_MS <= 6000);
    assert.ok(FRIEND_DUCK_MS >= 400 && FRIEND_DUCK_MS <= 1200);
  });

  it("ignores a bad last-tap time", () => {
    assert.equal(friendLeavesAt(0, undefined), friendLeavesAt(0, 0));
    assert.equal(friendLeavesAt(0, NaN), friendLeavesAt(0, 0));
    assert.equal(friendLeavesAt(5000, 0), friendLeavesAt(5000, 5000));
  });

  it("each tap on a found friend replans its leaving instead of hurrying it", async () => {
    const src = await app();
    const fn = src.slice(src.indexOf("async function tapSpot("), src.indexOf("function flutter("));
    const again = fn.slice(fn.indexOf("if (peek.revealed) {"), fn.indexOf("if (isBusy(peek)) return;"));
    assert.match(again, /peek\.lastTapAt = Date\.now\(\)/);
    assert.match(again, /planLeave\(\)/);
    assert.doesNotMatch(again, /hideNextAnimal/);
    // The find itself no longer runs a fixed countdown to the next animal.
    assert.doesNotMatch(fn, /setTimeout\(/);
    assert.match(src, /friendLeavesAt\(peek\.foundAt, peek\.lastTapAt\)/);
  });

  it("waits for the friend to finish talking, but never for good", async () => {
    const src = await app();
    const fn = src.slice(src.indexOf("function friendLeaves("), src.indexOf("async function tapSpot("));
    assert.match(fn, /peek\.talking && Date\.now\(\) - peek\.lastTapAt < TURN_MAX_MS/);
    assert.match(fn, /classList\.add\("leaving"\)/);
  });
});

describe("mute needs a grown-up's press and hold", () => {
  it("holds long enough to beat a stray tap, short enough for a parent", () => {
    assert.ok(MUTE_HOLD_MS >= 1500 && MUTE_HOLD_MS <= GATE_HOLD_MS);
    assert.equal(gateProgress(300, MUTE_HOLD_MS) < 1, true);
    assert.equal(gateProgress(MUTE_HOLD_MS, MUTE_HOLD_MS), 1);
  });

  it("has no one-tap mute left", async () => {
    const src = await app();
    assert.doesNotMatch(src, /\$\("muteBtn"\)\.addEventListener\("click"/);
    assert.match(src, /holdGate\(\$\("muteBtn"\), [\s\S]*?, MUTE_HOLD_MS, showMuteHint\)/);
  });

  it("shows a hold ring and a small hint, and keeps its icon apart from the ring", async () => {
    const html = await readFile(path.join(root, "meadow/index.html"), "utf8");
    const btn = html.slice(html.indexOf('<button id="muteBtn"'), html.indexOf("</button>", html.indexOf('<button id="muteBtn"')));
    assert.match(btn, /class="gate-ring"/);
    assert.match(btn, /id="muteIcon"/);
    assert.match(btn, /press and hold/);
    assert.match(html, /id="muteHint"[^>]*hidden/);
    const src = await app();
    assert.match(src, /\$\("muteIcon"\)\.textContent = muted/);
  });
});

/* ---------------- even loudness ---------------- */

function sine(amp, sec, rate = 48000, padSec = 0) {
  const pad = Math.round(padSec * rate);
  const n = Math.round(sec * rate);
  const out = new Float32Array(pad + n + pad);
  for (let i = 0; i < n; i++) out[pad + i] = amp * Math.sin((2 * Math.PI * 300 * i) / rate);
  return out;
}

describe("recorded calls play at an even loudness", () => {
  it("measures only the part that sounds, not the silence around it", () => {
    const bare = soundingLevel(sine(0.5, 0.6), 48000).level;
    const padded = soundingLevel(sine(0.5, 0.6, 48000, 0.6), 48000).level;
    assert.ok(Math.abs(db(bare) - db(padded)) < 0.5, `${bare} vs ${padded}`);
    assert.ok(Math.abs(bare - 0.5 / Math.SQRT2) < 0.01);
  });

  it("turns loud and soft clips to the same level", () => {
    for (const amp of [0.12, 0.2, 0.5, 0.95]) {
      const s = sine(amp, 1);
      const out = soundingLevel(s, 48000).level * clipLevelGain(s, 48000);
      assert.ok(Math.abs(db(out) - db(CLIP_TARGET_LEVEL)) < 0.5, `amp ${amp}: ${db(out).toFixed(1)} dB`);
    }
  });

  it("never boosts hiss into a roar or pushes a clip past full scale", () => {
    const whisper = sine(0.005, 1);
    assert.equal(clipLevelGain(whisper, 48000), CLIP_MAX_BOOST);
    const spiky = sine(0.12, 1);
    spiky[100] = 0.99;
    assert.ok(0.99 * clipLevelGain(spiky, 48000) <= CLIP_PEAK_LIMIT + 1e-9);
    assert.equal(clipLevelGain(new Float32Array(48000), 48000), 1, "silence is left alone");
    assert.equal(clipLevelGain(new Float32Array(0), 48000), 1);
  });

  it("only measures the part of the clip that is played", () => {
    const s = new Float32Array(48000 * 4);
    s.set(sine(0.1, 2));
    s.set(sine(0.9, 1), 48000 * 3); // a loud tail after the cut
    const g = clipLevelGain(s, 48000, CLIP_MOODS.hello.maxSec);
    assert.ok(Math.abs(db(0.1 / Math.SQRT2 * g) - db(CLIP_TARGET_LEVEL)) < 0.5);
  });

  it("levels every recorded call when it plays", async () => {
    const src = await app();
    const fn = src.slice(src.indexOf("function playClipInMood("), src.indexOf("/** Plays code-made call syllables"));
    assert.match(fn, /m\.gain \* levelOf\(buf\)/);
  });

  // The real bundled clips, decoded with ffmpeg where it is installed.
  const clipAnimals = ANIMALS.filter((a) => a.sound);
  it("brings the dog, cat, monkey and elephant clips within 3 dB of each other", { skip: !ffmpeg && "ffmpeg not installed" }, async () => {
    const before = [];
    const after = [];
    for (const a of clipAnimals) {
      const file = path.join(root, "meadow", a.sound);
      const { stdout } = await run("ffmpeg", ["-v", "error", "-i", file, "-ac", "1", "-ar", "48000", "-f", "f32le", "-"], {
        encoding: "buffer",
        maxBuffer: 32 * 1024 * 1024
      });
      const s = new Float32Array(stdout.buffer, stdout.byteOffset, Math.floor(stdout.length / 4));
      const { level, peak } = soundingLevel(s, 48000);
      const g = clipLevelGain(s, 48000);
      before.push(db(level));
      after.push(db(level * g));
      assert.ok(peak * g <= CLIP_PEAK_LIMIT + 1e-6, `${a.id} stays under full scale`);
    }
    const spread = (xs) => Math.max(...xs) - Math.min(...xs);
    assert.ok(spread(before) > 10, `the clips really were uneven (${spread(before).toFixed(1)} dB)`);
    assert.ok(spread(after) <= 3, `even now: ${after.map((x) => x.toFixed(1)).join(", ")} dB`);
  });
});
