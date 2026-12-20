/* =========================================================
   A to Z board: what happens when a letter is tapped.
   script.js owns the page (start, mute, the keyboard keys) and loads
   this module. Here: the friend's picture and names, its sound, and
   the narrator saying "C for Cow!" / "गाय!" in the family's Meadow Day
   language: the family's own recording of it where a grown-up recorded
   one (js/family-voice.mjs), else the warm Bulbul clip shipped in
   audio/narrator/abc, else the phone's own voice. Nothing is downloaded
   from other sites and nothing leaves the phone.
   ========================================================= */

import { LETTERS, letterFor, bubbleText, voiceLines, recordRows, abcClipUrl } from "./letters.mjs?v=3";
import { artSVG } from "./art.mjs?v=2";
import { abcCall } from "./sounds.mjs?v=1";
import { callNotes, clipLevelGain, CALL_LEVEL } from "../../meadow/js/sounds.mjs?v=8";
import { normalizeSettings, chooseVoice } from "../../meadow/js/logic.mjs?v=14";
import { setState } from "../../meadow/js/characters.mjs?v=3";
import { loadFamilyKeys, getFamilyClip, recordList, LINE_MAX_MS } from "../family-voice.mjs?v=1";
import {
  MOVE_CLASSES, moveFor, friendLine, lineLanguage, hasHindiVoice, pickFriendVoice,
  FRIEND_VOICE_RATE, FRIEND_VOICE_PITCH, LINE_GAP_MS, lineTimeoutMs
} from "./alive.mjs?v=2";

import { wakeAudio, audioIsStuck, retireAudio, wakeSpeech } from "../sound-wake.mjs?v=1";

export { LETTERS, letterFor, bubbleText, MOVE_CLASSES };
// script.js is not a module, so it reaches the shared sound check through here.
export { wakeAudio, audioIsStuck, retireAudio, wakeSpeech };

const SETTINGS_KEY = "meadowDay.settings"; // the same language pick as Meadow Day and Rhymes
const SPEECH_LANG = { hi: "hi-IN", en: "en-IN" };
const CLIP_MAX_SEC = 2.2;
const FAMILY_MAX_SEC = LINE_MAX_MS / 1000;
const VOICE_MAX_SEC = 6; // a Bulbul narrator clip is never cut short like a call

/* Family recordings on this phone: which keys exist, and decoded takes. */
let familyKeys = new Set();
const familyReady = loadFamilyKeys().then((k) => (familyKeys = k));
const familyCache = new Map(); // key -> Promise<AudioBuffer>

/*
 * Shipped Bulbul narrator clips: audio/narrator/abc/manifest.json maps a
 * line key ("abc:cow:en") to a file next to it. A line with no family take
 * and no clip, or a clip that can't load, is said by the phone's voice.
 */
let abcClips = {};
if (typeof fetch === "function") {
  fetch("audio/narrator/abc/manifest.json")
    .then((r) => (r.ok ? r.json() : {}))
    .then((m) => (abcClips = m && typeof m === "object" ? m : {}))
    .catch(() => {});
}

function loadSettings() {
  try {
    return normalizeSettings(JSON.parse(localStorage.getItem(SETTINGS_KEY) || "{}"));
  } catch {
    return normalizeSettings({});
  }
}

/** The picture for a letter (SVG markup). */
export function artFor(letter) {
  const item = letterFor(letter);
  return item ? artSVG(item.art) : "";
}

/** The idle picture before the first tap: a smiling sunflower. */
export function idleArt() {
  return artSVG({ abc: "flower" });
}

/** The name card: English big, Hindi under it. */
export function nameHTML(item) {
  return `<span class="abc-name-en">${item.en}</span><span class="abc-name-hi" lang="hi">${item.hi}</span>`;
}

/* ---------------- phone voice ---------------- */

let voices = [];
function refreshVoices() {
  if ("speechSynthesis" in window) voices = window.speechSynthesis.getVoices() || [];
}
if (typeof window !== "undefined" && "speechSynthesis" in window) {
  refreshVoices();
  window.speechSynthesis.addEventListener?.("voiceschanged", refreshVoices);
}

