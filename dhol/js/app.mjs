/* =========================================================
   Dhol dance party: its own page.
   Every tap on the big dhol is a beat and all eight meadow friends
   dance one step to it. The sound and the step start on the finger's
   touch (pointerdown), so it feels instant even on a cheap phone.
   No timers on screen, no scores, no failure sounds. Nothing leaves
   the phone.
   ========================================================= */

import { gateProgress, GATE_HOLD_MS } from "../../meadow/js/logic.mjs?v=13";
import { characterSVG, setState, tapMove } from "../../meadow/js/characters.mjs?v=2";
import { tapNotes } from "../../meadow/js/sounds.mjs?v=8";
import { dholSVG, manjiraSVG } from "./art.mjs?v=1";
import {
  DANCERS, REST_AFTER_MS, ROLL_HOLD_MS, ROLL_STEP_MS, CHEER_MS, NUDGE_AFTER_MS, WELCOME, SETTINGS_KEY,
  beatSide, beatTempo, recentBeats, danceMode, stepSide, beatHasChing, nudgeDue, rollOver,
  beatSound, chingSound, rollSound, normalizeDholSettings, confettiPieces
} from "./logic.mjs?v=1";

const $ = (id) => document.getElementById(id);
const party = $("party");
const dhol = $("dhol");
const manjira = $("manjira");

/* ---------------- settings (this phone only) ---------------- */

function loadSettings() {
  try {
    return normalizeDholSettings(JSON.parse(localStorage.getItem(SETTINGS_KEY) || "{}"));
  } catch {
    return normalizeDholSettings({});
  }
}
let settings = loadSettings();
function saveSettings() {
  try { localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings)); } catch { /* private mode */ }
}

/* ---------------- sound, made in code ---------------- */

let ctx = null;
let master = null;
let noise = null;

function ensureAudio() {
  if (!ctx) {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    try { ctx = new AC({ latencyHint: "interactive" }); } catch { ctx = new AC(); }
    master = ctx.createGain();
    master.gain.value = 0.9;
    master.connect(ctx.destination);
    // One short buffer of soft noise, made once and reused for every slap.
    noise = ctx.createBuffer(1, Math.floor(ctx.sampleRate * 0.5), ctx.sampleRate);
    const d = noise.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  }
  if (ctx.state === "suspended") ctx.resume().catch(() => {});
  return ctx;
}

function playParts(parts) {
  if (!ctx || ctx.state !== "running") return;
  const t0 = ctx.currentTime + 0.003;
  for (const p of parts) {
    const t = t0 + p.start;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(p.gain, t + p.attack);
    g.gain.exponentialRampToValueAtTime(0.0005, t + p.dur);
    g.connect(master);
    if (p.kind === "noise") {
      const src = ctx.createBufferSource();
      src.buffer = noise;
      const f = ctx.createBiquadFilter();
      f.type = p.filter;
      f.frequency.value = p.freq;
      src.connect(f);
      f.connect(g);
      src.start(t, Math.random() * 0.4, p.dur + 0.02);
    } else {
      const o = ctx.createOscillator();
      o.type = p.wave;
      o.frequency.setValueAtTime(p.freq, t);
      o.frequency.exponentialRampToValueAtTime(p.to, t + p.dur);
      o.connect(g);
      o.start(t);
      o.stop(t + p.dur + 0.02);
    }
  }
}

/** Meadow Day's soft tap notes use a different shape; turn them into parts. */
const notesToParts = (notes) => notes.map((n) => ({ kind: "tone", ...n, gain: n.gain * (settings.quiet ? 0.5 : 1) }));

/* ---------------- the dancers ---------------- */

function drawDancers() {
  const box = $("dancers");
  box.innerHTML = "";
  DANCERS.forEach((id, i) => {
    const d = document.createElement("button");
    d.type = "button";
    d.className = `dancer dancer-${id}`;
    d.style.setProperty("--i", String(i));
    d.setAttribute("aria-label", id);
    d.innerHTML = characterSVG(id);
    // Tapping a friend: a little move and its own soft boop, every time.
    d.addEventListener("pointerdown", () => {
      ensureAudio();
      tapMove(d);
      playParts(notesToParts(tapNotes(id)));
      activity();
    });
    box.appendChild(d);
  });
}

/* ---------------- the party's state ---------------- */

let started = false;
let beats = [];
let beatCount = 0;
let lastBeatAt = 0;
let lastActivityAt = Date.now();
let restTimer = 0;
let nudgeTimer = 0;
let rolling = false;

function setMode(mode) {
  party.classList.toggle("is-waiting", mode === "wait");
  party.classList.toggle("is-dancing", mode === "dance");
  party.classList.toggle("is-resting", mode === "rest");
  party.classList.toggle("is-spinning", mode === "spin");
}

