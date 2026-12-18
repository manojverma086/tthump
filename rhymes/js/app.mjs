/* =========================================================
   Rhymes & songs: its own page, not a popup.
   Big picture cards; one tap plays a rhyme full screen with a
   meadow friend dancing and the words big enough for a grown-up
   to sing along. Recordings where the site has them; otherwise each
   line in the warm Bulbul narrator voice shipped in
   audio/narrator/rhymes, or the phone's own voice for a line with no
   clip. Nothing leaves the phone.
   ========================================================= */

import { normalizeSettings, chooseVoice, gateProgress, GATE_HOLD_MS } from "../../meadow/js/logic.mjs?v=13";
import { characterSVG, setState, tapMove } from "../../meadow/js/characters.mjs?v=2";
import { propSVG } from "./props.mjs?v=1";
import { buildPlaylist, lyricLines, lineStarts, lineAt, nextRhyme, SPEECH_LANG, rhymeLineKey, rhymeClipUrl } from "./logic.mjs?v=2";

const SETTINGS_KEY = "meadowDay.settings"; // shared with Meadow Day: same language pick
const $ = (id) => document.getElementById(id);

function loadSettings() {
  try {
    return normalizeSettings(JSON.parse(localStorage.getItem(SETTINGS_KEY) || "{}"));
  } catch {
    return normalizeSettings({});
  }
}
function saveLang(lang) {
  try {
    const raw = JSON.parse(localStorage.getItem(SETTINGS_KEY) || "{}");
    localStorage.setItem(SETTINGS_KEY, JSON.stringify({ ...raw, lang }));
  } catch { /* private mode: keeps working for this visit */ }
}

let settings = loadSettings();
let hiPack = [];
let enPack = [];
let playlist = [];
let current = null;
let token = 0;
let audio = null;

/* ---------------- phone voice ---------------- */

let voices = [];
function refreshVoices() {
  if ("speechSynthesis" in window) voices = window.speechSynthesis.getVoices() || [];
}
if ("speechSynthesis" in window) {
  refreshVoices();
  window.speechSynthesis.addEventListener?.("voiceschanged", refreshVoices);
}

function speakLine(text, lang) {
  return new Promise((resolve) => {
    if (!text || !("speechSynthesis" in window)) return setTimeout(resolve, 600 + text.length * 70);
    const u = new SpeechSynthesisUtterance(text);
    const v = chooseVoice(voices, lang, lang === "hi" ? settings.voiceHi : settings.voiceEn);
    if (v) u.voice = v;
    u.lang = v ? v.lang : SPEECH_LANG[lang] || "en-IN";
    u.rate = 0.85; // sung slowly, so small ones can join in
    u.pitch = 1.1;
    let done = false;
    const finish = () => { if (!done) { done = true; resolve(); } };
    u.onend = finish;
    u.onerror = finish;
    setTimeout(finish, 2000 + text.length * 140); // some Android browsers never say "end"
    window.speechSynthesis.speak(u);
  });
}

const wait = (ms) => new Promise((r) => setTimeout(r, ms));

/*
 * Shipped Bulbul narrator clips: audio/narrator/rhymes/manifest.json maps
 * a line key ("rhyme:aloo-kachaloo:1:hi") to a file next to it.
 */
let rhymeClips = {};
fetch("../audio/narrator/rhymes/manifest.json")
  .then((r) => (r.ok ? r.json() : {}))
  .then((m) => (rhymeClips = m && typeof m === "object" ? m : {}))
  .catch(() => {});

/** Play one narrator clip to its end. False if it can't play (then the phone's voice reads the line). */
function playLineClip(url, my) {
  return new Promise((resolve) => {
    const a = new Audio(url);
    audio = a;
    let begun = false;
    let settled = false;
    const end = (ok) => {
      if (settled) return;
      settled = true;
      a.onended = a.onerror = null;
      resolve(ok);
    };
    a.onended = () => end(true);
    a.onerror = () => end(begun || my !== token);
    // A paused audio clock (lock screen, a call) never says "ended".
    setTimeout(() => end(true), 9000);
    a.play().then(() => { begun = true; }).catch(() => end(my !== token));
  });
}

function stopSound() {
  token++;
  if (audio) {
    audio.pause();
    audio.removeAttribute("src");
    audio = null;
  }
  if ("speechSynthesis" in window) {
    const s = window.speechSynthesis;
    if (s.speaking || s.pending) s.cancel();
  }
}

/* ---------------- list of rhymes ---------------- */

function renderCards() {
  const cards = $("cards");
  cards.innerHTML = "";
  for (const r of playlist) {
    const b = document.createElement("button");
    b.type = "button";
    b.className = "rhyme-card";
    b.dataset.id = r.id;
    b.lang = r.lang;
    b.innerHTML = `<span class="rhyme-card-art">${propSVG(r.art.prop)}</span><span class="rhyme-card-name"></span>`;
    b.querySelector(".rhyme-card-name").textContent = r.title;
    b.addEventListener("click", () => play(r));
    cards.appendChild(b);
  }
  $("loading").hidden = playlist.length > 0;
}