function speak(text, lang, settings) {
  return new Promise((resolve) => {
    if (!text || !("speechSynthesis" in window)) return resolve();
    const u = new SpeechSynthesisUtterance(text);
    const v = chooseVoice(voices, lang, lang === "hi" ? settings.voiceHi : settings.voiceEn);
    if (v) u.voice = v;
    u.lang = v ? v.lang : SPEECH_LANG[lang];
    u.rate = 0.9;
    u.pitch = 1.1;
    let done = false;
    const finish = () => { if (!done) { done = true; resolve(); } };
    u.onend = finish;
    u.onerror = finish;
    setTimeout(finish, 1500 + text.length * 120); // some Android browsers never say "end"
    window.speechSynthesis.speak(u);
  });
}

/*
 * A friend's own line after its name ("हाथी! नमस्ते!" / "Elephant says
 * hello!"), in the phone's own voice only (js/abc/alive.mjs). Never over
 * another voice: it waits for the name, and skips if the phone is still
 * talking. Resolves when the line is done (or at once with no voice).
 */
function sayFriendLine(text, lang, settings, holder) {
  return new Promise((resolve) => {
    const synth = "speechSynthesis" in window ? window.speechSynthesis : null;
    if (!text || !synth) return resolve();
    if (synth.speaking || synth.pending) return resolve();
    if (!voices.length) refreshVoices();
    const v = pickFriendVoice(voices, lang, lang === "hi" ? settings.voiceHi : settings.voiceEn);
    if (!v) return resolve(); // no voice on this phone: the move and the sound are enough
    const u = new SpeechSynthesisUtterance(text);
    u.voice = v;
    u.lang = v.lang;
    u.rate = FRIEND_VOICE_RATE;
    u.pitch = FRIEND_VOICE_PITCH;
    // The mouth moves only when there is a voice to go with it.
    if (holder) setState(holder, "is-talk", lineTimeoutMs(text) - 600);
    let done = false;
    const finish = () => { if (!done) { done = true; resolve(); } };
    u.onend = finish;
    u.onerror = finish;
    setTimeout(finish, lineTimeoutMs(text));
    try { synth.speak(u); } catch { finish(); }
  });
}

/* ---------------- moves ---------------- */

let taps = 0;
const tapsByLetter = new Map(); // letter -> taps so far, for its line and language

/**
 * The move class for this tap (style.css .abc-move-*): a different one
 * every tap. script.js puts it on the picture in the tap's one layout.
 */
export function nextMove() {
  return `abc-move-${moveFor(taps++)}`;
}

/* ---------------- sounds ---------------- */

const live = new Set();
const clipCache = new Map(); // url -> Promise<AudioBuffer>
const levels = new WeakMap();
let noiseBuf = null;

function stopLive() {
  for (const s of live) {
    try { s.stop(); } catch { /* already stopped */ }
  }
  live.clear();
}

function loadClip(ctx, url) {
  if (!clipCache.has(url)) {
    const p = fetch(url)
      .then((r) => { if (!r.ok) throw new Error("clip " + r.status); return r.arrayBuffer(); })
      .then((b) => ctx.decodeAudioData(b));
    p.catch(() => clipCache.delete(url)); // try again next tap
    clipCache.set(url, p);
  }
  return clipCache.get(url);
}

function loadFamilyClip(ctx, key) {
  if (!familyCache.has(key)) {
    const p = getFamilyClip(key)
      .then((blob) => { if (!blob) throw new Error("no clip"); return blob.arrayBuffer(); })
      .then((b) => ctx.decodeAudioData(b));
    p.catch(() => familyCache.delete(key));
    familyCache.set(key, p);
  }
  return familyCache.get(key);
}