function activity() {
  lastActivityAt = Date.now();
  dhol.classList.remove("is-nudge");
  clearTimeout(nudgeTimer);
  nudgeTimer = setTimeout(checkNudge, NUDGE_AFTER_MS);
}

function checkNudge() {
  if (!started || document.hidden) return;
  if (nudgeDue(lastActivityAt, Date.now(), rolling)) {
    dhol.classList.remove("is-nudge");
    void dhol.offsetWidth;
    dhol.classList.add("is-nudge");
  }
  nudgeTimer = setTimeout(checkNudge, NUDGE_AFTER_MS);
}

/** One beat: the sound, a squash of the drum, and a dance step for everyone. */
function beat(side, { ching = false, from = dhol } = {}) {
  const now = Date.now();
  ensureAudio();
  beatCount++;
  if (side !== "ching") playParts(beatSound(side, settings.quiet));
  if (ching || beatHasChing(beatCount)) playParts(chingSound(settings.quiet));

  beats = recentBeats([...beats, now], now);
  lastBeatAt = now;
  party.style.setProperty("--beat", `${beatTempo(beats)}ms`);
  // Two step classes that take turns: switching class restarts the CSS
  // animation without forcing a layout on all eight friends.
  const s = stepSide(beatCount);
  party.classList.toggle("step-l", s === "l");
  party.classList.toggle("step-r", s === "r");
  party.classList.toggle("light-a", s === "l");
  if (!rolling) setMode("dance");

  bump(from, side);
  activity();
  clearTimeout(restTimer);
  restTimer = setTimeout(() => {
    if (!rolling) setMode(danceMode(lastBeatAt, Date.now()));
  }, REST_AFTER_MS + 20);
}

function bump(el, side) {
  if (!el.animate) return;
  const lean = side === "tak" ? 4 : side === "dhum" ? -4 : 0;
  el.animate(
    [
      { transform: "scale(1, 1) rotate(0deg)" },
      { transform: `scale(1.08, 0.9) rotate(${lean}deg)` },
      { transform: "scale(1, 1) rotate(0deg)" }
    ],
    { duration: 170, easing: "ease-out" }
  );
}

/* ---------------- the drum roll ---------------- */

let holdTimer = 0;
let rollTimer = 0;
let rollStartedAt = 0;
let rollStroke = 0;
const dholFingers = new Set();

function startRoll() {
  if (rolling) return;
  rolling = true;
  rollStartedAt = Date.now();
  rollStroke = 0;
  setMode("spin");
  dhol.classList.add("is-rolling");
  const step = () => {
    if (!rolling) return;
    if (rollOver(rollStartedAt, Date.now())) return endRoll();
    playParts(rollSound(rollStroke++, settings.quiet));
    lastBeatAt = Date.now();
    rollTimer = setTimeout(step, ROLL_STEP_MS);
  };
  step();
}

function endRoll() {
  clearTimeout(holdTimer);
  if (!rolling) return;
  rolling = false;
  clearTimeout(rollTimer);
  dhol.classList.remove("is-rolling");
  // The big finish: dhum + ching, everyone cheers, a little confetti.
  playParts(beatSound("dhum", settings.quiet));
  playParts(chingSound(settings.quiet));
  setMode("dance");
  lastBeatAt = Date.now();
  document.querySelectorAll(".dancer").forEach((d) => setState(d, "is-happy", CHEER_MS));
  confetti();
  activity();
  clearTimeout(restTimer);
  restTimer = setTimeout(() => setMode(danceMode(lastBeatAt, Date.now())), REST_AFTER_MS + 20);
}

function confetti() {
  const box = $("confetti");
  box.innerHTML = "";
  for (const c of confettiPieces()) {
    const s = document.createElement("span");
    s.style.left = `${c.x}%`;
    s.style.setProperty("--hue", String(c.hue));
    s.style.setProperty("--spin", `${c.spin}deg`);
    s.style.animationDelay = `${c.delay}ms`;
    box.appendChild(s);
  }
  setTimeout(() => { box.innerHTML = ""; }, 2200);
}

/* ---------------- dhol and manjira input ---------------- */

dhol.addEventListener("pointerdown", (e) => {
  e.preventDefault();
  if (!started) return;
  stopWelcome();
  const r = dhol.getBoundingClientRect();
  beat(beatSide(e.clientX, r.left, r.width));
  dholFingers.add(e.pointerId);
  try { dhol.setPointerCapture(e.pointerId); } catch { /* old browsers */ }
  clearTimeout(holdTimer);
  holdTimer = setTimeout(() => {
    if (dholFingers.has(e.pointerId)) startRoll();
  }, ROLL_HOLD_MS);
});
const dholUp = (e) => {
  dholFingers.delete(e.pointerId);
  if (dholFingers.size === 0) {
    clearTimeout(holdTimer);
    endRoll();
  }
  // Some phones only allow sound after the finger lifts: make sure it's on.
  if (started) ensureAudio();
};
dhol.addEventListener("pointerup", dholUp);
dhol.addEventListener("pointercancel", dholUp);
dhol.addEventListener("lostpointercapture", dholUp);
dhol.addEventListener("contextmenu", (e) => e.preventDefault());
dhol.addEventListener("keydown", (e) => {
  if ((e.key === "Enter" || e.key === " ") && !e.repeat && started) { e.preventDefault(); beat(e.key === " " ? "tak" : "dhum"); }
});

