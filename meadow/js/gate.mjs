/* =========================================================
   Grown-up buttons: a double tap.
   Home, settings, mute, play again and record open only on two taps
   on the same button within DOUBLE_TAP_MS. The first tap lights the
   button (a glow and a half-filled ring) and nothing else happens, so
   a toddler's single pokes stay in the game. A tap anywhere else turns
   the light off again, so taps hopping around the screen can't open it.
   If the second tap doesn't come, onSingleTap runs (a small hint saying
   "grown-ups: double tap").
   Shared by Meadow Day, Dhol and Rhymes.
   ========================================================= */

import { doubleTapStep, DOUBLE_TAP_MS } from "./logic.mjs?v=14";

const gates = new Set();
let watching = false;

/*
 * The second tap opens a panel on pointerdown, and the same finger sends a
 * click when it lifts. That click lands on the panel that just opened: in
 * Meadow Day the "Home page" button sits right under ⚙, so a grown-up's
 * double tap for settings went to the home page instead. The one click that
 * follows the opening tap is dropped. The finger may stay down a while, so
 * the wait runs from when it lifts; a cancelled touch sends no click, so the
 * wait ends there.
 */
export const CLICK_AFTER_OPEN_MS = 400; // after the finger lifts
export const LONGEST_HOLD_MS = 3000; // stop waiting even if no lift is seen
export function dropFollowingClick(doc, ms = CLICK_AFTER_OPEN_MS, longest = LONGEST_HOLD_MS) {
  if (!doc || !doc.addEventListener || !doc.removeEventListener) return;
  let timer = 0;
  const off = () => {
    clearTimeout(timer);
    doc.removeEventListener("click", drop, true);
    doc.removeEventListener("pointerup", lifted, true);
    doc.removeEventListener("pointercancel", off, true);
  };
  const drop = (e) => {
    e.preventDefault();
    e.stopPropagation();
    off();
  };
  const lifted = () => {
    clearTimeout(timer);
    timer = setTimeout(off, ms);
  };
  doc.addEventListener("click", drop, true);
  doc.addEventListener("pointerup", lifted, true);
  doc.addEventListener("pointercancel", off, true);
  timer = setTimeout(off, longest);
}

/** Any touch that isn't on a lit button turns every lit button off. */
function watchOtherTaps(doc) {
  if (watching || !doc || !doc.addEventListener) return;
  watching = true;
  doc.addEventListener(
    "pointerdown",
    (e) => {
      for (const g of gates) {
        if (!(g.btn === e.target || (g.btn.contains && g.btn.contains(e.target)))) g.disarm();
      }
    },
    true
  );
}

/**
 * Make `btn` open `onOpen` on a double tap. `onSingleTap` (optional) runs
 * when a first tap isn't followed by a second in time. Returns the gate
 * ({ btn, tap, disarm }) for tests.
 */
export function doubleTapGate(btn, onOpen, onSingleTap = null, opts = {}) {
  const now = opts.now || (() => Date.now());
  const doc = "doc" in opts ? opts.doc : globalThis.document;
  const windowMs = opts.windowMs || DOUBLE_TAP_MS;
  let armedAt = 0;
  let timer = 0;
  const ring = btn.querySelector ? btn.querySelector(".gate-ring") : null;
  const setRing = (p) => ring && ring.style.setProperty("--p", String(p));

  const disarm = () => {
    clearTimeout(timer);
    timer = 0;
    armedAt = 0;
    btn.classList.remove("armed");
    setRing(0);
  };

  const tap = (e) => {
    if (e && e.preventDefault) e.preventDefault();
    const t = now();
    const step = doubleTapStep(armedAt, t, windowMs);
    if (step === "wait") return;
    if (step === "open") {
      disarm();
      if (e && e.type === "pointerdown") dropFollowingClick(doc);
      onOpen();
      return;
    }
    // First tap: light this button only, and wait for the second.
    for (const g of gates) if (g.btn !== btn) g.disarm();
    clearTimeout(timer);
    armedAt = t;
    btn.classList.add("armed");
    setRing(0.5);
    timer = setTimeout(() => {
      disarm();
      if (onSingleTap) onSingleTap();
    }, windowMs);
  };

  btn.addEventListener("pointerdown", tap);
  btn.addEventListener("contextmenu", (e) => e.preventDefault());
  btn.addEventListener("keydown", (e) => {
    if ((e.key === "Enter" || e.key === " ") && !e.repeat) tap(e);
  });

  const gate = { btn, tap, disarm };
  gates.add(gate);
  watchOtherTaps(doc);
  return gate;
}
