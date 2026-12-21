/* Sound that stays awake: after the lock screen, a call or a long break,
   every page wakes its sound on the next tap, or makes a new one
   (Manoj, Dec 20: "sometimes ... no voice ... without closing tab"). */
import { describe, it, beforeEach } from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import {
  wakeAudio, audioIsStuck, retireAudio, canPlay, wakeSpeech, pageMoved, onEveryTap, TAP_EVENTS,
  STUCK_MS, CLOCK_CHECK_MS, REBUILD_GAP_MS, MAX_REBUILDS, RENEW_AFTER_AWAY_MS, JUST_WOKE_MS, _resetForTests
} from "../js/sound-wake.mjs";

const read = (f) => readFile(new URL("../" + f, import.meta.url), "utf8");

/**
 * A pretend sound engine: a state, a clock we move by hand, and counters.
 * Like a real phone, resume() wakes it a moment later, when we say so
 * (finishWake), unless `wakesAtOnce` is set.
 */
function fakeCtx(state = "running", { wakesAtOnce = false } = {}) {
  const listeners = [];
  const c = {
    state,
    currentTime: 0,
    resumes: 0,
    closes: 0,
    blips: 0,
    wakesOnResume: true,
    destination: {},
    addEventListener: (type, fn) => { if (type === "statechange") listeners.push(fn); },
    setState(next) { c.state = next; for (const fn of listeners) fn(); },
    finishWake() { if (c.wakesOnResume && c.state !== "closed") c.setState("running"); },
    resume() {
      c.resumes++;
      if (wakesAtOnce) c.finishWake();
      return Promise.resolve();
    },
    close() {
      c.closes++;
      c.state = "closed";
      return Promise.resolve();
    },
    createBuffer: () => ({}),
    createBufferSource: () => ({ connect() {}, start() { c.blips++; } })
  };
  return c;
}

function fakeSynth() {
  const s = { paused: false, speaking: false, pending: false, resumes: 0, cancels: 0 };
  s.resume = () => { s.resumes++; s.paused = false; };
  s.cancel = () => { s.cancels++; s.speaking = false; s.pending = false; };
  return s;
}

beforeEach(() => _resetForTests());

describe("sound wake: waking a sleeping sound", () => {
  it("wakes an iPhone 'interrupted' sound, not only a 'suspended' one", () => {
    for (const state of ["interrupted", "suspended"]) {
      const ctx = fakeCtx(state);
      wakeAudio(ctx, 1000);
      assert.equal(ctx.resumes, 1, state);
      assert.equal(ctx.blips, 1, "a silent blip inside the tap, for iPhone");
      ctx.finishWake();
      assert.equal(ctx.state, "running");
    }
  });

  it("leaves a running sound alone, and never touches a closed one", () => {
    const running = fakeCtx("running");
    wakeAudio(running, 1000);
    assert.equal(running.resumes + running.blips, 0);
    const closed = fakeCtx("closed");
    wakeAudio(closed, 1000);
    assert.equal(closed.resumes + closed.blips, 0);
  });

  it("a resume that throws or is refused never breaks the tap", () => {
    const ctx = fakeCtx("suspended");
    ctx.resume = () => { throw new Error("not in a tap"); };
    assert.doesNotThrow(() => wakeAudio(ctx, 1000));
    const ctx2 = fakeCtx("suspended");
    ctx2.resume = () => Promise.reject(new Error("no"));
    assert.doesNotThrow(() => wakeAudio(ctx2, 1000));
    assert.doesNotThrow(() => wakeAudio(null));
  });
});

