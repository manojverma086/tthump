/* Sound that stays awake: after the lock screen, a call or a long break,
   every page wakes its sound on the next tap, or makes a new one
   (Manoj, Dec 20: "sometimes ... no voice ... without closing tab"). */
import { describe, it, beforeEach } from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import {
  wakeAudio, audioIsStuck, retireAudio, canPlay, wakeSpeech, pageMoved, onEveryTap, preferPlayback,
  STUCK_MS, CLOCK_CHECK_MS, REBUILD_GAP_MS, SPEECH_STUCK_MS, JUST_WOKE_MS, _resetForTests
} from "../js/sound-wake.mjs";

const read = (f) => readFile(new URL("../" + f, import.meta.url), "utf8");

/** A pretend sound engine: a state, a clock we move by hand, and counters. */
function fakeCtx(state = "running") {
  const c = {
    state,
    currentTime: 0,
    resumes: 0,
    closes: 0,
    blips: 0,
    wakesOnResume: true,
    destination: {},
    resume() {
      c.resumes++;
      if (c.wakesOnResume) c.state = "running";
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

  it("a closed sound is always stuck; one never woken, or that woke, is not", () => {
    assert.equal(audioIsStuck(fakeCtx("closed"), 5000), true);
    assert.equal(audioIsStuck(fakeCtx("suspended"), 5000), false, "never tried yet: wake it first");
    const ctx = fakeCtx("suspended");
    wakeAudio(ctx, 5000);
    assert.equal(ctx.state, "running");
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

  it("time the page was put away never counts against the clock", () => {
    const ctx = fakeCtx("running");
    wakeAudio(ctx, 40_000);
    pageMoved(false, null); // locked
    pageMoved(true, null); // back
    assert.equal(audioIsStuck(ctx, 100_000), false, "first tap back only starts timing again");
    wakeAudio(ctx, 100_000);
    ctx.currentTime += 2;
    assert.equal(audioIsStuck(ctx, 102_000), false);
  });

  it("is replaced at most once every couple of seconds, so a bad phone doesn't churn", () => {
    const old = fakeCtx("closed");
    assert.equal(audioIsStuck(old, 50_000), true);
    retireAudio(old, 50_000);
    assert.equal(old.closes, 1, "the old one is let go");
    assert.equal(audioIsStuck(fakeCtx("closed"), 50_000 + REBUILD_GAP_MS - 1), false);
    assert.equal(audioIsStuck(fakeCtx("closed"), 50_000 + REBUILD_GAP_MS), true);
  });

  it("retiring never throws, even with nothing to close", () => {
    assert.doesNotThrow(() => retireAudio(null, 1));
    assert.doesNotThrow(() => retireAudio({ close() { throw new Error("gone"); } }, 1));
  });
});

describe("sound wake: the first tap after a break is heard", () => {
  it("can play while running, or just after a wake in this tap", () => {
    assert.equal(canPlay(fakeCtx("running"), 1), true);
    assert.equal(canPlay(fakeCtx("closed"), 1), false);
    assert.equal(canPlay(null, 1), false);
    const ctx = fakeCtx("interrupted");
    ctx.wakesOnResume = false; // wakes a moment later, as on a real phone
    wakeAudio(ctx, 60_000);
    assert.equal(canPlay(ctx, 60_000), true);
    assert.equal(canPlay(ctx, 60_000 + JUST_WOKE_MS), false, "not woken by then: don't stack sounds up");
  });
});

describe("sound wake: the phone's own voice", () => {
  it("un-pauses a voice left paused", () => {
    const s = fakeSynth();
    s.paused = true;
    wakeSpeech(s, 1000);
    assert.equal(s.resumes, 1);
    assert.equal(s.paused, false);
  });

  it("clears a line stuck 'talking' longer than any line lasts, and only then", () => {
    const s = fakeSynth();
    s.speaking = true;
    wakeSpeech(s, 1000);
    wakeSpeech(s, 1000 + SPEECH_STUCK_MS - 1);
    assert.equal(s.cancels, 0, "a line still going is left to finish");
    wakeSpeech(s, 1000 + SPEECH_STUCK_MS);
    assert.equal(s.cancels, 1);
  });

  it("a voice that goes quiet between taps starts the wait again", () => {
    const s = fakeSynth();
    s.speaking = true;
    wakeSpeech(s, 0);
    s.speaking = false;
    wakeSpeech(s, 5000);
    s.speaking = true;
    wakeSpeech(s, 10_000);
    wakeSpeech(s, 10_000 + SPEECH_STUCK_MS - 1);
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

describe("sound wake: iPhone's silent switch", () => {
  it("asks for 'playback' sound where the phone offers it, once", () => {
    const nav = { audioSession: { type: "auto" } };
    preferPlayback(nav);
    assert.equal(nav.audioSession.type, "playback");
    nav.audioSession.type = "auto";
    preferPlayback(nav);
    assert.equal(nav.audioSession.type, "auto", "only once per page");
  });

  it("an older phone without it is fine", () => {
    assert.doesNotThrow(() => preferPlayback({}));
    _resetForTests();
    assert.doesNotThrow(() => preferPlayback(null));
  });
});

describe("sound wake: every tap, before the page's own", () => {
  it("listens to taps and keys at the very start, without blocking scroll", () => {
    const added = [];
    const removed = [];
    const doc = {
      addEventListener: (type, fn, opts) => added.push({ type, fn, opts }),
      removeEventListener: (type, fn, opts) => removed.push({ type, fn, opts })
    };
    let runs = 0;
    const off = onEveryTap(() => { runs++; throw new Error("never blocks the tap"); }, doc);
    assert.deepEqual(added.map((a) => a.type).sort(), ["keydown", "pointerdown"]);
    for (const a of added) assert.deepEqual(a.opts, { capture: true, passive: true });
    assert.doesNotThrow(() => added[0].fn());
    assert.equal(runs, 1);
    off();
    assert.equal(removed.length, 2);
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
      assert.match(fn, /if \(ctx && audioIsStuck\(ctx\)\) \{[\s\S]*retireAudio\(ctx\);\s*ctx = null;/);
      assert.match(fn, /wakeAudio\(ctx\);\n  return ctx;/);
      assert.doesNotMatch(fn, /ctx\.state === "suspended"/, "not only one kind of sleep");
      assert.match(app, /onEveryTap\(\(\) => \{\n  if \(ctx\) ensureAudio\(\);\n  wakeSpeech\(\);\n\}\);/);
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
    assert.match(app, /retireAudio\(ctx\);\s*ctx = null;[\s\S]{0,120}delete busyUntil\[id\]/);
  });

  it("Meadow Day: stops what's playing and the old tap fader before a new sound", async () => {
    const app = await read("meadow/js/app.mjs");
    assert.match(app, /if \(ctx && audioIsStuck\(ctx\)\) \{\n    stopAllSound\(\);\n    retireAudio\(ctx\);\n    ctx = null;\n    lastTapFader = null;/);
  });

  it("A to Z: script.js reaches the check through the board, and every tap runs it", async () => {
    const [js, board] = await Promise.all([read("script.js"), read("js/abc/board.mjs")]);
    assert.match(board, /import \{ wakeAudio, audioIsStuck, retireAudio, wakeSpeech \} from "\.\.\/sound-wake\.mjs\?v=1";/);
    assert.match(board, /export \{ wakeAudio, audioIsStuck, retireAudio, wakeSpeech \};/);
    assert.doesNotMatch(board, /ctx\.state === "suspended"/);
    assert.match(js, /if \(board && board\.audioIsStuck\(audioCtx\)\) \{\n      board\.stop\(\);\n      board\.retireAudio\(audioCtx\);\n      makeAudio\(\);/);
    assert.match(js, /document\.addEventListener\("pointerdown", wakeOnTap, \{ capture: true, passive: true \}\);/);
    assert.match(js, /document\.addEventListener\("keydown", wakeOnTap, \{ capture: true, passive: true \}\);/);
    // Before the board loads, it still wakes every kind of sleep.
    assert.match(js, /audioCtx\.state !== "running" && audioCtx\.state !== "closed"/);
    // A new sound keeps the grown-up's mute.
    assert.match(js, /masterGain\.gain\.value = muted \? 0 : MASTER_LEVEL;/);
  });

  it("Rhymes: every tap un-sticks the phone's voice", async () => {
    const app = await read("rhymes/js/app.mjs");
    assert.match(app, /import \{ wakeSpeech, onEveryTap, preferPlayback \} from "\.\.\/\.\.\/js\/sound-wake\.mjs\?v=1";/);
    assert.match(app, /onEveryTap\(\(\) => \{\n  preferPlayback\(\);\n  wakeSpeech\(\);\n\}\);/);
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
    assert.match(home, /js\/home-jungle\.mjs\?v=4/);
    assert.match(script, /js\/abc\/board\.mjs\?v=8/);
    assert.match(jungle, /home-train\.mjs\?v=2/);
    assert.match(meadow, /js\/app\.mjs\?v=30/);
    assert.match(dhol, /js\/app\.mjs\?v=6/);
    assert.match(rhymes, /js\/app\.mjs\?v=7/);
    assert.match(digger, /js\/app\.mjs\?v=2/);
    assert.match(sw, /const CACHE = "meadow-day-v33";/);
    assert.ok(sw.includes('"./js/app.mjs?v=30"'));
    assert.ok(sw.includes('"../js/sound-wake.mjs?v=1"'));
  });
});
