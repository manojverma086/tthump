/* Home page jungle: three friendly dinosaurs walk slowly through the ferns
   along the bottom of the home page. A tap on one makes it stop, smile and
   hop, play a few soft notes made in code and say its name in Hindi and
   English with the phone's own voice. Nothing is fetched or sent.

   The jungle only takes the room under everything else on the home screen
   (fitted below, and again whenever the screen changes size), so a dino
   never walks under a tile, the promise or the parents' link. With no room
   it isn't shown. When the phone asks for less motion, the dinos stand still. */
import {
  DINOS,
  dinoById,
  dinoSVG,
  treeSVG,
  fernSVG,
  TREES,
  FERNS,
  HAPPY_MS,
  NAME_MS,
  JUNGLE_GAP,
  jungleHeight,
  nameLines,
  onPhoneVoices,
  dinoNotes
} from "./jungle/dinos.mjs?v=2";
import { chooseVoice } from "../meadow/js/logic.mjs?v=14";
import { startTrain } from "./home-train.mjs?v=3";
import { wakeAudio, audioIsStuck, retireAudio, wakeSpeech, onEveryTap } from "./sound-wake.mjs?v=1";

const jungle = document.getElementById("jungle");
const splash = document.getElementById("splash");

/* ---------------- drawing ---------------- */

function build() {
  const trees = TREES.map((t) => `<span class="jungle-tree" style="--at:${t.left}">${treeSVG(t.kind)}</span>`).join("");
  const ferns = FERNS.map((left) => `<span class="jungle-fern" style="--at:${left}">${fernSVG()}</span>`).join("");
  // Names are written in now, in the family's language, so a tap only shows them.
  const lang = settings().lang;
  const named = (id) => {
    const [a, b] = nameLines(id, lang);
    return `<span class="dino-name-first" lang="${a.lang}">${a.text}</span><span class="dino-name-second" lang="${b ? b.lang : ""}">${b ? b.text : ""}</span>`;
  };
  const dinos = DINOS.map(
    (d) => `<div class="dino-walk dino-walk--${d.id}" style="--size:${d.size};--lap:${d.lap}s;--start:${-d.start * d.lap}s;--rest:${d.rest};--face:${d.rest > 0.5 ? -1 : 1}">
      <button class="dino" type="button" data-dino="${d.id}"><span class="sr-only">${d.en}</span> <span class="sr-only" lang="hi">${d.hi}</span><span class="dino-face"><span class="dino-hop"><span class="dino-waddle">${dinoSVG(d.id)}</span></span></span></button>
    </div>`
  ).join("");
  // Each dino's name cloud sits in the jungle itself, not on the dino, so it
  // is placed once, fully on screen, wherever the dino stopped.
  const clouds = DINOS.map((d) => `<span class="dino-name" data-for="${d.id}" aria-hidden="true">${named(d.id)}</span>`).join("");
  jungle.innerHTML = `<div class="jungle-clip">
    <div class="jungle-back" aria-hidden="true">${trees}</div>
    <div class="jungle-ground" aria-hidden="true"></div>
    ${dinos}
    <div class="jungle-front" aria-hidden="true">${ferns}</div>
    ${clouds}
  </div>`;
}

/* ---------------- fitting it in ---------------- */

/* Everything on the home screen except the sky and the jungle. */
function content() {
  return [...splash.children].filter(
    (el) => el !== jungle && !el.classList.contains("splash-sky") && el.getClientRects().length
  );
}

let fitted = null;
function fit() {
  if (!splash.isConnected) return;
  const parts = content();
  if (!parts.length) return;
  let top = Infinity;
  let bottom = -Infinity;
  for (const el of parts) {
    const r = el.getBoundingClientRect();
    top = Math.min(top, r.top);
    bottom = Math.max(bottom, r.bottom);
  }
  const padTop = parseFloat(getComputedStyle(splash).paddingTop) || 0;
  const h = jungleHeight(innerHeight, innerHeight - padTop - (bottom - top));
  if (h === fitted) return;
  fitted = h;
  splash.style.setProperty("--jh", h + "px");
  // Centre the home screen in the space above the jungle.
  splash.style.paddingBottom = h ? `max(16px, env(safe-area-inset-bottom), ${h + JUNGLE_GAP}px)` : "";
  jungle.hidden = !h;
}

/* ---------------- sound ---------------- */

let ctx = null;
let out = null;
const busyUntil = {};
let hushed = false; // a play area opened on this page: keep this sound asleep

/* Made inside the tap (browsers only allow sound to start there). */
function ensureAudio() {
  hushed = false; // a dino or the train is playing again
  // Sound put to sleep by the lock screen, a call or a long break and
  // never woken: let it go and make a new one, inside this tap.
  // "jungle": Home's second sound engine (A to Z has the other) keeps its own limit.
  if (ctx && audioIsStuck(ctx, undefined, "jungle")) {
    retireAudio(ctx, undefined, "jungle");
    ctx = null;
    // The old clock's times mean nothing to the new one.
    for (const id of Object.keys(busyUntil)) delete busyUntil[id];
  }
  if (!ctx) {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    try {
      ctx = new AC();
    } catch {
      return null;
    }
    out = ctx.createGain();
    out.gain.value = 0.8;
    out.connect(ctx.destination);
  }
  // Wakes it from any sleep, "interrupted" (iPhone) as well as "suspended".
  wakeAudio(ctx);
  return ctx;
}

