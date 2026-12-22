// The train of friends, run for real against a tiny stand-in page and a
// fake clock: it comes, stops, waits longer for taps (but never past the
// longest wait), leaves, takes no taps while it fades out with "reduce
// motion", and stops coming once A to Z has taken the home screen away.
import { describe, it, mock, beforeEach, afterEach } from "node:test";
import assert from "node:assert/strict";

import {
  TRAIN_FIRST_MS,
  TRAIN_ARRIVE_MS,
  TRAIN_STOP_MS,
  TRAIN_MAX_STOP_MS,
  TRAIN_LEAVE_MS,
  TRAIN_GAP_MAX_MS
} from "../js/jungle/train.mjs";

/* ---------------- a stand-in page ---------------- */

function classList() {
  const set = new Set();
  return {
    add: (...c) => c.forEach((x) => set.add(x)),
    remove: (...c) => c.forEach((x) => set.delete(x)),
    contains: (c) => set.has(c),
    has: (c) => set.has(c)
  };
}

function element() {
  const listeners = {};
  return {
    classList: classList(),
    style: { setProperty() {} },
    dataset: {},
    attrs: {},
    removed: false,
    innerHTML: "",
    setAttribute(k, v) {
      this.attrs[k] = v;
    },
    addEventListener(type, fn) {
      (listeners[type] ||= []).push(fn);
    },
    fire(type, e) {
      for (const fn of listeners[type] || []) fn(e);
    },
    querySelectorAll: () => [],
    querySelector: () => null,
    contains: () => false,
    remove() {
      this.removed = true;
    }
  };
}

let page;
function setUp({ calm = false, width = 412 } = {}) {
  const docListeners = {};
  const trains = [];
  const front = { after: (el) => trains.push(el) };
  const jungle = element();
  jungle.isConnected = true;
  jungle.hidden = false;
  jungle.querySelector = (sel) => (sel === ".jungle-clip" ? {} : sel === ".jungle-front" ? front : null);
  globalThis.window = globalThis;
  globalThis.innerWidth = width;
  globalThis.document = {
    baseURI: "http://localhost/",
    hidden: false,
    activeElement: null,
    createElement: () => element(),
    addEventListener: (t, fn) => ((docListeners[t] ||= new Set()).add(fn)),
    removeEventListener: (t, fn) => docListeners[t]?.delete(fn)
  };
  globalThis.matchMedia = () => ({ matches: calm });
  globalThis.getComputedStyle = () => ({ height: "120px" });
  globalThis.requestAnimationFrame = (fn) => setTimeout(fn, 0);
  globalThis.fetch = async () => ({ ok: false });
  const said = [];
  const kit = {
    ensureAudio: () => null,
    output: () => null,
    playNotes() {},
    say: (lines) => said.push(lines),
    settings: () => ({ lang: "both", voiceHi: "", voiceEn: "" })
  };
  page = { jungle, trains, docListeners, said, kit };
  return page;
}

/* A tap on a wagon, the way a finger does it: touch, then click. */
function tapWagon(jungle) {
  const btn = element();
  btn.dataset = { car: "coach", rider: "cow" };
  const target = { closest: () => btn };
  jungle.fire("pointerdown", { target, timeStamp: Date.now() });
  jungle.fire("click", { target, timeStamp: Date.now() });
  return btn;
}

let startTrain;
let n = 0;
beforeEach(async () => {
  mock.timers.enable({ apis: ["setTimeout", "Date"], now: 1_000_000 });
  // A fresh copy of the module each time, so nothing carries over.
  ({ startTrain } = await import(`../js/home-train.mjs?run=${++n}`));
});
afterEach(() => mock.timers.reset());

// In small steps, so a timer set by another timer runs on time too.
const tick = (ms) => {
  for (let left = ms; left > 0; left -= 50) mock.timers.tick(Math.min(50, left));
};
const current = () => page.trains[page.trains.length - 1];

