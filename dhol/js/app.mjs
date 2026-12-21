/* =========================================================
   Dhol dance party: its own page.
   Every tap on the big dhol is a beat and all eight meadow friends
   dance one step to it. The sound and the step start on the finger's
   touch (pointerdown), so it feels instant even on a cheap phone.
   No timers on screen, no scores, no failure sounds. Nothing leaves
   the phone.
   ========================================================= */

import { doubleTapGate } from "../../meadow/js/gate.mjs?v=2";
import { characterSVG, setState, tapMove } from "../../meadow/js/characters.mjs?v=3";
import { tapNotes } from "../../meadow/js/sounds.mjs?v=8";
import { dholSVG, manjiraSVG } from "./art.mjs?v=1";
import {
  DANCERS, REST_AFTER_MS, ROLL_HOLD_MS, ROLL_STEP_MS, CHEER_MS, NUDGE_AFTER_MS, WELCOME, SETTINGS_KEY,
  beatSide, beatTempo, recentBeats, danceMode, stepSide, beatHasChing, nudgeDue, rollOver,
  beatSound, chingSound, rollSound, normalizeDholSettings, confettiPieces,
  friendLine, hasHindiVoice, onPhoneVoices, lineLanguage, pickFriendVoice, canSayLine, lineTimeoutMs,
  FRIEND_VOICE_RATE, FRIEND_VOICE_PITCH, FRIEND_VOICE_VOLUME, FRIEND_VOICE_QUIET,
  GROOVES, BURST_CONFETTI, grooveFor, grooveChanged, grooveHasChing, grooveEcho
} from "./logic.mjs?v=2";
import { wakeAudio, audioIsStuck, retireAudio, canPlay, wakeSpeech, onEveryTap } from "../../js/sound-wake.mjs?v=1";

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
  // Sound put to sleep by the lock screen, a call or a long break and
  // never woken: let it go and make a new one, inside this tap.
  if (ctx && audioIsStuck(ctx)) {
    retireAudio(ctx);
    ctx = null;
  }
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
  // iPhone can leave sound "interrupted" (a call, Siri, the lock screen): wake it from any sleep.
  wakeAudio(ctx);
  return ctx;
}

// Every tap checks the sound first, even a tap that plays nothing itself.
onEveryTap(() => {
  if (ctx) ensureAudio();
  wakeSpeech();
});