// Every tap checks the sound first, even a tap that plays nothing itself.
onEveryTap(() => {
  if (ctx && !hushed) ensureAudio();
  wakeSpeech();
});

function playNotes(id, notes) {
  if (!ctx || !notes.length) return;
  // One tune per dino at a time, so fast taps don't pile up into a din.
  if (ctx.currentTime < (busyUntil[id] || 0)) return;
  const t0 = ctx.currentTime + 0.01;
  let end = t0;
  for (const n of notes) {
    const t = t0 + n.start;
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    const soft = ctx.createBiquadFilter();
    soft.type = "lowpass";
    soft.frequency.value = 2400;
    o.type = n.wave;
    o.frequency.setValueAtTime(n.freq, t);
    o.frequency.exponentialRampToValueAtTime(n.to, t + n.dur);
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(n.gain, t + n.attack);
    g.gain.exponentialRampToValueAtTime(0.0005, t + n.dur);
    o.connect(soft);
    soft.connect(g);
    g.connect(out);
    o.start(t);
    o.stop(t + n.dur + 0.02);
    end = Math.max(end, t + n.dur);
  }
  busyUntil[id] = end;
}

/* ---------------- names ---------------- */

/** Meadow Day's settings: the language (Hindi, English or both) and any voice a grown-up chose. */
function settings() {
  try {
    const s = JSON.parse(localStorage.getItem("meadowDay.settings") || "{}") || {};
    return {
      lang: s.lang === "hi" || s.lang === "en" ? s.lang : "both",
      voiceHi: typeof s.voiceHi === "string" ? s.voiceHi : "",
      voiceEn: typeof s.voiceEn === "string" ? s.voiceEn : ""
    };
  } catch {
    return { lang: "both", voiceHi: "", voiceEn: "" };
  }
}

/* The phone's voice list arrives a moment after the page loads on Chrome. */
let voices = [];
function refreshVoices() {
  if ("speechSynthesis" in window) voices = window.speechSynthesis.getVoices() || [];
}
if ("speechSynthesis" in window) {
  refreshVoices();
  window.speechSynthesis.addEventListener?.("voiceschanged", refreshVoices);
}

let speaking = false;
function say(lines, prefs) {
  if (!jungle.isConnected || !("speechSynthesis" in window)) return;
  const synth = window.speechSynthesis;
  if (!voices.length) refreshVoices();
  // Only cancel when something is talking: on iPhone a cancel straight
  // before a new line can swallow that line.
  if (synth.speaking || synth.pending) synth.cancel();
  for (const line of lines) {
    const voice = chooseVoice(onPhoneVoices(voices, line.lang), line.lang, line.lang === "hi" ? prefs.voiceHi : prefs.voiceEn);
    if (!voice) continue; // no voice for this language: the name shows on screen
    const u = new SpeechSynthesisUtterance(line.text);
    u.voice = voice;
    u.lang = voice.lang;
    u.rate = 0.85;
    u.pitch = 1.15;
    u.onend = u.onerror = () => {
      if (!synth.pending && !synth.speaking) speaking = false;
    };
    speaking = true;
    synth.speak(u);
  }
}

/* Going to a play area or to A to Z stops a name mid-word and quiets the jungle. */
let hushTrain = null;
function hush() {
  if (hushTrain) hushTrain();
  hushed = true; // A to Z's taps don't wake it; a dino or the train does
  if (ctx && ctx.state === "running") ctx.suspend().catch(() => {});
  if (!speaking || !("speechSynthesis" in window)) return;
  speaking = false;
  const synth = window.speechSynthesis;
  if (synth.speaking || synth.pending) synth.cancel();
}

/* ---------------- taps ---------------- */

const happyTimers = new WeakMap();
const lastPointer = new WeakMap();

/* What a tap looks like: drawn at once, on the touch itself. */
function cheer(btn) {
  const walk = btn.parentElement;
  const id = btn.dataset.dino;
  const d = dinoById(id);
  if (!d) return;
  // Restart the hop on a quick second tap: drop the class now, add it next frame.
  const again = walk.classList.contains("is-happy");
  walk.classList.remove("is-happy");
  const name = jungle.querySelector(`.dino-name[data-for="${id}"]`);
  const lines = nameLines(id, settings().lang);
  const first = name.querySelector(".dino-name-first");
  const second = name.querySelector(".dino-name-second");
  // Only rewritten if a grown-up changed the language since the page opened.
  const a = lines[0] || { text: d.en, lang: "en" };
  const b = lines[1] || { text: "", lang: "" };
  if (first.textContent !== a.text) Object.assign(first, { textContent: a.text, lang: a.lang });
  if (second.textContent !== b.text) Object.assign(second, { textContent: b.text, lang: b.lang });
  if (again) requestAnimationFrame(() => walk.classList.add("is-happy"));
  else walk.classList.add("is-happy");
  // The smile and hop draw on this frame; stopping the walk and placing the
  // name wait until just after it, so the tap itself shows at once.
  afterFrame(() => {
    hold(walk, true);
    showName(walk, name);
  });
  clearTimeout(happyTimers.get(walk));
  happyTimers.set(
    walk,
    setTimeout(() => {
      walk.classList.remove("is-happy");
      name.classList.remove("is-named");
      if (!keyboardFocus(walk)) hold(walk, false);
    }, Math.max(HAPPY_MS, NAME_MS))
  );
}

