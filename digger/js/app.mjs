/* =========================================================
   Digger yard: its own page.
   Every tap on the digger (or the sand) is a scoop: the arm swings
   down, fills its bucket and tips the sand into the truck, and the
   scoop is counted out loud. Three scoops fill the truck; it honks and
   drives off, and the house for the animals grows a step. Three loads
   finish the house, and three Meadow Day friends look out of it.
   The reaction starts on the finger's touch (pointerdown), so it feels
   instant even on a cheap phone. No timers on screen, no scores, no
   failure sounds. Nothing leaves the phone.
   ========================================================= */

import { doubleTapGate } from "../../meadow/js/gate.mjs?v=2";
import { characterSVG } from "../../meadow/js/characters.mjs?v=3";
import { chooseVoice } from "../../meadow/js/logic.mjs?v=14";
import { ANIMALS, HINDI_SPEECH } from "../../meadow/js/data.mjs?v=5";
import { tapNotes } from "../../meadow/js/sounds.mjs?v=9";
import { diggerSVG, armSVG, bucketSVG, bucketLoadSVG, truckSVG, mixerSVG, drumSVG, sandSVG, houseSVG } from "./art.mjs?v=1";
import {
  SCOOP_MS, SAND_LANDS_MS, TRUCK_WAIT_MS, TRUCK_TRIP_MS, HOUSE_GROWS_MS, GROWN_LINE, SETTINGS_KEY,
  newYard, scoop, houseColour, friendsFor, countLines, machineLines, sayLines, soundParts,
  normalizeDiggerSettings, meadowLang, armReach
} from "./logic.mjs?v=1";
import { wakeAudio, audioIsStuck, retireAudio, canPlay, wakeSpeech, onEveryTap } from "../../js/sound-wake.mjs?v=1";

const $ = (id) => document.getElementById(id);
const yardEl = $("yard");
const diggerEl = $("digger");
const sandEl = $("sand");
const truckEl = $("truck");
const mixerEl = $("mixer");
const siteEl = $("site");
const armEl = $("arm");

/* ---------------- settings (this phone only) ---------------- */