describe("sound wake: a sound that won't wake is replaced", () => {
  it("is stuck once it is still asleep a while after the first wake try", () => {
    const ctx = fakeCtx("interrupted");
    ctx.wakesOnResume = false;
    wakeAudio(ctx, 10_000);
    assert.equal(audioIsStuck(ctx, 10_000 + STUCK_MS - 1), false, "give it a moment first");
    // More taps don't restart the wait.
    wakeAudio(ctx, 10_500);
    assert.equal(audioIsStuck(ctx, 10_000 + STUCK_MS), true);
  });

  it("a finger going down that iPhone won't wake for, then the finger lifting that it will, is fine", () => {
    const ctx = fakeCtx("interrupted");
    let allowed = false;
    ctx.resume = () => { ctx.resumes++; if (allowed) ctx.setState("running"); return Promise.resolve(); };
    wakeAudio(ctx, 1000); // pointerdown: refused
    allowed = true;
    wakeAudio(ctx, 1080); // pointerup: wakes
    assert.equal(ctx.state, "running");
    assert.equal(audioIsStuck(ctx, 1000 + STUCK_MS * 2), false);
  });

  it("a closed sound is always stuck; one never woken, or that woke, is not", () => {
    assert.equal(audioIsStuck(fakeCtx("closed"), 5000), true);
    assert.equal(audioIsStuck(fakeCtx("suspended"), 5000), false, "never tried yet: wake it first");
    const ctx = fakeCtx("suspended");
    wakeAudio(ctx, 5000);
    ctx.finishWake();
    assert.equal(audioIsStuck(ctx, 5000 + STUCK_MS * 3), false);
  });

  it("is stuck when it says 'running' but its clock has stopped", () => {
    const ctx = fakeCtx("running");
    wakeAudio(ctx, 20_000); // starts timing the clock
    // Two seconds later the clock has not moved: the iPhone "running but silent" case.
    assert.equal(audioIsStuck(ctx, 20_000 + CLOCK_CHECK_MS + 500), true);
  });

  it("a clock that keeps time is fine, tap after tap", () => {
    const ctx = fakeCtx("running");
    let now = 30_000;
    wakeAudio(ctx, now);
    for (let i = 0; i < 6; i++) {
      now += 2000;
      ctx.currentTime += 2;
      assert.equal(audioIsStuck(ctx, now), false, "tap " + i);
      wakeAudio(ctx, now);
    }
  });

  it("time asleep during a call, with the page still showing, never counts against the clock", () => {
    const ctx = fakeCtx("running");
    wakeAudio(ctx, 40_000);
    ctx.setState("interrupted"); // a call comes in; the page stays on screen
    ctx.setState("running"); // three minutes later the phone wakes it by itself
    assert.equal(audioIsStuck(ctx, 220_000), false, "timed afresh after any sleep");
    wakeAudio(ctx, 220_000);
    ctx.currentTime += 2;
    assert.equal(audioIsStuck(ctx, 222_000), false);
  });

  it("time the page was put away never counts against the clock, and timing starts as it comes back", () => {
    const ctx = fakeCtx("running");
    wakeAudio(ctx, 40_000);
    pageMoved(false, null, 41_000, 41_000); // locked
    pageMoved(true, null, 50_000, 50_000); // back after 9 s
    ctx.currentTime += 2;
    assert.equal(audioIsStuck(ctx, 52_000), false, "a clock that runs after coming back is fine");
    const frozen = fakeCtx("running");
    wakeAudio(frozen, 60_000);
    pageMoved(false, null, 61_000, 61_000);
    pageMoved(true, null, 70_000, 70_000);
    // The very first tap, 1.5 s after coming back, already finds the stopped clock.
    assert.equal(audioIsStuck(frozen, 70_000 + CLOCK_CHECK_MS), true);
  });

  it("back after a long time away, a 'running' engine is replaced anyway on the next tap", () => {
    const ctx = fakeCtx("running");
    wakeAudio(ctx, 1000);
    pageMoved(false, null, 2000, 2000);
    pageMoved(true, null, 2000 + RENEW_AFTER_AWAY_MS - 1, 2000 + RENEW_AFTER_AWAY_MS - 1);
    assert.equal(audioIsStuck(ctx, 2000 + RENEW_AFTER_AWAY_MS), false, "a short break keeps it");
    pageMoved(false, null, 100_000, 100_000);
    pageMoved(true, null, 100_000 + RENEW_AFTER_AWAY_MS, 100_000 + RENEW_AFTER_AWAY_MS);
    assert.equal(audioIsStuck(ctx, 100_000 + RENEW_AFTER_AWAY_MS), true);
  });

  it("time away is read from the wall clock, which keeps going while a locked phone sleeps", () => {
    const ctx = fakeCtx("running");
    wakeAudio(ctx, 1000);
    // Locked for five minutes: the page's own clock moved only 2 s.
    pageMoved(false, null, 2000, 1_000_000);
    pageMoved(true, null, 4000, 1_000_000 + 5 * 60_000);
    assert.equal(audioIsStuck(ctx, 4000), true);
  });

  it("is replaced at most once every couple of seconds, so a bad phone doesn't churn", () => {
    const old = fakeCtx("closed");
    assert.equal(audioIsStuck(old, 50_000), true);
    retireAudio(old, 50_000);
    assert.equal(old.closes, 1, "the old one is let go");
    assert.equal(audioIsStuck(fakeCtx("closed"), 50_000 + REBUILD_GAP_MS - 1), false);
    assert.equal(audioIsStuck(fakeCtx("closed"), 50_000 + REBUILD_GAP_MS), true);
  });

  it("is replaced at most twice each time the page is looked at, then left alone until it comes back", () => {
    let now = 0;
    for (let i = 0; i < MAX_REBUILDS; i++) {
      now += REBUILD_GAP_MS;
      assert.equal(audioIsStuck(fakeCtx("closed"), now), true, "rebuild " + i);
      retireAudio(null, now);
    }
    assert.equal(audioIsStuck(fakeCtx("closed"), now + REBUILD_GAP_MS * 5), false, "no more this time");
    pageMoved(false, null, now + 1);
    pageMoved(true, null, now + 2);
    assert.equal(audioIsStuck(fakeCtx("closed"), now + REBUILD_GAP_MS * 5), true, "allowed again after coming back");
  });

  it("each page engine keeps its own limit (Home has two)", () => {
    retireAudio(null, 1000, "page");
    assert.equal(audioIsStuck(fakeCtx("closed"), 1001, "page"), false);
    assert.equal(audioIsStuck(fakeCtx("closed"), 1001, "jungle"), true, "the dinos aren't held up by A to Z");
  });

  it("retiring never throws, even with nothing to close", () => {
    assert.doesNotThrow(() => retireAudio(null, 1));
    assert.doesNotThrow(() => retireAudio({ close() { throw new Error("gone"); } }, 1));
  });
});