function playClip(ctx, master, buf, maxSec = CLIP_MAX_SEC) {
  if (!levels.has(buf)) {
    let gain = 1;
    try { gain = clipLevelGain(buf.getChannelData(0), buf.sampleRate); } catch { /* as is */ }
    levels.set(buf, gain);
  }
  const level = levels.get(buf);
  const src = ctx.createBufferSource();
  const g = ctx.createGain();
  src.buffer = buf;
  src.connect(g);
  g.connect(master);
  const len = Math.min(buf.duration, maxSec);
  const t = ctx.currentTime;
  g.gain.setValueAtTime(level, t);
  g.gain.setValueAtTime(level, t + Math.max(0, len - 0.12));
  g.gain.linearRampToValueAtTime(0.0001, t + len);
  live.add(src);
  src.onended = () => live.delete(src);
  src.start(t);
  src.stop(t + len + 0.02);
  return len;
}

/** Plays a narrator clip as recorded (already levelled); returns its length in seconds. */
function playVoiceClip(ctx, master, buf) {
  const src = ctx.createBufferSource();
  src.buffer = buf;
  src.connect(master);
  const len = Math.min(buf.duration, VOICE_MAX_SEC);
  live.add(src);
  src.onended = () => live.delete(src);
  src.start(ctx.currentTime, 0, len);
  return len;
}

/** Plays code-made syllables (Meadow Day's player); returns their length in seconds. */
function playSyllables(ctx, master, syllables) {
  const t0 = ctx.currentTime + 0.005;
  const path = (param, pts, t, dur) => {
    param.setValueAtTime(pts[0][1], t);
    for (const [f, v] of pts.slice(1)) param.linearRampToValueAtTime(v, t + f * dur);
  };
  let end = 0;
  for (const s of syllables) {
    const t = t0 + s.start;
    end = Math.max(end, s.start + s.dur);
    let src;
    if (s.noise) {
      if (!noiseBuf) {
        noiseBuf = ctx.createBuffer(1, Math.floor(ctx.sampleRate * 1.2), ctx.sampleRate);
        const d = noiseBuf.getChannelData(0);
        for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
      }
      src = ctx.createBufferSource();
      src.buffer = noiseBuf;
    } else {
      src = ctx.createOscillator();
      src.type = s.wave;
      path(src.frequency, s.pitch, t, s.dur);
      if (s.wobble) {
        const lfo = ctx.createOscillator();
        const depth = ctx.createGain();
        lfo.frequency.value = s.wobble.rate;
        depth.gain.value = s.pitch[0][1] * s.wobble.depth;
        lfo.connect(depth);
        depth.connect(src.frequency);
        lfo.start(t);
        lfo.stop(t + s.dur + 0.03);
      }
    }
    const lp = ctx.createBiquadFilter();
    lp.type = "lowpass";
    lp.Q.value = s.q || 0.7;
    path(lp.frequency, s.cutoff || [[0, 2400]], t, s.dur);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0, t);
    const peak = s.gain * CALL_LEVEL;
    g.gain.linearRampToValueAtTime(peak, t + s.attack);
    g.gain.setValueAtTime(peak, t + Math.max(s.attack, s.dur * 0.7));
    g.gain.exponentialRampToValueAtTime(0.0005, t + s.dur);
    src.connect(lp);
    lp.connect(g);
    g.connect(master);
    live.add(src);
    src.onended = () => live.delete(src);
    src.start(t);
    src.stop(t + s.dur + 0.02);
  }
  return end;
}

/** The syllables for a friend's call made in code (not clips). */
export function codeCallFor(item) {
  if (item.sound.abc) return abcCall(item.sound.abc);
  if (item.sound.meadow) return callNotes(item.sound.meadow, "hello");
  return [];
}

const wait = (ms) => new Promise((r) => setTimeout(r, ms));

/* ---------------- a tap ---------------- */

let token = 0;

/** Stop any sound or voice that is still going. */
export function stop() {
  token++;
  stopLive();
  if (typeof window !== "undefined" && "speechSynthesis" in window) window.speechSynthesis.cancel();
}

/**
 * A letter was tapped: the friend's sound, then the narrator says its
 * name (the family's take, a Bulbul clip, else the phone's voice), then
 * the friend says its own short line in the phone's voice. A new tap
 * cuts the last one short, so mashing keys never piles up.
 */
