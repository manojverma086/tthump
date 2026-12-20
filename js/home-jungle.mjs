/* Home page jungle: three friendly dinosaurs walk slowly through the ferns
   behind the play tiles. A tap on one makes it stop, smile and hop, play a
   few soft notes made in code and say its name in Hindi and English (the
   phone's own built-in voice; nothing goes to the internet).

   The jungle sits behind the tiles (lower z-index) and never takes a tap
   from them. When the phone asks for less motion, the dinos stand still. */
import { DINOS, dinoById, dinoSVG, treeSVG, fernSVG, TREES, FERNS, HAPPY_MS, NAME_MS, nameLines, onPhoneVoices, dinoNotes } from "./jungle/dinos.mjs?v=1";
import { chooseVoice } from "../meadow/js/logic.mjs?v=14";

const jungle = document.getElementById("jungle");

/* ---------------- drawing ---------------- */

function build() {
  const trees = TREES.map(
    (t) => `<span class="jungle-tree" style="--at:${t.left}">${treeSVG(t.kind)}</span>`
  ).join("");
  const ferns = FERNS.map((left) => `<span class="jungle-fern" style="--at:${left}">${fernSVG()}</span>`).join("");
  const dinos = DINOS.map(
    (d) => `<div class="dino-walk dino-walk--${d.id}" style="--size:${d.size};--lap:${d.lap}s;--start:${-d.start * d.lap}s;--rest:${d.rest};--face:${d.rest > 0.5 ? -1 : 1}">
      <span class="dino-name" aria-hidden="true"><span class="dino-name-first"></span><span class="dino-name-second"></span></span>
      <button class="dino" type="button" data-dino="${d.id}" aria-label="${d.en}, ${d.hi}"><span class="dino-face">${dinoSVG(d.id)}</span></button>
    </div>`
  ).join("");
  jungle.innerHTML = `<div class="jungle-back" aria-hidden="true">${trees}</div>
    <div class="jungle-ground" aria-hidden="true"></div>
    ${dinos}
    <div class="jungle-front" aria-hidden="true">${ferns}</div>`;
}

/* ---------------- sound ---------------- */

let ctx = null;
let out = null;

/* Made inside the tap (browsers only allow sound to start there). */
function ensureAudio() {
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
  if (ctx.state === "suspended") ctx.resume().catch(() => {});
  return ctx;
}

function playNotes(notes) {
  if (!ctx) return;
  const t0 = ctx.currentTime + 0.01;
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
  }
}

/* ---------------- names ---------------- */

/** Meadow Day's language setting (Hindi, English or both); both if unset. */
function language() {
  try {
    const lang = JSON.parse(localStorage.getItem("meadowDay.settings") || "{}").lang;
    return lang === "hi" || lang === "en" ? lang : "both";
  } catch {
    return "both";
  }
}

let speaking = false;
function say(lines) {
  if (!("speechSynthesis" in window)) return;
  const synth = window.speechSynthesis;
  const voices = onPhoneVoices(synth.getVoices ? synth.getVoices() : []);
  // Only cancel when something is talking: on iPhone a cancel straight
  // before a new line can swallow that line.
  if (synth.speaking || synth.pending) synth.cancel();
  for (const line of lines) {
    const voice = chooseVoice(voices, line.lang);
    if (!voice) continue; // no built-in voice for this language: the name shows on screen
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

/* Leaving for a play area or A to Z stops a name mid-word. */
function hush() {
  if (!speaking || !("speechSynthesis" in window)) return;
  speaking = false;
  window.speechSynthesis.cancel();
}

/* ---------------- taps ---------------- */

const happyTimers = new WeakMap();
const nameTimers = new WeakMap();
const lastPointer = new WeakMap();

/* What a tap looks like: drawn at once, on the touch itself. */
function cheer(btn) {
  const walk = btn.parentElement;
  const id = btn.dataset.dino;
  const d = dinoById(id);
  if (!d) return;
  walk.classList.remove("is-happy");
  void walk.offsetWidth; // restart the hop on a quick second tap
  walk.classList.add("is-happy");
  clearTimeout(happyTimers.get(walk));
  happyTimers.set(walk, setTimeout(() => walk.classList.remove("is-happy"), HAPPY_MS));

  const lines = nameLines(id, language());
  const name = walk.querySelector(".dino-name");
  name.querySelector(".dino-name-first").textContent = lines[0] ? lines[0].text : d.en;
  name.querySelector(".dino-name-first").lang = lines[0] ? lines[0].lang : "en";
  const second = name.querySelector(".dino-name-second");
  second.textContent = lines[1] ? lines[1].text : "";
  second.lang = lines[1] ? lines[1].lang : "";
  walk.classList.add("is-named");
  requestAnimationFrame(() => keepOnScreen(walk, btn, name));
  clearTimeout(nameTimers.get(walk));
  nameTimers.set(walk, setTimeout(() => walk.classList.remove("is-named"), NAME_MS));
}

/* A dino near the edge still shows its whole name: slide the cloud in. */
function keepOnScreen(walk, btn, name) {
  const center = walk.getBoundingClientRect().left + btn.offsetWidth / 2;
  const w = name.offsetWidth;
  const left = center - w / 2;
  const fitted = Math.min(Math.max(left, 8), Math.max(8, innerWidth - 8 - w));
  walk.style.setProperty("--nudge", Math.round(fitted - left) + "px");
}

/* What it sounds like: on the click, which every phone counts as a real tap for sound. */
function speak(btn) {
  if (!ensureAudio()) return;
  const id = btn.dataset.dino;
  playNotes(dinoNotes(id));
  setTimeout(() => say(nameLines(id, language())), 450);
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

if (jungle) {
  build();
  jungle.addEventListener("pointerdown", onPointerDown);
  jungle.addEventListener("click", onClick);
  for (const tile of document.querySelectorAll(".play-tile")) tile.addEventListener("pointerdown", hush, { passive: true });
  addEventListener("pagehide", hush);
}