describe("sound wake: the first tap after a break is heard, and never a loud pile-up", () => {
  it("can play while running, and one sound just after a wake in this tap", () => {
    assert.equal(canPlay(fakeCtx("running"), 1), true);
    assert.equal(canPlay(fakeCtx("closed"), 1), false);
    assert.equal(canPlay(null, 1), false);
    const ctx = fakeCtx("interrupted");
    wakeAudio(ctx, 60_000); // wakes a moment later, as on a real phone
    assert.equal(canPlay(ctx, 60_000), true, "the first tap's sound");
    // Quick taps while it is still waking: dropped, not stacked on one instant.
    for (const t of [60_120, 60_240, 60_360]) {
      wakeAudio(ctx, t);
      assert.equal(canPlay(ctx, t), false, "tap at " + t);
    }
    ctx.finishWake();
    assert.equal(canPlay(ctx, 60_400), true, "running again: every tap plays");
  });

  it("not woken in time: nothing more is queued", () => {
    const ctx = fakeCtx("interrupted");
    wakeAudio(ctx, 0);
    assert.equal(canPlay(ctx, JUST_WOKE_MS), false);
  });
});

describe("sound wake: the phone's own voice", () => {
  it("un-pauses a voice left paused", () => {
    const s = fakeSynth();
    s.paused = true;
    wakeSpeech(s);
    assert.equal(s.resumes, 1);
    assert.equal(s.paused, false);
  });

  it("never cuts a line that is talking, however long a rhyme goes on", () => {
    const s = fakeSynth();
    s.speaking = true;
    for (let i = 0; i < 100; i++) wakeSpeech(s); // a child tapping all through a long rhyme
    assert.equal(s.cancels, 0);
  });

  it("coming back to the page starts the voice clean", () => {
    const s = fakeSynth();
    s.paused = true;
    s.speaking = true;
    pageMoved(true, s);
    assert.equal(s.resumes, 1);
    assert.equal(s.cancels, 1);
    const quiet = fakeSynth();
    pageMoved(true, quiet);
    assert.equal(quiet.cancels + quiet.resumes, 0, "nothing to clear: no cancel, so no line is swallowed");
    const away = fakeSynth();
    away.speaking = true;
    pageMoved(false, away);
    assert.equal(away.cancels, 0, "the pages stop their own sound when put away");
  });

  it("no speech on the phone is fine", () => {
    assert.doesNotThrow(() => wakeSpeech(null));
    assert.doesNotThrow(() => pageMoved(true, null));
  });
});