export async function play(letter, { ctx, master, muted, holder } = {}) {
  const item = letterFor(letter);
  stop();
  const mine = token;
  if (!item) return;
  // Counted at the tap, so even quick taps move this friend on to its next line.
  const count = tapsByLetter.get(item.letter) || 0;
  tapsByLetter.set(item.letter, count + 1);
  if (muted || !ctx || !master) return;
  wakeAudio(ctx); // from any sleep, "interrupted" (iPhone) as well as "suspended"

  let seconds = 0;
  if (item.sound.clip) {
    try {
      const buf = await loadClip(ctx, item.sound.clip);
      if (mine !== token) return;
      seconds = playClip(ctx, master, buf);
    } catch {
      seconds = 0; // offline: the voice still says the name
    }
  } else {
    seconds = playSyllables(ctx, master, codeCallFor(item));
  }
  if (holder) setState(holder, "is-talk", Math.round(seconds * 1000) + 100);
  await wait(Math.round(seconds * 1000) + 150);

  const settings = loadSettings();
  await familyReady;
  for (const line of voiceLines(item, settings.lang, (k) => familyKeys.has(k))) {
    if (mine !== token) return;
    if (holder) setState(holder, "is-talk", 1200);
    // Best first: the family's own take, the Bulbul clip, the phone's voice.
    if (await sayFamily(ctx, master, line.clips, mine)) continue;
    if (mine !== token) return;
    if (await sayBulbul(ctx, master, line.key, holder, mine)) continue;
    if (mine !== token) return;
    await speak(line.text, line.lang, settings);
  }

  // Then the friend's own short line, a new one each tap of this letter.
  const said = friendLine(item, count);
  if (!said) return;
  await wait(LINE_GAP_MS);
  if (mine !== token || (typeof document !== "undefined" && document.hidden)) return;
  if (!voices.length) refreshVoices();
  const lang = lineLanguage(settings.lang, count, hasHindiVoice(voices));
  await sayFriendLine(said[lang], lang, settings, holder);
}

/** The shipped Bulbul clip of a line, if there is one and it plays; else false. */
async function sayBulbul(ctx, master, key, holder, mine) {
  const url = abcClipUrl(abcClips, key);
  if (!url) return false;
  try {
    const buf = await loadClip(ctx, url);
    if (mine !== token) return true;
    const len = playVoiceClip(ctx, master, buf);
    if (holder) setState(holder, "is-talk", Math.round(len * 1000));
    await wait(Math.round(len * 1000) + 120);
    return true;
  } catch {
    return false; // no clip (offline): the phone's voice says it
  }
}

/** The family's own take of a line, if one is recorded and plays; else false. */
async function sayFamily(ctx, master, keys, mine) {
  for (const key of keys) {
    try {
      const buf = await loadFamilyClip(ctx, key);
      if (mine !== token) return true;
      const sec = playClip(ctx, master, buf, FAMILY_MAX_SEC);
      await wait(Math.round(sec * 1000) + 120);
      return true;
    } catch {
      /* try the next one, then the phone voice */
    }
  }
  return false;
}

/* ---------------- grown-ups: record your voice for A to Z ---------------- */

let panel = null;

/**
 * Draw the record list into `container` (the grown-ups' voice panel,
 * which opens only on a double tap). Each letter has its English line
 * and its Hindi name.
 */
export async function renderVoicePanel(container) {
  stop();
  await familyReady;
  const rows = recordRows().map((r) => ({
    ...r,
    iconHTML: artFor(r.letter),
    label: r.lang === "hi" ? `${r.label} (Hindi)` : r.label
  }));
  panel = recordList(container, {
    rows,
    maxMs: LINE_MAX_MS,
    keys: familyKeys,
    onBusy: () => stop(),
    onChange: (key) => familyCache.delete(key)
  });
  panel.render();
}

/** The grown-ups' panel closed: end a take that is still recording. */
export function closeVoicePanel() {
  if (panel) panel.stop();
}