manjira.addEventListener("pointerdown", (e) => {
  e.preventDefault();
  if (!started) return;
  stopWelcome();
  beat("ching", { ching: true, from: manjira });
});
manjira.addEventListener("keydown", (e) => {
  if ((e.key === "Enter" || e.key === " ") && !e.repeat && started) { e.preventDefault(); beat("ching", { ching: true, from: manjira }); }
});

/* ---------------- start ---------------- */

let welcomeTimers = [];
/** A little tune on start, so the child sees what a beat does. Stops at her first tap. */
function welcome() {
  welcomeTimers = WELCOME.map((w) => setTimeout(() => {
    if (started && !rolling) beat(w.side, { ching: !!w.ching });
  }, 300 + w.at));
}
function stopWelcome() {
  welcomeTimers.forEach(clearTimeout);
  welcomeTimers = [];
}

$("playBtn").addEventListener("click", () => {
  ensureAudio();
  started = true;
  $("start").hidden = true;
  party.classList.add("is-on");
  activity();
  welcome();
});

/* ---------------- grown-up gates (press and hold) ---------------- */

function holdGate(btn, onOpen, onShortPress) {
  let startAt = 0;
  let raf = 0;
  const ring = btn.querySelector(".gate-ring");
  const set = (p) => ring && ring.style.setProperty("--p", String(p));
  const step = () => {
    const p = gateProgress(Date.now() - startAt, GATE_HOLD_MS);
    set(p);
    if (p >= 1) { cancel(); onOpen(); return; }
    raf = requestAnimationFrame(step);
  };
  const begin = (e) => {
    e.preventDefault();
    if (raf) return;
    startAt = Date.now();
    btn.classList.add("holding");
    raf = requestAnimationFrame(step);
  };
  const cancel = () => {
    cancelAnimationFrame(raf);
    raf = 0;
    btn.classList.remove("holding");
    set(0);
  };
  const release = () => {
    const was = raf !== 0;
    cancel();
    if (was && onShortPress) onShortPress();
  };
  btn.addEventListener("pointerdown", begin);
  btn.addEventListener("pointerup", release);
  btn.addEventListener("pointerleave", cancel);
  btn.addEventListener("pointercancel", cancel);
  btn.addEventListener("contextmenu", (e) => e.preventDefault());
  btn.addEventListener("keydown", (e) => { if ((e.key === "Enter" || e.key === " ") && !e.repeat) begin(e); });
  btn.addEventListener("keyup", release);
}

let hintTimer = 0;
function showHint() {
  const h = $("holdHint");
  h.hidden = false;
  clearTimeout(hintTimer);
  hintTimer = setTimeout(() => { h.hidden = true; }, 2500);
}

function stopAll() {
  stopWelcome();
  dholFingers.clear();
  clearTimeout(holdTimer);
  if (rolling) {
    rolling = false;
    clearTimeout(rollTimer);
    dhol.classList.remove("is-rolling");
  }
}

function goHome() {
  stopAll();
  window.location.href = "../";
}

function showQuiet() {
  $("quietBtn").setAttribute("aria-pressed", String(settings.quiet));
}

function openGrownUps() {
  stopAll();
  showQuiet();
  $("grownPanel").hidden = false;
}

$("quietBtn").addEventListener("click", () => {
  settings = { ...settings, quiet: !settings.quiet };
  saveSettings();
  showQuiet();
  ensureAudio();
  playParts(beatSound("dhum", settings.quiet)); // hear the new level
});
$("grownClose").addEventListener("click", () => { $("grownPanel").hidden = true; });

holdGate($("homeGate"), goHome, showHint);
holdGate($("grownGate"), openGrownUps, showHint);

document.addEventListener("visibilitychange", () => {
  if (document.hidden) {
    stopAll();
    if (ctx && ctx.state === "running") ctx.suspend().catch(() => {});
  }
});

/* ---------------- draw ---------------- */

dhol.innerHTML = dholSVG();
manjira.innerHTML = manjiraSVG();
$("startArt").innerHTML = `<span class="start-friend">${characterSVG("monkey")}</span><span class="start-dhol">${dholSVG()}</span><span class="start-friend">${characterSVG("elephant")}</span>`;
drawDancers();
setMode("wait");