describe("train of friends, run on a fake clock", () => {
  it("comes, stops, waits, leaves, and comes again", () => {
    const { jungle, trains } = setUp();
    startTrain(jungle, page.kit);
    tick(TRAIN_FIRST_MS - 1);
    assert.equal(trains.length, 0, "not yet");
    tick(1);
    assert.equal(trains.length, 1);
    assert.ok(current().classList.has("is-arriving"));
    tick(TRAIN_ARRIVE_MS + 600);
    assert.ok(current().classList.has("is-stopped"));
    tick(TRAIN_STOP_MS);
    assert.ok(current().classList.has("is-leaving"));
    tick(TRAIN_LEAVE_MS + 600);
    assert.equal(current().removed, true);
    tick(TRAIN_GAP_MAX_MS + 1);
    assert.equal(trains.length, 2, "the next one came");
  });

  it("waits longer while a child taps, but never past the longest wait", () => {
    const { jungle } = setUp();
    startTrain(jungle, page.kit);
    tick(TRAIN_FIRST_MS + TRAIN_ARRIVE_MS + 600);
    const stoppedAt = Date.now();
    // A tap every 4 s, for a whole minute.
    for (let t = 0; t < 60000; t += 4000) {
      if (current().classList.has("is-leaving")) break;
      tapWagon(jungle);
      tick(4000);
    }
    assert.ok(current().classList.has("is-leaving"), "it went on its way");
    assert.ok(Date.now() - stoppedAt <= TRAIN_MAX_STOP_MS + 4000, `left after ${Date.now() - stoppedAt} ms`);
    assert.ok(Date.now() - stoppedAt >= TRAIN_MAX_STOP_MS - 4000, "and waited for the taps until then");
  });

  it("with less motion, fades in and out, and a tap while it fades doesn't bring it back", () => {
    const { jungle } = setUp({ calm: true });
    startTrain(jungle, page.kit);
    tick(TRAIN_FIRST_MS);
    assert.ok(current().classList.has("is-stopped"), "no drive: there straight away");
    tick(TRAIN_STOP_MS);
    assert.ok(current().classList.has("is-fading"));
    tapWagon(jungle);
    tick(300);
    assert.equal(current().removed, true, "gone after its fade, tap or not");
  });

  it("brings two wagons to a small phone and three to a bigger one", async () => {
    setUp({ width: 360 });
    startTrain(page.jungle, page.kit);
    tick(TRAIN_FIRST_MS);
    assert.equal((current().innerHTML.match(/data-car="coach"/g) || []).length, 2);
    setUp({ width: 412 });
    ({ startTrain } = await import(`../js/home-train.mjs?run=${++n}`));
    startTrain(page.jungle, page.kit);
    tick(TRAIN_FIRST_MS);
    assert.equal((current().innerHTML.match(/data-car="coach"/g) || []).length, 3);
    assert.equal((current().innerHTML.match(/data-car="engine"/g) || []).length, 1);
  });

  it("stops coming once the home screen is gone, and lets go of the page", () => {
    const { jungle, trains, docListeners } = setUp();
    startTrain(jungle, page.kit);
    assert.equal(docListeners.visibilitychange.size, 1);
    jungle.isConnected = false; // A to Z took the home screen away
    tick(TRAIN_FIRST_MS + TRAIN_GAP_MAX_MS * 3);
    assert.equal(trains.length, 0);
    assert.equal(docListeners.visibilitychange.size, 0);
  });

  it("doesn't come while the jungle is hidden (no room), and comes once there is room", () => {
    const { jungle, trains } = setUp();
    jungle.hidden = true;
    startTrain(jungle, page.kit);
    tick(TRAIN_FIRST_MS + 10000);
    assert.equal(trains.length, 0);
    jungle.hidden = false;
    tick(3000);
    assert.equal(trains.length, 1);
  });

  it("says a rider's name after its call, once, and a new tap or a hush cancels a waiting name", async () => {
    const { jungle, said } = setUp();
    const hush = startTrain(jungle, page.kit);
    tick(TRAIN_FIRST_MS + TRAIN_ARRIVE_MS + 600);
    tapWagon(jungle);
    tapWagon(jungle);
    tapWagon(jungle);
    // The call has no sound here (no audio), so the name follows straight after.
    await Promise.resolve();
    await Promise.resolve();
    tick(200);
    assert.equal(said.length, 1, "three quick taps, one name");
    assert.deepEqual(said[0].map((l) => l.text), ["गाय", "Cow"]);
    tapWagon(jungle);
    await Promise.resolve();
    hush();
    tick(500);
    assert.equal(said.length, 1, "no name after a hush");
  });
});