describe("sound wake: every tap, before the page's own", () => {
  it("listens to the finger going down, lifting, the click and keys, at the very start, without blocking scroll", () => {
    assert.deepEqual([...TAP_EVENTS].sort(), ["click", "keydown", "pointerdown", "pointerup"]);
    const added = [];
    const removed = [];
    const doc = {
      addEventListener: (type, fn, opts) => added.push({ type, fn, opts }),
      removeEventListener: (type, fn, opts) => removed.push({ type, fn, opts })
    };
    let runs = 0;
    const off = onEveryTap(() => { runs++; throw new Error("never blocks the tap"); }, doc);
    assert.deepEqual(added.map((a) => a.type).sort(), ["click", "keydown", "pointerdown", "pointerup"]);
    for (const a of added) assert.deepEqual(a.opts, { capture: true, passive: true });
    assert.doesNotThrow(() => added[0].fn());
    assert.equal(runs, 1);
    off();
    assert.equal(removed.length, 4);
  });

  it("the page being put away and coming back is noticed (lock screen and back button)", async () => {
    const docListeners = {};
    const winListeners = {};
    const saved = { document: globalThis.document, addEventListener: globalThis.addEventListener, window: globalThis.window };
    const synth = fakeSynth();
    globalThis.document = { hidden: false, addEventListener: (t, fn) => (docListeners[t] = fn) };
    globalThis.addEventListener = (t, fn) => (winListeners[t] = fn);
    globalThis.window = { speechSynthesis: synth };
    try {
      await import("../js/sound-wake.mjs?wiring");
      assert.equal(typeof docListeners.visibilitychange, "function");
      assert.equal(typeof winListeners.pageshow, "function");
      synth.speaking = true;
      docListeners.visibilitychange(); // shown
      assert.equal(synth.cancels, 1, "a line left from before is cleared");
      synth.speaking = true;
      winListeners.pageshow({ persisted: false });
      assert.equal(synth.cancels, 1, "an ordinary load changes nothing");
      winListeners.pageshow({ persisted: true });
      assert.equal(synth.cancels, 2, "back from the back button: cleared too");
    } finally {
      Object.assign(globalThis, saved);
    }
  });
});

