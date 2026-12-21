/* =========================================================
   Sound that stays awake (every page)

   A phone puts a page's sound to sleep when the screen locks, the
   browser goes to the background, a call or Siri comes in, or the page
   comes back from the browser's back button. On iPhone that sleep is
   often "interrupted", not "suspended", and sometimes the sound clock
   says "running" but has stopped moving. A page that only wakes
   "suspended" sound stays silent until the tab is closed, however loud
   the phone is (Manoj, Dec 20: "sometimes ... no voice ... without
   closing tab").

   So every tap on every page runs the same small check:
     1. wakeAudio(ctx): wake the sound from any sleep but "closed", with a
        silent blip that iPhone needs inside the tap.
     2. audioIsStuck(ctx): if it still hasn't woken a little after the
        first try, or its clock has stopped while it says "running", the
        page throws it away and makes a new one, inside the tap.
     3. wakeSpeech(): the phone's own voice can be left "paused" after the
        page was put away. Un-pause it. Coming back to the page also clears
        a line left over from before, which can block every new one.
   The check runs on the finger going down and again on the finger lifting
   (and on the click), because iPhone only counts a lifted finger as a real
   tap for sound. A sound engine is replaced at most twice each time the
   page is looked at, and each page's engine keeps its own count.

   Nothing here talks to the internet. Pure logic, so tests can drive it
   with a pretend sound engine and a pretend clock.
   ========================================================= */

/** How long after the first wake try a sleeping sound counts as stuck. */
export const STUCK_MS = 1200;
/** How long between two taps before a stopped clock can be judged. */
export const CLOCK_CHECK_MS = 1500;
/** A clock that moved less than this share of real time has stopped. */
export const CLOCK_MIN_SHARE = 0.25;
/** No more than one new sound engine this often, so a bad phone doesn't churn. */
export const REBUILD_GAP_MS = 2000;
/** At most this many new engines each time the page is looked at (per page engine). */
export const MAX_REBUILDS = 2;
/** Put away at least this long, a "running" engine is replaced on the next tap anyway:
    iPhone can bring one back that says "running", keeps time, and stays silent. */
export const RENEW_AFTER_AWAY_MS = 30000;
/** Right after a wake, one sound may be played while the engine finishes waking. */
export const JUST_WOKE_MS = 600;

const notes = new WeakMap(); // ctx -> { wokeAt, clockAt, clockTime, epoch, letOne, renew }
const live = new Set(); // engines handed to wakeAudio and not yet retired
const rebuilds = new Map(); // owner -> { at, count, epoch }
let epoch = 0; // goes up each time the page is put away or comes back
let hiddenAt = 0;

const nowMs = () => (typeof performance !== "undefined" && performance.now ? performance.now() : Date.now());

function noteFor(ctx) {
  let n = notes.get(ctx);
  if (!n) {
    n = { wokeAt: 0, clockAt: 0, clockTime: 0, epoch: -1, letOne: false, renew: false };
    notes.set(ctx, n);
    live.add(ctx);
    // Any sleep and wake (a call, Siri, an alarm) times the clock afresh,
    // so time spent asleep never looks like a stopped clock.
    try {
      ctx.addEventListener?.("statechange", () => {
        n.epoch = -1;
        if (ctx.state === "running") {
          n.wokeAt = 0;
          n.letOne = false;
        }
      });
    } catch {
      /* an older phone: the page's away/back count still applies */
    }
  }
  return n;
}

function rebuildFor(owner) {
  let r = rebuilds.get(owner);
  if (!r) {
    r = { at: -Infinity, count: 0, epoch };
    rebuilds.set(owner, r);
  }
  if (r.epoch !== epoch) {
    r.epoch = epoch;
    r.count = 0;
  }
  return r;
}

/**
 * Wakes the sound from any sleep but "closed". Call it inside every tap.
 * Returns the same engine, for chaining.
 */
export function wakeAudio(ctx, now = nowMs()) {
  if (!ctx) return ctx;
  const n = noteFor(ctx);
  const state = ctx.state;
  if (state === "running") {
    n.wokeAt = 0;
    n.letOne = false;
    if (n.epoch !== epoch) {
      // First look since the page came back: start timing the clock afresh.
      n.epoch = epoch;
      n.clockAt = now;
      n.clockTime = ctx.currentTime;
    } else if (now - n.clockAt >= CLOCK_CHECK_MS) {
      n.clockAt = now;
      n.clockTime = ctx.currentTime;
    }
    return ctx;
  }
  if (state === "closed") return ctx;
  if (!n.wokeAt) n.wokeAt = now; // the first try since it fell asleep
  n.epoch = -1; // the clock is timed again once it runs
  try {
    const p = ctx.resume();
    if (p && typeof p.catch === "function") p.catch(() => {});
  } catch {
    /* not allowed outside a tap: the next tap tries again */
  }
  // iPhone often needs a sound started inside the tap to really wake up.
  try {
    const blip = ctx.createBuffer(1, 1, 22050);
    const src = ctx.createBufferSource();
    src.buffer = blip;
    src.connect(ctx.destination);
    src.start(0);
  } catch {
    /* nothing to blip on */
  }
  return ctx;
}