async function loadRhymes() {
  const get = async (file) => {
    try {
      const res = await fetch(file, { cache: "no-cache" });
      return res.ok ? (await res.json()).rhymes || [] : [];
    } catch {
      return [];
    }
  };
  [hiPack, enPack] = await Promise.all([get("../stories/hi.json"), get("../stories/en.json")]);
  playlist = buildPlaylist(hiPack, enPack, settings.lang);
  renderCards();
}

/* ---------------- playing one rhyme ---------------- */

function showLine(lines, i) {
  $("lyric").textContent = lines[i] || "";
  $("lyricNext").textContent = lines[i + 1] || "";
  $("lyric").classList.remove("pop");
  void $("lyric").offsetWidth;
  $("lyric").classList.add("pop");
}

function showScreen(name) {
  $("list").hidden = name !== "list";
  $("play").hidden = name !== "play";
  document.body.classList.toggle("is-playing", name === "play");
}

function setEnded(ended) {
  $("play").classList.toggle("is-ended", ended);
  $("againBtn").hidden = !ended;
  $("nextBtn").hidden = !ended;
  setState($("friend"), ended ? "is-happy" : "is-talk");
}

async function play(r) {
  stopSound();
  const my = token;
  current = r;
  showScreen("play");
  $("playTitle").textContent = r.title;
  $("playTitle").lang = r.lang;
  $("lyric").lang = r.lang;
  $("lyricNext").lang = r.lang;
  $("friend").innerHTML = characterSVG(r.art.friend);
  $("prop").innerHTML = propSVG(r.art.prop);
  setEnded(false);
  const lines = lyricLines(r);
  showLine(lines, 0);

  const sung = r.audio ? await playRecording(r, lines, my) : false;
  if (!sung && my === token) await playVoice(r, lines, my);
  if (my === token) setEnded(true);
}

/** Play the site's recording, moving the words along with it. False if it can't play. */
function playRecording(r, lines, my) {
  return new Promise((resolve) => {
    const a = new Audio(`../${r.audio}`);
    audio = a;
    let starts = lines.map(() => 0);
    let shown = 0;
    let begun = false;
    const end = (ok) => {
      a.ontimeupdate = a.onended = a.onerror = null;
      resolve(ok);
    };
    a.onloadedmetadata = () => { starts = lineStarts(lines, a.duration * 1000); };
    a.ontimeupdate = () => {
      if (my !== token) return end(true);
      const i = lineAt(starts, a.currentTime * 1000);
      if (i !== shown) { shown = i; showLine(lines, i); }
    };
    a.onended = () => end(true);
    a.onerror = () => end(begun);
    a.play().then(() => { begun = true; }).catch(() => end(false));
  });
}

async function playVoice(r, lines, my) {
  const segs = r.segments || [];
  for (let i = 0; i < segs.length; i++) {
    if (my !== token) return;
    showLine(lines, i);
    const url = rhymeClipUrl(rhymeClips, rhymeLineKey(r.id, i, r.lang));
    const sung = url ? await playLineClip(url, my) : false;
    if (my !== token) return;
    if (!sung) await speakLine(String(segs[i].text || ""), r.lang);
    if (my !== token) return;
    await wait(Math.min(1500, Number(segs[i].pauseAfter) || 500));
  }
}

function backToList() {
  stopSound();
  current = null;
  showScreen("list");
}

$("againBtn").addEventListener("click", () => current && play(current));
$("nextBtn").addEventListener("click", () => current && play(nextRhyme(playlist, current.id)));
$("backBtn").addEventListener("click", backToList);

// Taps on the friend or the picture always do something: a little dance.
$("friend").addEventListener("pointerdown", () => tapMove($("friend")));
$("prop").addEventListener("pointerdown", () => {
  const p = $("prop");
  p.classList.remove("wiggle");
  void p.offsetWidth;
  p.classList.add("wiggle");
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

function goHome() {
  stopSound();
  window.location.href = "../";
}

function openGrownUps() {
  stopSound();
  document.querySelectorAll("#grownPanel .lang-btn").forEach((b) => {
    b.setAttribute("aria-checked", String(b.dataset.lang === settings.lang));
  });
  $("grownPanel").hidden = false;
}

document.querySelectorAll("#grownPanel .lang-btn").forEach((b) => {
  b.addEventListener("click", () => {
    saveLang(b.dataset.lang);
    settings = loadSettings();
    playlist = buildPlaylist(hiPack, enPack, settings.lang);
    renderCards();
    openGrownUps();
  });
});
$("grownClose").addEventListener("click", () => {
  $("grownPanel").hidden = true;
  backToList();
});

holdGate($("homeGate"), goHome, showHint);
holdGate($("grownGate"), openGrownUps, showHint);

document.addEventListener("visibilitychange", () => {
  if (document.hidden) stopSound();
});

loadRhymes();