function loadSettings() {
  try {
    return normalizeDiggerSettings(JSON.parse(localStorage.getItem(SETTINGS_KEY) || "{}"));
  } catch {
    return normalizeDiggerSettings({});
  }
}
let settings = loadSettings();
function saveSettings() {
  try { localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings)); } catch { /* private mode */ }
}
/** The family's language and voices, from Meadow Day's settings on this phone. */
function meadow() {
  try {
    const raw = localStorage.getItem("meadowDay.settings") || "{}";
    const s = JSON.parse(raw) || {};
    return { lang: meadowLang(raw), voiceHi: typeof s.voiceHi === "string" ? s.voiceHi : "", voiceEn: typeof s.voiceEn === "string" ? s.voiceEn : "" };
  } catch {
    return { lang: "both", voiceHi: "", voiceEn: "" };
  }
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
    // One short buffer of soft noise, made once and reused (sand, mixer).
    noise = ctx.createBuffer(1, Math.floor(ctx.sampleRate * 0.8), ctx.sampleRate);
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
      src.start(t, 0, p.dur + 0.02);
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
const play = (name) => playParts(soundParts(name, settings.quiet));

/* ---------------- words, with the phone's own voice ---------------- */

let voices = [];
function refreshVoices() {
  if ("speechSynthesis" in window) voices = window.speechSynthesis.getVoices() || [];
}
if ("speechSynthesis" in window) {
  refreshVoices();
  window.speechSynthesis.addEventListener?.("voiceschanged", refreshVoices);
}
/** Only voices the phone calls its own, and only a Hindi voice for Hindi words. */
const onPhone = (lang) => voices.filter((v) => v && v.localService !== false && (lang !== "hi" || /^hi/i.test(String(v.lang || ""))));

/**
 * Say some lines with the phone's own voice. The game's own lines (the
 * count, the truck going, the house ready) wait their turn, so "Three!"
 * is never cut off; `interrupt` is only for a tap on a friend in the house.
 * A machine's name (`ifQuiet`) is only said when nothing else is talking.
 */
function say(lines, { interrupt = false, ifQuiet = false } = {}) {
  if (!started || document.hidden || !("speechSynthesis" in window)) return;
  const synth = window.speechSynthesis;
  if (!voices.length) refreshVoices();
  const busy = synth.speaking || synth.pending;
  if (ifQuiet && busy) return;
  // Only cancel when something is talking: on iPhone a cancel straight before a new line can swallow it.
  if (interrupt && busy) synth.cancel();
  const prefs = meadow();
  for (const line of lines) {
    const voice = chooseVoice(onPhone(line.lang), line.lang, line.lang === "hi" ? prefs.voiceHi : prefs.voiceEn);
    if (!voice) continue;
    const u = new SpeechSynthesisUtterance(line.text);
    u.voice = voice;
    u.lang = voice.lang;
    u.rate = 0.85;
    u.pitch = 1.1;
    u.volume = settings.quiet ? 0.6 : 1;
    synth.speak(u);
  }
}
function hush() {
  if ("speechSynthesis" in window) {
    const synth = window.speechSynthesis;
    if (synth.speaking || synth.pending) synth.cancel();
  }
}

/* ---------------- drawing ---------------- */

const animalEn = Object.fromEntries(ANIMALS.map((a) => [a.id, a.en]));

function drawHouse() {
  const friends = friendsFor(yard.houses);
  siteEl.innerHTML =
    houseSVG(houseColour(yard.houses)) +
    friends
      .map(
        (id) => `<button class="house-friend" type="button" data-friend="${id}"><span class="sr-only">${animalEn[id]}</span> <span class="sr-only" lang="hi">${HINDI_SPEECH.animal[id]}</span>${characterSVG(id)}</button>`
      )
      .join("");
}

function draw() {
  diggerEl.insertAdjacentHTML("beforeend", diggerSVG());
  sandEl.insertAdjacentHTML("beforeend", sandSVG());
  truckEl.insertAdjacentHTML("beforeend", truckSVG());
  mixerEl.insertAdjacentHTML("beforeend", mixerSVG() + `<span class="drum" aria-hidden="true">${drumSVG()}</span>`);
  armEl.innerHTML = `${armSVG()}<span class="bucket">${bucketSVG()}<span class="bucket-load">${bucketLoadSVG()}</span></span>`;
  drawHouse();
  $("startArt").innerHTML = diggerSVG() + truckSVG();
  $("grownLineEn").textContent = GROWN_LINE.en;
  $("grownLineHi").textContent = GROWN_LINE.hi;
}

/* Where the arm's foot is, and how far it must turn to reach the sand and the truck's bed. */
function placeArm() {
  const y = yardEl.getBoundingClientRect();
  const d = diggerEl.getBoundingClientRect();
  const s = sandEl.getBoundingClientRect();
  const t = truckEl.getBoundingClientRect();
  if (!d.width || !s.width || !t.width) return;
  // The foot sits on the body, just in front of the cab (art: x 60, y 54 of 160 x 120).
  const pivot = { x: d.left + d.width * 0.38 - y.left, y: d.top + d.height * 0.46 - y.top };
  const sand = { x: s.left + s.width * 0.55 - y.left, y: s.top + s.height * 0.35 - y.top };
  const bed = { x: t.left + t.width * 0.3 - y.left, y: t.top + t.height * 0.3 - y.top };
  const reach = armReach(pivot, sand, bed);
  const st = yardEl.style;
  st.setProperty("--arm-x", pivot.x + "px");
  st.setProperty("--arm-y", pivot.y + "px");
  st.setProperty("--arm-len", reach.length + "px");
  st.setProperty("--a-sand", reach.sand + "deg");
  st.setProperty("--a-truck", reach.truck + "deg");
  st.setProperty("--a-rest", Math.round((reach.sand + reach.truck) / 2) + "deg");
}

/* ---------------- the yard's state ---------------- */

let started = false;
let yard = newYard();
let scooping = false;
let truckAway = false;
const timers = new Set();
// What a scoop or a trip still has to do, so a hidden page can finish it at once.
let pending = null;
const later = (fn, ms) => {
  const id = setTimeout(() => {
    timers.delete(id);
    fn();
  }, ms);
  timers.add(id);
};

function replay(el, cls) {
  el.classList.remove(cls);
  void el.offsetWidth; // restart the CSS animation
  el.classList.add(cls);
}

/** One scoop, from the tap: the arm moves at once; the sand lands, is counted, and maybe the truck goes. */
let lastBoing = 0;
function startScoop() {
  if (scooping || truckAway) {
    // Busy: a happy bounce, never a "no". The boing at most every 0.4 s.
    replay(diggerEl, "is-bounce");
    const now = performance.now();
    if (now - lastBoing > 400) {
      lastBoing = now;
      play("boing");
    }
    return;
  }
  scooping = true;
  const step = scoop(yard);
  yard = step.yard;
  pending = step;
  replay(yardEl, "is-scooping");
  play("scoop");
  later(() => {
    truckEl.dataset.load = String(step.count);
    play("pour");
    say(countLines(step.count, meadow().lang));
  }, SAND_LANDS_MS);
  later(() => {
    yardEl.classList.remove("is-scooping");
    scooping = false;
    if (step.full) truckTrip(step);
    else pending = null;
  }, SCOOP_MS);
}

/** The full truck honks, drives off to the house, and comes back empty. */
function truckTrip(step) {
  truckAway = true;
  later(() => {
    play("honk");
    say(sayLines("off", meadow().lang));
    replay(truckEl, "is-trip");
    play("drive");
  }, TRUCK_WAIT_MS);
  later(() => {
    buildStep(step);
    replay(siteEl, "is-growing");
    play(step.done ? "ready" : "build");
    if (step.done) say(sayLines("done", meadow().lang));
  }, TRUCK_WAIT_MS + HOUSE_GROWS_MS);
  later(() => {
    truckEl.classList.remove("is-trip");
    truckAway = false;
    pending = null;
  }, TRUCK_WAIT_MS + TRUCK_TRIP_MS);
}

/** The load reaches the house: the truck is empty and the house grows a step. */
function buildStep(step) {
  if (step.built) return;
  step.built = true;
  truckEl.dataset.load = "0";
  if (step.newHouse) {
    siteEl.classList.remove("is-done");
    drawHouse();
  }
  siteEl.dataset.stage = String(step.stage);
  if (step.done) siteEl.classList.add("is-done");
}

/** The page was hidden mid-scoop or mid-trip: finish it at once, quietly. */
function settle() {
  for (const id of timers) clearTimeout(id);
  timers.clear();
  if (pending) {
    if (pending.full) buildStep(pending);
    else truckEl.dataset.load = String(pending.count);
    pending = null;
  }
  yardEl.classList.remove("is-scooping");
  truckEl.classList.remove("is-trip");
  scooping = false;
  truckAway = false;
}

/* ---------------- taps ---------------- */

const tapped = (el, fn) => {
  el.addEventListener("pointerdown", (e) => {
    e.preventDefault();
    if (!started) return;
    ensureAudio();
    fn(e);
  });
  el.addEventListener("keydown", (e) => {
    if ((e.key === "Enter" || e.key === " ") && !e.repeat && started) {
      e.preventDefault();
      ensureAudio();
      fn(e);
    }
  });
  el.addEventListener("contextmenu", (e) => e.preventDefault());
};

tapped(diggerEl, startScoop);
tapped(sandEl, startScoop);
// Truck and mixer: a burst of taps gives one honk or one turn, not a pile of them.
const MACHINE_REST_MS = 600;
const lastMachineTap = { truck: 0, mixer: 0 };
function machineTap(id) {
  const now = performance.now();
  if (now - lastMachineTap[id] < MACHINE_REST_MS) return false;
  lastMachineTap[id] = now;
  return true;
}
tapped(truckEl, () => {
  if (!truckAway) replay(truckEl, "is-bounce");
  if (!machineTap("truck")) return;
  play("honk");
  say(machineLines("truck", meadow().lang), { ifQuiet: true });
});
tapped(mixerEl, () => {
  if (!machineTap("mixer")) return;
  replay(mixerEl, "is-turning");
  play("mixer");
  say(machineLines("mixer", meadow().lang), { ifQuiet: true });
});
function friendTap(friend) {
  if (!friend || !started || !siteEl.classList.contains("is-done")) return;
  ensureAudio();
  replay(friend, "is-up");
  const id = friend.dataset.friend;
  playParts(tapNotes(id).map((n) => ({ kind: "tone", ...n, gain: n.gain * (settings.quiet ? 0.5 : 1) })));
  const lang = meadow().lang;
  say(lang === "hi" ? [{ lang: "hi", text: HINDI_SPEECH.animal[id] }] : lang === "en" ? [{ lang: "en", text: animalEn[id] }] : [{ lang: "hi", text: HINDI_SPEECH.animal[id] }, { lang: "en", text: animalEn[id] }], { interrupt: true });
}
siteEl.addEventListener("pointerdown", (e) => {
  const friend = e.target.closest?.(".house-friend");
  if (!friend) return;
  e.preventDefault();
  friendTap(friend);
});
siteEl.addEventListener("keydown", (e) => {
  const friend = e.target.closest?.(".house-friend");
  if (friend && (e.key === "Enter" || e.key === " ") && !e.repeat) {
    e.preventDefault();
    friendTap(friend);
  }
});

/* ---------------- start ---------------- */

$("playBtn").addEventListener("click", () => {
  ensureAudio();
  started = true;
  $("start").hidden = true;
  placeArm();
  say(machineLines("digger", meadow().lang));
});

/* ---------------- grown-up buttons (double tap, see meadow/js/gate.mjs) ---------------- */

let hintTimer = 0;
function showHint() {
  const h = $("holdHint");
  h.hidden = false;
  clearTimeout(hintTimer);
  hintTimer = setTimeout(() => { h.hidden = true; }, 2500);
}

function goHome() {
  hush();
  window.location.href = "../";
}

function showQuiet() {
  $("quietBtn").setAttribute("aria-pressed", String(settings.quiet));
}
function openGrownUps() {
  hush();
  showQuiet();
  $("grownPanel").hidden = false;
}

$("quietBtn").addEventListener("click", () => {
  settings = { ...settings, quiet: !settings.quiet };
  saveSettings();
  showQuiet();
  ensureAudio();
  play("honk"); // hear the new level
});
$("grownClose").addEventListener("click", () => { $("grownPanel").hidden = true; });

doubleTapGate($("homeGate"), goHome, showHint);
doubleTapGate($("grownGate"), openGrownUps, showHint);

document.addEventListener("visibilitychange", () => {
  if (document.hidden) {
    hush();
    settle();
    if (ctx && ctx.state === "running") ctx.suspend().catch(() => {});
  }
});
addEventListener("pagehide", () => {
  hush();
  settle();
});
// After a turn, iPhone settles the layout a moment later: measure on the next frame.
let armFrame = 0;
const placeArmSoon = () => {
  cancelAnimationFrame(armFrame);
  armFrame = requestAnimationFrame(placeArm);
};
addEventListener("resize", placeArmSoon);
addEventListener("orientationchange", placeArmSoon);

/* ---------------- draw ---------------- */

draw();
placeArm();