describe("sound wake: on every page", () => {
  const PAGES = [
    { name: "Home dinos and train", file: "js/home-jungle.mjs", path: "./sound-wake.mjs" },
    { name: "Meadow Day", file: "meadow/js/app.mjs", path: "../../js/sound-wake.mjs" },
    { name: "Dhol", file: "dhol/js/app.mjs", path: "../../js/sound-wake.mjs" },
    { name: "Digger yard", file: "digger/js/app.mjs", path: "../../js/sound-wake.mjs" }
  ];

  for (const p of PAGES) {
    it(`${p.name}: every tap wakes or replaces its sound`, async () => {
      const app = await read(p.file);
      assert.ok(app.includes(`from "${p.path}?v=1"`), "uses the shared check");
      const fn = app.slice(app.indexOf("function ensureAudio()"), app.indexOf("\n}\n", app.indexOf("function ensureAudio()")));
      assert.match(fn, /if \(ctx && audioIsStuck\(ctx[^)]*\)\) \{[\s\S]*retireAudio\(ctx[^)]*\);\s*ctx = null;/);
      assert.match(fn, /wakeAudio\(ctx\);\n  return ctx;/);
      assert.doesNotMatch(fn, /ctx\.state === "suspended"/, "not only one kind of sleep");
      assert.match(app, /onEveryTap\(\(\) => \{\n  if \(ctx( && !hushed)?\) ensureAudio\(\);\n  wakeSpeech\(\);\n\}\);/);
    });
  }

  it("Dhol and digger: the first tap after a break plays, not only a running sound", async () => {
    for (const f of ["dhol/js/app.mjs", "digger/js/app.mjs"]) {
      const app = await read(f);
      assert.match(app, /function playParts\(parts\) \{\n[^\n]*\n  if \(!canPlay\(ctx\)\) return;/, f);
    }
  });

  it("Home dinos: the old clock's 'busy until' times are dropped with the old sound", async () => {
    const app = await read("js/home-jungle.mjs");
    assert.match(app, /retireAudio\(ctx, undefined, "jungle"\);\s*ctx = null;[\s\S]{0,120}delete busyUntil\[id\]/);
  });

  it("Home dinos: while A to Z is open on the same page, its taps don't wake the dinos' sound", async () => {
    const app = await read("js/home-jungle.mjs");
    assert.match(app, /function hush\(\) \{[\s\S]{0,80}hushed = true;/);
    assert.match(app, /function ensureAudio\(\) \{\n  hushed = false; \/\/ a dino/, "a dino or the train wakes it again");
  });

  it("Home train: a call never joins an old sound to a new one", async () => {
    const train = await read("js/home-train.mjs");
    assert.match(train, /if \(kit\.output\(\)\?\.context !== ctx\) return 0;/);
  });

  it("Meadow Day: drops the old sounds and tap fader, keeps the phone's voice, and keeps mute", async () => {
    const app = await read("meadow/js/app.mjs");
    const fn = app.slice(app.indexOf("function ensureAudio()"), app.indexOf("\n}\n", app.indexOf("function ensureAudio()")));
    assert.match(fn, /if \(ctx && audioIsStuck\(ctx\)\) \{[^}]*liveSources\.clear\(\);\n    retireAudio\(ctx\);\n    ctx = null;\n    lastTapFader = null;/);
    assert.doesNotMatch(fn, /stopAllSound|speechSynthesis/, "the narrator keeps talking");
    assert.match(fn, /master\.gain\.value = muted \? 0 : 0\.8;/);
  });

  it("A to Z: script.js reaches the check through the board, and every tap runs it", async () => {
    const [js, board] = await Promise.all([read("script.js"), read("js/abc/board.mjs")]);
    assert.match(board, /import \{ wakeAudio, audioIsStuck, retireAudio, wakeSpeech \} from "\.\.\/sound-wake\.mjs\?v=1";/);
    assert.match(board, /export \{ wakeAudio, audioIsStuck, retireAudio, wakeSpeech \};/);
    assert.doesNotMatch(board, /ctx\.state === "suspended"/);
    assert.match(js, /if \(board && board\.audioIsStuck\(audioCtx\)\) \{\n[^\n]*\n      board\.retireAudio\(audioCtx\);\n      makeAudio\(\);/);
    assert.match(js, /\["pointerdown", "pointerup", "click", "keydown"\]\.forEach\(function \(type\) \{\n    document\.addEventListener\(type, wakeOnTap, \{ capture: true, passive: true \}\);/);
    // Before the board loads, it still wakes every kind of sleep.
    assert.match(js, /audioCtx\.state !== "running" && audioCtx\.state !== "closed"/);
    // A new sound keeps the grown-up's mute.
    assert.match(js, /masterGain\.gain\.value = muted \? 0 : MASTER_LEVEL;/);
  });

  it("Rhymes: every tap un-pauses the phone's voice", async () => {
    const app = await read("rhymes/js/app.mjs");
    assert.match(app, /import \{ wakeSpeech, onEveryTap \} from "\.\.\/\.\.\/js\/sound-wake\.mjs\?v=1";/);
    assert.match(app, /onEveryTap\(\(\) => wakeSpeech\(\)\);/);
  });

  it("the silent switch is left to the phone (that change waits for a yes)", async () => {
    assert.doesNotMatch(await read("js/sound-wake.mjs"), /audioSession/);
  });

  it("no page is left waking only a 'suspended' sound", async () => {
    for (const f of ["script.js", "js/home-jungle.mjs", "meadow/js/app.mjs", "dhol/js/app.mjs", "digger/js/app.mjs", "js/abc/board.mjs"]) {
      assert.doesNotMatch(await read(f), /state === "suspended"\) [a-zA-Z]+\.resume/, f);
    }
  });

  it("the shared check talks to nobody", async () => {
    const src = await read("js/sound-wake.mjs");
    assert.doesNotMatch(src, /fetch\(|XMLHttpRequest|sendBeacon|WebSocket|new Audio\(|https?:\/\//);
    assert.doesNotMatch(src, /^import /m, "needs nothing else");
  });

  it("phones load the new files, and Meadow Day keeps the check offline", async () => {
    const [home, sw, meadow, dhol, rhymes, digger, script, jungle] = await Promise.all([
      read("index.html"), read("meadow/sw.js"), read("meadow/index.html"), read("dhol/index.html"),
      read("rhymes/index.html"), read("digger/index.html"), read("script.js"), read("js/home-jungle.mjs")
    ]);
    assert.match(home, /script\.js\?v=23/);
    assert.match(home, /js\/home-jungle\.mjs\?v=5/);
    assert.match(script, /js\/abc\/board\.mjs\?v=8/);
    assert.match(jungle, /home-train\.mjs\?v=3/);
    assert.match(meadow, /js\/app\.mjs\?v=30/);
    assert.match(dhol, /js\/app\.mjs\?v=6/);
    assert.match(rhymes, /js\/app\.mjs\?v=7/);
    assert.match(digger, /js\/app\.mjs\?v=2/);
    assert.match(sw, /const CACHE = "meadow-day-v33";/);
    assert.ok(sw.includes('"./js/app.mjs?v=30"'));
    assert.ok(sw.includes('"../js/sound-wake.mjs?v=1"'));
  });
});