/**
 * True when the sound can't be woken and should be replaced: closed,
 * still asleep a while after the first wake try, "running" with a clock
 * that has stopped moving, or back from a long time away. `owner` names
 * the page's engine (Home has two), so each keeps its own limit.
 */
export function audioIsStuck(ctx, now = nowMs(), owner = "page") {
  if (!ctx) return false;
  const r = rebuildFor(owner);
  if (r.count >= MAX_REBUILDS || now - r.at < REBUILD_GAP_MS) return false;
  const state = ctx.state;
  if (state === "closed") return true;
  const n = notes.get(ctx);
  if (!n) return false;
  if (n.renew) return true;
  if (state !== "running") return Boolean(n.wokeAt) && now - n.wokeAt >= STUCK_MS;
  if (n.epoch !== epoch) return false; // not timed since the page came back or it last slept
  const gap = now - n.clockAt;
  if (gap < CLOCK_CHECK_MS) return false;
  const moved = (ctx.currentTime - n.clockTime) * 1000;
  return moved < gap * CLOCK_MIN_SHARE;
}

/** Lets go of a stuck engine quietly, and counts it, so it isn't replaced again at once. */
export function retireAudio(ctx, now = nowMs(), owner = "page") {
  const r = rebuildFor(owner);
  r.at = now;
  r.count++;
  if (!ctx) return;
  notes.delete(ctx);
  live.delete(ctx);
  try {
    const p = ctx.close?.();
    if (p && typeof p.catch === "function") p.catch(() => {});
  } catch {
    /* already gone */
  }
}

/**
 * True when a sound can be played now: running, or woken in this very tap.
 * While it finishes waking only one sound is let through, since its clock
 * is stopped and every sound queued then would play at the same moment.
 */
export function canPlay(ctx, now = nowMs()) {
  if (!ctx) return false;
  if (ctx.state === "running") return true;
  if (ctx.state === "closed") return false;
  const n = notes.get(ctx);
  if (!n || !n.wokeAt || now - n.wokeAt >= JUST_WOKE_MS || n.letOne) return false;
  n.letOne = true;
  return true;
}

/** The phone's own voice: un-pause a voice left paused. Call it inside every tap. */
export function wakeSpeech(synth = typeof window !== "undefined" && "speechSynthesis" in window ? window.speechSynthesis : null) {
  if (!synth) return;
  try {
    if (synth.paused) synth.resume();
  } catch {
    /* no speech on this phone */
  }
}

/**
 * The page was put away or came back (lock screen, another app, the back
 * button): the clock is timed afresh, an engine away a long time is
 * replaced on the next tap, each engine may be replaced again, and the
 * phone's voice starts clean, since a line left from before can block
 * every new one.
 */
export function pageMoved(shown, synth = typeof window !== "undefined" && "speechSynthesis" in window ? window.speechSynthesis : null, now = nowMs(), wall = Date.now()) {
  epoch++;
  if (!shown) {
    // Time away is read from the wall clock: the page's own clock stops
    // while a locked phone sleeps, so ten minutes could look like seconds.
    hiddenAt = wall;
    return;
  }
  const longAway = hiddenAt && wall - hiddenAt >= RENEW_AFTER_AWAY_MS;
  hiddenAt = 0;
  for (const ctx of live) {
    const n = notes.get(ctx);
    if (!n) continue;
    if (longAway) n.renew = true;
    if (ctx.state === "running") {
      // Start timing now, so a stopped clock is found on an early tap.
      n.epoch = epoch;
      n.clockAt = now;
      n.clockTime = ctx.currentTime;
    }
  }
  if (!synth) return;
  try {
    if (synth.paused) synth.resume();
    if (synth.speaking || synth.pending) synth.cancel();
  } catch {
    /* no speech on this phone */
  }
}

/**
 * Runs `onTap` at the very start of every tap or key press on the page,
 * before the page's own handlers, so sound is awake by the time they play:
 * on the finger going down, and again on it lifting and on the click,
 * which are the moments iPhone counts as a real tap for sound.
 */
export const TAP_EVENTS = ["pointerdown", "pointerup", "click", "keydown"];

export function onEveryTap(onTap, doc = typeof document !== "undefined" ? document : null) {
  if (!doc || typeof onTap !== "function") return () => {};
  const run = () => {
    try { onTap(); } catch { /* never block the tap */ }
  };
  const opts = { capture: true, passive: true };
  for (const type of TAP_EVENTS) doc.addEventListener(type, run, opts);
  return () => {
    for (const type of TAP_EVENTS) doc.removeEventListener(type, run, opts);
  };
}

/** For tests only: forget the clock, the engines and the rebuild counts. */
export function _resetForTests() {
  epoch = 0;
  hiddenAt = 0;
  rebuilds.clear();
  live.clear();
}

if (typeof document !== "undefined" && typeof document.addEventListener === "function") {
  document.addEventListener("visibilitychange", () => pageMoved(!document.hidden));
  if (typeof addEventListener === "function") {
    // Back from the browser's back-and-forward memory: sound from before may be dead.
    addEventListener("pageshow", (e) => { if (e && e.persisted) pageMoved(true); });
  }
}