/* Stop a dino's walk, turn and waddle, or start them again. Done with the
   animations themselves: a CSS animation-play-state change alone did not
   stop the walk in Chrome (the browser check saw dinos keep walking). */
const WALKING = /^dino-(walk|turn|waddle)$/;
// :focus-visible is new in Safari 15.4; asking for it on older phones would throw.
const FOCUS_VISIBLE = window.CSS?.supports?.("selector(:focus-visible)") ? ".dino:focus-visible" : null;
const keyboardFocus = (walk) => !!FOCUS_VISIBLE && !!walk.querySelector(FOCUS_VISIBLE);
function hold(walk, stop) {
  for (const a of walk.getAnimations ? walk.getAnimations({ subtree: true }) : []) {
    if (!WALKING.test(a.animationName || "")) continue;
    if (stop) a.pause();
    else if (a.playState === "paused") a.play();
  }
}

const afterFrame = (fn) => requestAnimationFrame(() => setTimeout(fn, 0));

/* The name cloud goes over the dino's head, slid in from the edge so all of
   it is on screen. If that would reach the words or the parents' link above
   the jungle, it sits lower, beside the dino's head instead. */
function showName(walk, name) {
  const clip = jungle.firstElementChild.getBoundingClientRect();
  const dino = walk.getBoundingClientRect();
  const w = name.offsetWidth;
  const h = name.offsetHeight;
  const ceiling = Math.max(...content().map((el) => el.getBoundingClientRect().bottom)) + 6;
  const fits = (x) => Math.min(Math.max(x, 8), Math.max(8, innerWidth - 8 - w));
  let left = fits(dino.left + dino.width / 2 - w / 2);
  let top = dino.top - 4 - h;
  if (top < ceiling) {
    top = Math.max(ceiling, Math.min(dino.top, clip.bottom - h - 4));
    // Beside the head, on whichever side has room.
    left = dino.right + 4 + w <= innerWidth - 8 ? dino.right + 4 : fits(dino.left - 4 - w);
  }
  name.style.left = Math.round(left - clip.left) + "px";
  name.style.bottom = Math.round(clip.bottom - top - h) + "px";
  name.classList.add("is-named");
}

/* What it sounds like: on the click, which every phone counts as a real tap for sound and speech. */
function speak(btn) {
  if (!jungle.isConnected) return;
  if (hushTrain) hushTrain(); // a rider's call and name give way to the dino
  const id = btn.dataset.dino;
  if (ensureAudio()) playNotes(id, dinoNotes(id));
  const prefs = settings();
  say(nameLines(id, prefs.lang), prefs);
}

function onPointerDown(e) {
  const btn = e.target.closest(".dino");
  if (!btn) return;
  lastPointer.set(btn, e.timeStamp);
  cheer(btn);
}

function onClick(e) {
  const btn = e.target.closest(".dino");
  if (!btn) return;
  // A keyboard or screen-reader press has no pointerdown before it.
  const t = lastPointer.get(btn);
  if (t === undefined || e.timeStamp - t > 1000) cheer(btn);
  lastPointer.delete(btn);
  speak(btn);
}

if (jungle && splash) {
  build();
  fit();
  if ("ResizeObserver" in window) {
    const ro = new ResizeObserver(() => fit());
    ro.observe(splash, { box: "border-box" });
    for (const el of content()) ro.observe(el, { box: "border-box" });
  }
  addEventListener("resize", fit);
  document.fonts?.ready?.then(fit).catch(() => {});
  jungle.addEventListener("pointerdown", onPointerDown);
  // A dino with keyboard focus stands still, so its focus ring doesn't walk away.
  jungle.addEventListener("focusin", (e) => {
    const walk = e.target.closest?.(".dino-walk");
    if (walk && keyboardFocus(walk)) hold(walk, true); // not for a tap: only the keyboard
  });
  jungle.addEventListener("focusout", (e) => {
    const walk = e.target.closest?.(".dino-walk");
    if (walk && !walk.classList.contains("is-happy")) hold(walk, false);
  });
  jungle.addEventListener("click", onClick);
  // The train of friends runs through the jungle, with the jungle's sound and voice.
  hushTrain = startTrain(jungle, {
    ensureAudio,
    output: () => out,
    playNotes,
    say,
    settings
  });
  for (const tile of document.querySelectorAll(".play-tile")) {
    tile.addEventListener("pointerdown", hush, { passive: true });
    tile.addEventListener("click", hush); // a keyboard press has no pointerdown
  }
  addEventListener("pagehide", hush);
}