/* A pretend sound engine: counts decodes and started sounds. */
function fakeBuffer() {
  return { duration: 1, sampleRate: 8000, length: 8000, getChannelData: () => new Float32Array(8000).fill(0.1) };
}
function fakeEngine(log, kind) {
  return {
    currentTime: 0,
    decodeAudioData(bytes, ok) {
      log.decodes.push(kind);
      const buf = fakeBuffer();
      setTimeout(() => ok(buf), 0); // decodes take a moment
      return undefined; // the callback form, like older Safari
    },
    createBufferSource() {
      return { connect() {}, start: () => log.started.push(kind), stop() {} };
    },
    createGain() {
      return {
        connect() {},
        gain: { value: 1, setValueAtTime() {}, linearRampToValueAtTime() {}, cancelScheduledValues() {} }
      };
    }
  };
}

describe("train of friends: a rider's call is ready before the first tap", () => {
  it("is read and decoded by an offline engine before the train stops, so the first tap only starts it", async () => {
    const { jungle, kit } = setUp();
    const log = { decodes: [], started: [], offlineMade: 0, fetched: [] };
    globalThis.OfflineAudioContext = function () {
      log.offlineMade++;
      return fakeEngine(log, "offline");
    };
    globalThis.fetch = async (url) => {
      log.fetched.push(String(url));
      return { ok: true, arrayBuffer: async () => new ArrayBuffer(16) };
    };
    const live = fakeEngine(log, "live");
    const out = { context: live, connect() {} };
    kit.ensureAudio = () => live;
    kit.output = () => out;
    try {
      startTrain(jungle, kit);
      tick(1000); // the next train is made ready a moment after the page opens
      for (let i = 0; i < 10; i++) await Promise.resolve();
      tick(10);
      for (let i = 0; i < 10; i++) await Promise.resolve();
      assert.equal(log.offlineMade, 1, "one offline engine for every call");
      assert.equal(log.fetched.length, 3, "each rider's call read once");
      assert.deepEqual(log.decodes, ["offline", "offline", "offline"], "all decoded before the train even comes");
      tick(TRAIN_FIRST_MS + TRAIN_ARRIVE_MS + 600);
      const riders = [...current().innerHTML.matchAll(/data-rider="(\w+)"/g)].map((m) => m[1]);
      assert.equal(riders.length, 3);
      assert.equal(log.fetched.length, 3, "nothing read again when it comes");
      // The first tap, on the first wagon.
      const btn = element();
      btn.dataset = { car: "coach", rider: riders[0] };
      const target = { closest: () => btn };
      jungle.fire("pointerdown", { target, timeStamp: Date.now() });
      jungle.fire("click", { target, timeStamp: Date.now() });
      for (let i = 0; i < 10; i++) await Promise.resolve();
      assert.deepEqual(log.started, ["live"], "the call starts on the jungle's own sound, within the tap");
      assert.equal(log.decodes.filter((k) => k === "live").length, 0, "nothing decoded during the tap");
      assert.equal(log.fetched.length, 3, "nothing read during the tap");
    } finally {
      delete globalThis.OfflineAudioContext;
    }
  });

  it("decodes on the first tap instead when the offline engine can't decode a call", async () => {
    const { jungle, kit } = setUp();
    const log = { decodes: [], started: [] };
    globalThis.OfflineAudioContext = function () {
      return {
        decodeAudioData(bytes, ok, fail) {
          log.decodes.push("offline");
          setTimeout(() => fail(new Error("can't decode")), 0);
        }
      };
    };
    globalThis.fetch = async () => ({ ok: true, arrayBuffer: async () => new ArrayBuffer(16) });
    const live = fakeEngine(log, "live");
    const out = { context: live, connect() {} };
    kit.ensureAudio = () => live;
    kit.output = () => out;
    try {
      startTrain(jungle, kit);
      tick(TRAIN_FIRST_MS + TRAIN_ARRIVE_MS + 600);
      for (let i = 0; i < 10; i++) await Promise.resolve();
      tick(10); // the offline engine gives up on it
      for (let i = 0; i < 10; i++) await Promise.resolve();
      assert.deepEqual(log.decodes, ["offline", "offline", "offline"]);
      const rider = current().innerHTML.match(/data-rider="(\w+)"/)[1];
      const btn = element();
      btn.dataset = { car: "coach", rider };
      jungle.fire("pointerdown", { target: { closest: () => btn }, timeStamp: Date.now() });
      jungle.fire("click", { target: { closest: () => btn }, timeStamp: Date.now() });
      for (let i = 0; i < 10; i++) await Promise.resolve();
      tick(10);
      for (let i = 0; i < 10; i++) await Promise.resolve();
      assert.deepEqual(log.decodes.filter((k) => k === "live"), ["live"], "decoded on the tap instead");
      assert.deepEqual(log.started, ["live"], "and still played");
    } finally {
      delete globalThis.OfflineAudioContext;
    }
  });

  it("reads no call ahead on a screen with no room for a train", async () => {
    const { jungle, kit } = setUp();
    jungle.hidden = true; // no room for the jungle, so no train comes
    const fetched = [];
    globalThis.fetch = async (url) => {
      fetched.push(String(url));
      return { ok: true, arrayBuffer: async () => new ArrayBuffer(16) };
    };
    startTrain(jungle, kit);
    tick(TRAIN_FIRST_MS + 30000);
    assert.equal(fetched.length, 0, "nothing read for a train that never comes");
    jungle.hidden = false; // turned the phone: now there is room
    tick(3000);
    assert.equal(fetched.length, 3, "read once the train comes");
  });

  it("still plays the call on a phone with no offline engine, decoding it on the first tap", async () => {
    const { jungle, kit } = setUp();
    const log = { decodes: [], started: [] };
    globalThis.fetch = async () => ({ ok: true, arrayBuffer: async () => new ArrayBuffer(16) });
    const live = fakeEngine(log, "live");
    const out = { context: live, connect() {} };
    kit.ensureAudio = () => live;
    kit.output = () => out;
    startTrain(jungle, kit);
    tick(TRAIN_FIRST_MS + TRAIN_ARRIVE_MS + 600);
    for (let i = 0; i < 10; i++) await Promise.resolve();
    assert.equal(log.decodes.length, 0, "nothing decoded before a tap without an offline engine");
    const rider = current().innerHTML.match(/data-rider="(\w+)"/)[1];
    const btn = element();
    btn.dataset = { car: "coach", rider };
    jungle.fire("pointerdown", { target: { closest: () => btn }, timeStamp: Date.now() });
    jungle.fire("click", { target: { closest: () => btn }, timeStamp: Date.now() });
    for (let i = 0; i < 10; i++) await Promise.resolve();
    tick(10);
    for (let i = 0; i < 10; i++) await Promise.resolve();
    assert.deepEqual(log.decodes, ["live"]);
    assert.deepEqual(log.started, ["live"]);
  });
});