function playParts(parts) {
  // Also right after a wake in this tap, so the first tap after a break is heard.
  if (!canPlay(ctx)) return;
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

/* ---------------- friends talk, in the phone's own voice ---------------- */

const synth = "speechSynthesis" in window ? window.speechSynthesis : null;
let voices = [];
const refreshVoices = () => { try { voices = synth.getVoices() || []; } catch { voices = []; } };
if (synth) {
  refreshVoices();
  synth.addEventListener?.("voiceschanged", refreshVoices);
  if (!synth.addEventListener) synth.onvoiceschanged = refreshVoices; // older Safari
}

let lineTurn = 0;
let talking = false;
let lastLineEndedAt = 0;
let lineTimer = 0;
let currentLine = null; // kept so the phone doesn't drop its "ended" event
const linesPerFriend = {};

function lineDone() {
  currentLine = null;
  clearTimeout(lineTimer);
  if (!talking) return;
  talking = false;
  lastLineEndedAt = Date.now();
}

/**
 * This friend says its next line, unless a friend is still talking.
 * Only the phone's own voices are used, so the words never leave it.
 */
function sayLine(id) {
  if (!synth || typeof SpeechSynthesisUtterance === "undefined") return;
  if (!voices.length) refreshVoices();
  if (!canSayLine(talking || synth.speaking || synth.pending, lastLineEndedAt, Date.now())) return;
  const count = linesPerFriend[id] || 0;
  const line = friendLine(id, count);
  if (!line) return;
  const lang = lineLanguage(lineTurn, hasHindiVoice(voices));
  const v = pickFriendVoice(voices, lang);
  if (!v) return; // no voice on this phone: the boop and the move are enough
  linesPerFriend[id] = count + 1;
  lineTurn++;
  const text = line[lang];
  const u = new SpeechSynthesisUtterance(text);
  u.voice = v;
  u.lang = v.lang;
  u.rate = FRIEND_VOICE_RATE;
  u.pitch = FRIEND_VOICE_PITCH;
  u.volume = settings.quiet ? FRIEND_VOICE_QUIET : FRIEND_VOICE_VOLUME;
  // A late "ended" from an older line must not end this one.
  const end = () => { if (currentLine === u) lineDone(); };
  u.onend = end;
  u.onerror = end;
  currentLine = u;
  talking = true;
  // Some Android phones never say a line has ended: don't wait forever.
  clearTimeout(lineTimer);
  lineTimer = setTimeout(end, lineTimeoutMs(text));
  try { synth.speak(u); } catch { lineDone(); }
}

/**
 * iPhone only lets a page talk after a real tap has ended. The grown-up's
 * Play tap says one silent space, so the friends can talk from then on.
 */
function unlockSpeech() {
  if (!synth || typeof SpeechSynthesisUtterance === "undefined") return;
  if (!voices.length) refreshVoices();
  const v = onPhoneVoices(voices)[0];
  if (!v) return; // no voice on the phone: nothing to unlock, nothing sent anywhere
  const u = new SpeechSynthesisUtterance(" ");
  u.voice = v;
  u.lang = v.lang;
  u.volume = 0;
  try { synth.speak(u); } catch { /* no speech on this phone */ }
}

/** Stop any friend mid-line (grown-ups panel, going home, phone put away). */
function hush() {
  if (synth && (talking || synth.speaking || synth.pending)) {
    try { synth.cancel(); } catch { /* nothing to stop */ }
  }
  lineDone();
}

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
    // Tapping a friend: a little move and its own soft boop, every time,
    // then a short friendly line in Hindi or English.
    d.addEventListener("pointerdown", () => {
      ensureAudio();
      tapMove(d);
      playParts(notesToParts(tapNotes(id)));
      activity();
      sayLine(id);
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
/** The child's own taps on the dhol and manjira (not the welcome tune). */
let childBeats = 0;
let groove = 0;
const lessMotion = () => window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;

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

/** Every few of the child's taps: a new groove, new lights, a little burst. */
function setGroove(g) {
  groove = g;
  GROOVES.forEach((_, i) => party.classList.toggle(`groove-${i}`, i === g));
}

function grooveBurst() {
  document.querySelectorAll(".dancer").forEach((d) => setState(d, "is-happy", 700));
  if (lessMotion()) return;
  const lights = party.querySelector(".lights");
  lights?.animate?.(
    [{ transform: "scale(1)" }, { transform: "scale(1.06)" }, { transform: "scale(1)" }],
    { duration: 500, easing: "ease-out" }
  );
  confetti(BURST_CONFETTI);
}

/** One beat: the sound, a squash of the drum, and a dance step for everyone. */
function beat(side, { ching = false, from = dhol, child = true } = {}) {
  const now = Date.now();
  ensureAudio();
  beatCount++;
  let burst = false;
  if (child) {
    childBeats++;
    if (grooveChanged(childBeats)) {
      setGroove(grooveFor(childBeats));
      burst = true;
    }
  }
  if (side !== "ching") playParts(beatSound(side, settings.quiet));
  const grooveChing = groove === 0 ? beatHasChing(beatCount) : grooveHasChing(groove, beatCount);
  if (ching || grooveChing) playParts(chingSound(settings.quiet));

  beats = recentBeats([...beats, now], now);
  // The groove's soft echo hit, halfway to the next beat at the child's speed.
  if (child) playParts(grooveEcho(groove, side, beatTempo(beats), settings.quiet));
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
  // The burst waits until this tap's frame is drawn, so the tap stays instant.
  if (burst) requestAnimationFrame(() => setTimeout(grooveBurst, 0));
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

let confettiTimer = 0;
function confetti(count) {
  const box = $("confetti");
  box.innerHTML = "";
  for (const c of confettiPieces(count)) {
    const s = document.createElement("span");
    s.style.left = `${c.x}%`;
    s.style.setProperty("--hue", String(c.hue));
    s.style.setProperty("--spin", `${c.spin}deg`);
    s.style.animationDelay = `${c.delay}ms`;
    box.appendChild(s);
  }
  clearTimeout(confettiTimer);
  confettiTimer = setTimeout(() => { box.innerHTML = ""; }, 2200);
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
    if (started && !rolling) beat(w.side, { ching: !!w.ching, child: false });
  }, 300 + w.at));
}
function stopWelcome() {
  welcomeTimers.forEach(clearTimeout);
  welcomeTimers = [];
}

$("playBtn").addEventListener("click", () => {
  ensureAudio();
  unlockSpeech();
  started = true;
  $("start").hidden = true;
  party.classList.add("is-on");
  activity();
  welcome();
});

/* ---------------- grown-up buttons (double tap, see meadow/js/gate.mjs) ---------------- */

let hintTimer = 0;
function showHint() {
  const h = $("holdHint");
  h.hidden = false;
  clearTimeout(hintTimer);
  hintTimer = setTimeout(() => { h.hidden = true; }, 2500);
}

function stopAll() {
  stopWelcome();
  hush();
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

doubleTapGate($("homeGate"), goHome, showHint);
doubleTapGate($("grownGate"), openGrownUps, showHint);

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
