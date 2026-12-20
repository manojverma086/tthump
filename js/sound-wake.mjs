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
     3. wakeSpeech(): the phone's own voice can be left "paused", or stuck
        on a line that never ends, after the page was put away. Un-pause
        it, and clear a queue that has been stuck too long.
   It also asks iPhone (Safari 17 and newer) to treat the game's sound like
   a video's, so the side silent switch doesn't mute the animals while
   the narrator's clips still play.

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
/** Speech still "talking" across taps this long is stuck (no line is this long). */
export const SPEECH_STUCK_MS = 20000;
/** Right after a wake, sound may be played while the engine finishes waking. */
export const JUST_WOKE_MS = 600;

const notes = new WeakMap(); // ctx -> { wokeAt, clockAt, clockTime, epoch }
let epoch = 0; // goes up each time the page is put away or comes back
let lastRebuildAt = -Infinity;
let speechBusySince = 0;
let playbackAsked = false;

const nowMs = () => (typeof performance !== "undefined" && performance.now ? performance.now() : Date.now());

function noteFor(ctx) {
  let n = notes.get(ctx);
  if (!n) {
    n = { wokeAt: 0, clockAt: 0, clockTime: 0, epoch: -1 };
    notes.set(ctx, n);
  }
  return n;
}

/**
 * iPhone: play the game's sound like a video's, so the ringer's silent
 * switch doesn't mute it. Only where the phone offers it; once per page.
 */
export function preferPlayback(nav = typeof navigator !== "undefined" ? navigator : null) {
  if (playbackAsked) return;
  playbackAsked = true;
  try {
    if (nav && nav.audioSession && nav.audioSession.type !== "playback") nav.audioSession.type = "playback";
  } catch {
    /* older phone: nothing to set */
  }
}

/**
 * Wakes the sound from any sleep but "closed". Call it inside every tap.
 * Returns the same engine, for chaining.
 */
export function wakeAudio(ctx, now = nowMs()) {
  if (!ctx) return ctx;
  preferPlayback();
  const n = noteFor(ctx);
  const state = ctx.state;
  if (state === "running") {
    n.wokeAt = 0;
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
 * still asleep a while after the first wake try, or "running" with a clock
 * that has stopped moving.
 */
export function audioIsStuck(ctx, now = nowMs()) {
  if (!ctx) return false;
  if (now - lastRebuildAt < REBUILD_GAP_MS) return false;
  const state = ctx.state;
  if (state === "closed") return true;
  const n = notes.get(ctx);
  if (!n) return false;
  if (state !== "running") return Boolean(n.wokeAt) && now - n.wokeAt >= STUCK_MS;
  if (n.epoch !== epoch) return false; // the page was away since the last look
  const gap = now - n.clockAt;
  if (gap < CLOCK_CHECK_MS) return false;
  const moved = (ctx.currentTime - n.clockTime) * 1000;
  return moved < gap * CLOCK_MIN_SHARE;
}

/** Lets go of a stuck engine quietly, and notes when, so it isn't replaced again at once. */
export function retireAudio(ctx, now = nowMs()) {
  lastRebuildAt = now;
  if (!ctx) return;
  notes.delete(ctx);
  try {
    const p = ctx.close?.();
    if (p && typeof p.catch === "function") p.catch(() => {});
  } catch {
    /* already gone */
  }
}

/** True when a sound can be played now: running, or woken in this very tap. */
export function canPlay(ctx, now = nowMs()) {
  if (!ctx) return false;
  if (ctx.state === "running") return true;
  if (ctx.state === "closed") return false;
  const n = notes.get(ctx);
  return Boolean(n && n.wokeAt) && now - n.wokeAt < JUST_WOKE_MS;
}

/**
 * The phone's own voice: un-pause it, and clear a line stuck "talking"
 * across taps for longer than any line lasts. Call it inside every tap.
 */
export function wakeSpeech(synth = typeof window !== "undefined" && "speechSynthesis" in window ? window.speechSynthesis : null, now = nowMs()) {
  if (!synth) return;
  try {
    if (synth.paused) synth.resume();
    if (synth.speaking || synth.pending) {
      if (!speechBusySince) speechBusySince = now;
      else if (now - speechBusySince >= SPEECH_STUCK_MS) {
        speechBusySince = 0;
        synth.cancel();
      }
    } else {
      speechBusySince = 0;
    }
  } catch {
    /* no speech on this phone */
  }
}

/**
 * The page was put away or came back (lock screen, another app, the back
 * button): the next tap times the clock afresh, and the phone's voice
 * starts clean, since a line left from before can block every new one.
 */
export function pageMoved(shown, synth = typeof window !== "undefined" && "speechSynthesis" in window ? window.speechSynthesis : null) {
  epoch++;
  speechBusySince = 0;
  if (!shown || !synth) return;
  try {
    if (synth.paused) synth.resume();
    if (synth.speaking || synth.pending) synth.cancel();
  } catch {
    /* no speech on this phone */
  }
}

/**
 * Runs `onTap` at the very start of every tap or key press on the page,
 * before the page's own handlers, so sound is awake by the time they play.
 */
export function onEveryTap(onTap, doc = typeof document !== "undefined" ? document : null) {
  if (!doc || typeof onTap !== "function") return () => {};
  const run = () => {
    try { onTap(); } catch { /* never block the tap */ }
  };
  const opts = { capture: true, passive: true };
  doc.addEventListener("pointerdown", run, opts);
  doc.addEventListener("keydown", run, opts);
  return () => {
    doc.removeEventListener("pointerdown", run, opts);
    doc.removeEventListener("keydown", run, opts);
  };
}

/** For tests only: forget the clock, rebuild and speech timers. */
export function _resetForTests() {
  epoch = 0;
  lastRebuildAt = -Infinity;
  speechBusySince = 0;
  playbackAsked = false;
}

if (typeof document !== "undefined" && typeof document.addEventListener === "function") {
  document.addEventListener("visibilitychange", () => pageMoved(!document.hidden));
  if (typeof addEventListener === "function") {
    // Back from the browser's back-and-forward memory: sound from before may be dead.
    addEventListener("pageshow", (e) => { if (e && e.persisted) pageMoved(true); });
  }
}
