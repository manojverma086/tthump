/* =========================================================
   Meadow Day — the page
   Peekaboo Meadow + Feed the Friends, family voices, sunset ending.
   Everything runs on the phone: no accounts, no analytics, and family
   recordings never leave the device.
   ========================================================= */

import {
  ANIMALS,
  ANIMAL_SAYS,
  COPY_MOVES,
  FOODS,
  HIDING_SPOTS,
  PHRASES,
  PHRASE_LABELS,
  SESSION_MINUTES,
  animalById,
  foodById
} from "./data.mjs?v=5";
import {
  normalizeSettings,
  turnLanguages,
  speechText,
  phraseText,
  pickSpot,
  pickAnimal,
  foodChoices,
  isRightFood,
  isNearTarget,
  createSession,
  sessionPhase,
  rankVoices,
  chooseVoice,
  narratorClipUrl,
  stillBusy,
  cheerThenNext,
  FED_CHEER_MS,
  NARRATOR_RATE,
  NARRATOR_PITCH,
  TURN_MAX_MS,
  friendLeavesAt,
  FRIEND_DUCK_MS,
  foodToHint,
  nudgeDue,
  NUDGE_IDLE_MS,
  skyTapTarget,
  coplayPrompt,
  starterVoiceKeys,
  recordLanguage,
  minutesLeft,
  pausedSession,
  endingFor,
  endingCaption,
  surpriseFor,
  buddyFor,
  surprisePrompt,
  bubbleBatch,
  popMakesButterfly,
  WAND_REST_MS,
  rainDue,
  rainFlowers,
  rainPrompt,
  RAIN_MS,
  RAINBOW_MS,
  RAIN_TAP_WINDOW_MS,
  MAX_FLOWERS,
  copyDue,
  copyMoveFor,
  copyPrompt,
  COPY_MS,
  friendLift,
  cloudHintDue,
  cloudHintPrompt,
  CLOUD_HINT_MS
} from "./logic.mjs?v=14";
import { doubleTapGate } from "./gate.mjs?v=2";
import { characterSVG, setState, tapMove, tapReaction, TAP_MOVES } from "./characters.mjs?v=3";
import { sceneryArt, skyArt } from "./scenery.mjs?v=1";
import { HIDE_SEEK_KEY, hideSeekDue, firstSeek, whereLines, dhappaLines, hideSeekPrompt } from "./hideseek.mjs?v=1";
import {
  VISITOR_KEY,
  VISITOR_ARRIVE_MS,
  VISITOR_TIP_MS,
  visitorById,
  visitorSoundDue,
  visitorTurn,
  visitorPlace,
  nextVisitor,
  visitorArt,
  visitorMove,
  visitorSpeech,
  visitorPrompt,
  visitorNotes,
  arriveNotes
} from "./visitors.mjs?v=1";
import {
  HAPPENING_KEY,
  HAPPENING_FIRST_MS,
  HAPPENING_RETRY_MS,
  HAPPENING_ARRIVE_MS,
  HAPPENING_LEAVE_MS,
  HAPPENING_TIP_MS,
  happeningById,
  happeningDue,
  happeningLeavesAt,
  happeningSoundDue,
  happeningStillClear,
  happeningReachBox,
  nextHappeningAt,
  chooseHappening,
  happeningSpeech,
  happeningTurn,
  happeningPrompt,
  happeningNotes,
  happeningArriveNotes,
  happeningArt,
  arriveFrames,
  leaveFrames,
  idleFrames,
  tapFrames
} from "./happenings.mjs?v=1";
import * as clips from "./voice-store.mjs";
import {
  tapNotes,
  giggleNotes,
  callNotes,
  callLength,
  clipLevelGain,
  CLIP_MOODS,
  CALL_LEVEL,
  sunNotes,
  twinkleNotes,
  snoreNotes,
  sneezeNotes,
  hiccupNotes,
  boingNotes,
  blowNotes,
  popNotes,
  dripNotes,
  rainbowNotes,
  kiteNotes,
  reactionNotes,
  notesLength
} from "./sounds.mjs?v=9";
import { wakeAudio, audioIsStuck, retireAudio, wakeSpeech, onEveryTap } from "../../js/sound-wake.mjs?v=1";

const SETTINGS_KEY = "meadowDay.settings";
const NIGHT_KEY = "meadowDay.nightAt";
const REST_AFTER_SUNSET_MS = 30 * 60 * 1000;

const $ = (id) => document.getElementById(id);

/* ---------------- settings ---------------- */

function loadSettings() {
  try {
    return normalizeSettings(JSON.parse(localStorage.getItem(SETTINGS_KEY) || "{}"));
  } catch {
    return normalizeSettings({});
  }
}
let settings = loadSettings();
function saveSettings() {
  settings = normalizeSettings(settings);
  try { localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings)); } catch { /* private mode */ }
}

/* ---------------- audio ---------------- */

let ctx = null;
let master = null;
let muted = false;
let playToken = 0;
const liveSources = new Set();
const bufferCache = new Map(); // url or clip key -> AudioBuffer
let clipKeys = new Set();

function ensureAudio() {
  // Sound put to sleep by the lock screen, a call or a long break and
  // never woken: let it go and make a new one, inside this tap.
  if (ctx && audioIsStuck(ctx)) {
    // Closing it stops its sounds; the phone's voice is left talking.
    liveSources.clear();
    retireAudio(ctx);
    ctx = null;
    lastTapFader = null;
  }
  if (!ctx) {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    ctx = new AC();
    master = ctx.createGain();
    master.gain.value = muted ? 0 : 0.8;
    master.connect(ctx.destination);
  }
  // Wakes it from any sleep, "interrupted" (iPhone) as well as "suspended".
  wakeAudio(ctx);
  return ctx;
}

// Every tap checks the sound first, even a tap that plays nothing itself.
onEveryTap(() => {
  if (ctx) ensureAudio();
  wakeSpeech();
});

function decode(arrayBuffer) {
  return new Promise((resolve, reject) => {
    // Older Safari only supports the callback form.
    const p = ctx.decodeAudioData(arrayBuffer, resolve, reject);
    if (p && typeof p.then === "function") p.then(resolve, reject);
  });
}

async function bufferFromUrl(url) {
  if (bufferCache.has(url)) return bufferCache.get(url);
  const res = await fetch(url);
  if (!res.ok) throw new Error("Missing sound " + url);
  const buf = await decode(await res.arrayBuffer());
  bufferCache.set(url, buf);
  return buf;
}

async function bufferFromClip(key) {
  const cacheKey = "clip:" + key;
  if (bufferCache.has(cacheKey)) return bufferCache.get(cacheKey);
  const blob = await clips.getClip(key);
  if (!blob) throw new Error("No clip " + key);
  const buf = await decode(await blob.arrayBuffer());
  bufferCache.set(cacheKey, buf);
  return buf;
}

function playBuffer(buf, maxSec = 4) {
  return new Promise((resolve) => {
    if (!ctx || !buf) return resolve();
    const src = ctx.createBufferSource();
    src.buffer = buf;
    src.connect(master);
    liveSources.add(src);
    const len = Math.min(buf.duration, maxSec);
    let finished = false;
    const done = () => {
      if (finished) return;
      finished = true;
      liveSources.delete(src);
      resolve();
    };
    src.onended = done;
    // A paused or interrupted audio clock (iPhone after a call, the lock
    // screen or speech) never fires onended; don't let the game wait forever.
    setTimeout(done, len * 1000 + 600);
    try {
      src.start(0, 0, len);
    } catch {
      done();
    }
  });
}

/* Narrator: the phone's own text-to-speech, used for any line nobody recorded. */
let voices = [];
function refreshVoices() {
  if ("speechSynthesis" in window) voices = window.speechSynthesis.getVoices() || [];
}
if ("speechSynthesis" in window) {
  refreshVoices();
  window.speechSynthesis.addEventListener?.("voiceschanged", refreshVoices);
}

function pickVoice(lang) {
  return chooseVoice(voices, lang, lang === "hi" ? settings.voiceHi : settings.voiceEn);
}

function speak(text, lang, voiceOverride) {
  return new Promise((resolve) => {
    if (!text || !("speechSynthesis" in window)) return resolve();
    const u = new SpeechSynthesisUtterance(text);
    const v = voiceOverride || pickVoice(lang);
    if (v) u.voice = v;
    u.lang = v ? v.lang : lang === "hi" ? "hi-IN" : "en-IN";
    u.rate = NARRATOR_RATE;
    u.pitch = NARRATOR_PITCH;
    let finished = false;
    const done = () => {
      if (finished) return;
      finished = true;
      resolve();
    };
    u.onend = done;
    u.onerror = done;
    // Some Android browsers never fire onend; don't let the game hang.
    setTimeout(done, 1500 + text.length * 120);
    window.speechSynthesis.speak(u);
  });
}

function stopAllSound() {
  playToken++;
  // Only cancel when something is talking: on iPhone a cancel straight
  // before a new line can swallow that line without a word.
  if ("speechSynthesis" in window) {
    const synth = window.speechSynthesis;
    if (synth.speaking || synth.pending) synth.cancel();
  }
  for (const s of liveSources) {
    try { s.stop(); } catch { /* already stopped */ }
  }
  liveSources.clear();
}

/*
 * Shipped narrator clips: audio/narrator/manifest.json maps a line key
 * (the same keys as family recordings) to a file next to it. It ships empty;
 * drop in warm, human-sounding clips and they replace the phone's voice.
 */
let narratorClips = {};
fetch("audio/narrator/manifest.json")
  .then((r) => (r.ok ? r.json() : {}))
  .then((m) => (narratorClips = m && typeof m === "object" ? m : {}))
  .catch(() => {});

/** One spoken line: family recording, else a shipped narrator clip, else a bundled sound, else the phone's voice. */
async function playLine(line) {
  if (muted) return;
  if (line.pause) return new Promise((r) => setTimeout(r, line.pause));
  // An animal's own voice is never the narrator's: see playCall.
  if (line.call) return playCall(line.call.animal, line.call.mood);
  if (line.rec && clipKeys.has(line.rec)) {
    try {
      return await playBuffer(await bufferFromClip(line.rec), 6);
    } catch { /* fall through to the next source */ }
  }
  const narrated = line.rec && !line.named && narratorClipUrl(narratorClips, line.rec);
  if (narrated) {
    try {
      return await playBuffer(await bufferFromUrl(narrated), 6);
    } catch { /* fall through */ }
  }
  if (line.url) {
    try {
      return await playBuffer(await bufferFromUrl(line.url), 3);
    } catch { /* fall through */ }
  }
  return speak(line.text, line.lang);
}

/**
 * Play lines in order. A new call interrupts the old one, so every tap feels instant.
 * With `who` (a character holder), that animal moves its mouth while the lines play.
 */
let talker = null;
// The token of the say() still running (or -1), so a tap that only wants to
// talk when all is quiet can tell a line is coming, even while it loads.
let sayingToken = -1;
const sayInFlight = () => sayingToken === playToken;
async function say(lines, who) {
  stopAllSound();
  if (talker && talker !== who) talker.classList.remove("is-talk");
  talker = who || null;
  const token = playToken;
  sayingToken = token;
  if (who) setState(who, "is-talk");
  for (const line of lines) {
    if (token !== playToken) return false;
    await playLine(line);
  }
  if (sayingToken === token) sayingToken = -1;
  if (who && token === playToken) who.classList.remove("is-talk");
  return token === playToken;
}

// One moment of play = one language when the grown-up picked "Both"
// (Hindi this time, English next time), so the narrator never says a
// line twice. Every line builder below takes the moment's language(s).
let narratorTurn = 0;
const turnLangs = () => turnLanguages(settings.lang, narratorTurn++);
// Hindi is spoken from Devanagari (speechText), which the phone's Hindi
// voice reads far more naturally than the Roman spelling on screen.
const nameLines = (a, ls) => ls.map((l) => ({ rec: `animal:${a.id}:${l}`, text: speechText("animal", a.id, l), lang: l }));
const foodLines = (f, ls) => ls.map((l) => ({ rec: `food:${f.id}:${l}`, text: speechText("food", f.id, l), lang: l }));
// The animal's own voice (moo, woof...) in a mood: hello, happy or notThis.
const callLine = (a, mood = "hello") => ({ call: { animal: a, mood } });
// "The cow says moo moo!": the narrator's line for a found animal tapped again.
const saysLines = (a, ls) => ls.map((l) => ({ rec: `says:${a.id}:${l}`, text: speechText("says", a.id, l) || a.call, lang: l }));
// "Stomp like the elephant!": the friend's invitation in a copy-me.
const copyLines = (a, ls) => ls.map((l) => ({ rec: `copy:${a.id}:${l}`, text: speechText("copy", a.id, l), lang: l }));
// A line with the child's name skips the shipped narrator clips (recorded
// without a name), so the name is still spoken.
const phraseLines = (key, ls) =>
  ls.map((l) => ({
    rec: `phrase:${key}:${l}`,
    text: speechText("phrase", key, l, settings.childName),
    lang: l,
    named: Boolean(settings.childName) && /\{name\}/.test(PHRASES[key]?.[l] || "")
  }));

/* Tiny sound effects made in code (no files): pop, rustle, munch. */
function sfx(kind) {
  if (!ctx || muted) return;
  const t = ctx.currentTime;
  const g = ctx.createGain();
  g.connect(master);
  if (kind === "pop") {
    const o = ctx.createOscillator();
    o.type = "sine";
    o.frequency.setValueAtTime(420, t);
    o.frequency.exponentialRampToValueAtTime(980, t + 0.12);
    g.gain.setValueAtTime(0.25, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.18);
    o.connect(g);
    o.start(t);
    o.stop(t + 0.2);
    return;
  }
  // Noise-based: rustle (soft, long), munch (three short bites) or puff (a cloud's soft "fff")
  const len = kind === "munch" ? 0.5 : kind === "puff" ? 0.4 : 0.35;
  const buf = ctx.createBuffer(1, Math.floor(ctx.sampleRate * len), ctx.sampleRate);
  const data = buf.getChannelData(0);
  for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
  const src = ctx.createBufferSource();
  src.buffer = buf;
  const f = ctx.createBiquadFilter();
  f.type = kind === "rustle" ? "bandpass" : "lowpass";
  f.frequency.value = kind === "munch" ? 900 : kind === "puff" ? 700 : 2500;
  src.connect(f);
  f.connect(g);
  g.gain.setValueAtTime(0, t);
  if (kind === "munch") {
    [0, 0.16, 0.32].forEach((d) => {
      g.gain.linearRampToValueAtTime(0.35, t + d + 0.02);
      g.gain.linearRampToValueAtTime(0, t + d + 0.1);
    });
  } else if (kind === "puff") {
    g.gain.linearRampToValueAtTime(0.14, t + 0.06);
    g.gain.linearRampToValueAtTime(0, t + len);
  } else {
    g.gain.linearRampToValueAtTime(0.12, t + 0.05);
    g.gain.linearRampToValueAtTime(0, t + len);
  }
  src.start(t);
}

/* Each animal's soft tap sound and giggle (notes from sounds.mjs, made in code).
   `out` is where they go: the master volume, or a tap's own fader (tapSound). */
function playNotes(notes, out = master) {
  if (!ctx || muted) return;
  const t0 = ctx.currentTime + 0.005;
  for (const n of notes) {
    const t = t0 + n.start;
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    const soft = ctx.createBiquadFilter();
    soft.type = "lowpass";
    soft.frequency.value = 2400; // rounds off any edge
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

/*
 * An animal's own voice, in a mood (hello, happy or notThis). Its sound comes
 * from, in order: a family recording of the call, the bundled clip (every
 * animal has one), else the call made in code (sounds.mjs) if the clip can't load. A recording is
 * played a little higher for happy and a little lower and softer for "not
 * this one". Never the narrator or the phone's voice: that is the narrator's job.
 * Resolves when the sound has finished (or was cut short by a new tap).
 */
async function playCall(a, mood = "hello") {
  if (!ctx || muted || !a) return;
  const m = CLIP_MOODS[mood] || CLIP_MOODS.hello;
  const token = playToken;
  let buf = null;
  if (clipKeys.has(`call:${a.id}`)) {
    try { buf = await bufferFromClip(`call:${a.id}`); } catch { /* try the next source */ }
  }
  if (!buf && a.sound) {
    try { buf = await bufferFromUrl(a.sound); } catch { /* fall back to the code-made call */ }
  }
  if (token !== playToken || muted) return; // a newer tap took over while loading
  if (buf) return playClipInMood(buf, m);
  const notes = callNotes(a.id, mood);
  playSyllables(notes);
  return new Promise((r) => setTimeout(r, Math.round(callLength(notes) * 1000) + 60));
}

/*
 * Each recorded call is measured once and played at the same loudness as
 * the others (see clipLevelGain in sounds.mjs), so no animal is startlingly
 * louder than the rest. The clip files themselves are not changed.
 */
const clipLevels = new WeakMap(); // AudioBuffer -> gain
function levelOf(buf) {
  if (!clipLevels.has(buf)) {
    let gain = 1;
    try { gain = clipLevelGain(buf.getChannelData(0), buf.sampleRate); } catch { /* play as is */ }
    clipLevels.set(buf, gain);
  }
  return clipLevels.get(buf);
}

/** A recorded clip at the mood's pitch and loudness, faded out if it runs long. */
function playClipInMood(buf, m) {
  return new Promise((resolve) => {
    const src = ctx.createBufferSource();
    const g = ctx.createGain();
    src.buffer = buf;
    src.playbackRate.value = m.rate;
    src.connect(g);
    g.connect(master);
    const len = Math.min(buf.duration / m.rate, m.maxSec);
    const t = ctx.currentTime;
    const level = m.gain * levelOf(buf);
    g.gain.setValueAtTime(level, t);
    g.gain.setValueAtTime(level, t + Math.max(0, len - 0.12));
    g.gain.linearRampToValueAtTime(0.0001, t + len); // no click if it is cut short
    liveSources.add(src);
    let finished = false;
    const done = () => {
      if (finished) return;
      finished = true;
      liveSources.delete(src);
      resolve();
    };
    src.onended = done;
    setTimeout(done, len * 1000 + 400);
    try {
      src.start(t);
      src.stop(t + len + 0.02);
    } catch {
      done();
    }
  });
}

/** Plays code-made call syllables (see sounds.mjs). A new tap stops them. */
let noiseBuf = null;
function playSyllables(syllables) {
  if (!ctx || muted) return;
  const t0 = ctx.currentTime + 0.005;
  const path = (param, pts, t, dur) => {
    param.setValueAtTime(pts[0][1], t);
    for (const [f, v] of pts.slice(1)) param.linearRampToValueAtTime(v, t + f * dur);
  };
  for (const s of syllables) {
    const t = t0 + s.start;
    let src;
    if (s.noise) {
      if (!noiseBuf) {
        noiseBuf = ctx.createBuffer(1, Math.floor(ctx.sampleRate * 0.3), ctx.sampleRate);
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
    liveSources.add(src);
    src.onended = () => liveSources.delete(src);
    src.start(t);
    src.stop(t + s.dur + 0.02);
  }
}

/**
 * The sound for a tap move, from the animal's own reaction (TAP_REACTIONS in
 * characters.mjs): a soft boop, a giggle, a "wheee", a trill or a yawn, all
 * made in code. Returns how long to wait before the narrator speaks (ms):
 * nothing after the quick boop, otherwise until the sound has finished.
 */
let lastTapFader = null;
function tapSound(id, move) {
  const { sound } = tapReaction(id, move);
  const notes = reactionNotes(sound, id);
  playNotes(notes, tapFader());
  return sound === "boop" ? 0 : Math.ceil(notesLength(notes) * 1000) + 15;
}

/**
 * Each tap's sound goes through a fader of its own. A new tap fades the last
 * tap's sound out in a few hundredths of a second, so a toddler tapping fast
 * hears each new sound clearly and they never pile up louder.
 */
const TAP_FADE_S = 0.03;
function tapFader() {
  if (!ctx || muted) return master;
  const now = ctx.currentTime;
  const old = lastTapFader;
  if (old) {
    old.gain.setValueAtTime(old.gain.value, now);
    old.gain.linearRampToValueAtTime(0, now + TAP_FADE_S);
    setTimeout(() => old.disconnect(), 200);
  }
  const fader = ctx.createGain();
  fader.gain.value = 1;
  fader.connect(master);
  lastTapFader = fader;
  return fader;
}

/* ---------------- screens ---------------- */

const screens = { start: $("start"), meadow: $("meadow"), night: $("night") };
function show(name) {
  for (const [key, el] of Object.entries(screens)) {
    const on = key === name;
    el.hidden = !on;
    el.classList.toggle("is-active", on);
  }
}

/* ---------------- the grown-up's line in the sky ---------------- */

// One short line per moment for the parent ("Ask: Where's the cow?"), so the
// game always gives the grown-up something to say. A grown-up can turn it off.
function setCoplay(moment, animalId, el = $("coplay")) {
  showCoplay(coplayPrompt(moment, animalId, settings.lang), el);
}

function showCoplay(all, el = $("coplay")) {
  const lines = settings.tips ? all : [];
  el.innerHTML = "";
  for (const l of lines) {
    // A Hindi line shows in Devanagari, with the Roman spelling small under it.
    if (l.deva) {
      el.appendChild(coplaySpan("coplay-line coplay-deva", l.lang, l.deva));
      el.appendChild(coplaySpan("coplay-roman", l.lang, l.text));
    } else {
      el.appendChild(coplaySpan("coplay-line", l.lang, l.text));
    }
  }
  el.hidden = lines.length === 0;
}

function coplaySpan(className, lang, text) {
  const span = document.createElement("span");
  span.className = className;
  span.lang = lang;
  span.textContent = text;
  return span;
}

function setPhase(phase) {
  document.body.classList.remove("phase-day", "phase-evening", "phase-night");
  document.body.classList.add("phase-" + phase);
}

/* ---------------- peekaboo meadow ---------------- */

const spotsEl = $("spots");
const peekCaption = $("peekCaption");
const peek = {
  spot: 0, animal: null, revealed: false, misses: 0, finds: 0, recent: [], busySince: null,
  // A found friend stays to play: when it was found, the child's last tap
  // on it, the timer that sends it on, and whether it is ducking away.
  foundAt: 0, lastTapAt: 0, leaveTimer: 0, leaving: false, talkId: 0, talking: false,
  // Silly surprises: the find of the last one and its kind, so they stay rare and varied.
  lastSurpriseFind: 0, lastSurprise: null,
  // Copy me moves: the find of the last one, so they stay a treat.
  lastCopyFind: 0,
  // Hide and seek (hideseek.mjs): the rounds of this visit, and whether this
  // round is one, with the friend named and its tail peeking out.
  rounds: 0, seek: false
};
// A turn (a found animal, a friend eating) holds the game for a moment, never for good.
const isBusy = (state) => stillBusy(state.busySince, Date.now());

HIDING_SPOTS.forEach((spot, i) => {
  const btn = document.createElement("button");
  btn.type = "button";
  btn.className = "spot";
  btn.dataset.index = String(i);
  btn.setAttribute("aria-label", spot.en);
  // Drawn hiding places, in the same style as the animals (emoji only if a drawing is missing).
  btn.innerHTML = `<span class="peeker" aria-hidden="true"></span><span class="cover" aria-hidden="true">${sceneryArt(spot.id) || spot.emoji}</span>`;
  btn.addEventListener("pointerdown", (e) => {
    e.preventDefault();
    tapSpot(i);
  });
  btn.addEventListener("keydown", (e) => {
    if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      tapSpot(i);
    }
  });
  spotsEl.appendChild(btn);
});
const spotEls = () => Array.from(spotsEl.children);

/*
 * The first round of a visit is hide and seek, with a different friend in a
 * different place from last visit's first round (kept on this phone only).
 */
function firstSeekOfVisit() {
  let saved = null;
  try { saved = localStorage.getItem(HIDE_SEEK_KEY); } catch { /* private mode */ }
  const pick = firstSeek(saved, HIDING_SPOTS.length, peek.recent);
  try { localStorage.setItem(HIDE_SEEK_KEY, JSON.stringify(pick)); } catch { /* private mode */ }
  return pick;
}

function hideNextAnimal(announce) {
  clearTimeout(peek.leaveTimer);
  peek.leaveTimer = 0;
  peek.leaving = false;
  // A hide and seek friend nobody found yet (the child went to feed the
  // friends and came back) is still hiding there: the round isn't lost.
  const carry = peek.seek && !peek.revealed && peek.animal;
  if (!carry) {
    peek.rounds++;
    peek.seek = hideSeekDue(peek.rounds);
    const first = peek.rounds === 1 ? firstSeekOfVisit() : null;
    peek.animal = first ? animalById[first.animal] : pickAnimal(peek.recent);
    peek.recent.push(peek.animal.id);
    peek.spot = first ? first.spot : pickSpot(HIDING_SPOTS.length, peek.spot);
  }
  peek.revealed = false;
  peek.misses = 0;
  spotEls().forEach((el, i) => {
    el.classList.remove("reveal", "hint", "leaving", "peeking", "peek-left");
    el.querySelectorAll(".buddy").forEach((b) => b.remove());
    const peeker = el.querySelector(".peeker");
    setState(peeker, null);
    peeker.classList.remove(...TAP_MOVES, "is-lifted", ...SURPRISE_MOVES);
    peeker.innerHTML = i === peek.spot ? characterSVG(peek.animal.id) : "";
  });
  if (peek.seek) showTail();
  peekCaption.textContent = "";
  hidingCoplay();
  markActivity(); // a new round: the quiet-time clock starts again
  // Hide and seek names the friend ("गाय कहाँ छुपी है?"); other rounds ask "Who is hiding?".
  if (announce) say(peek.seek ? whereLines(peek.animal.id, turnLangs()) : phraseLines("who", turnLangs()));
}

/** The grown-up's line for the Peekaboo round as it stands: hiding (a tail peeking out in hide and seek) or found. */
function hidingCoplay() {
  if (peek.revealed) setCoplay("found", peek.animal.id);
  else if (peek.seek) showCoplay(hideSeekPrompt(peek.animal.id, settings.lang));
  else setCoplay("hiding", peek.animal.id);
}

/*
 * Hide and seek: the friend's tail peeks out beside its hiding place, on
 * the right, or on the left where the right side has no room on screen
 * (the picture is turned round, so it is still the tail that shows).
 */
function showTail() {
  const el = spotEls()[peek.spot];
  if (!el) return;
  el.classList.remove("peek-left");
  el.classList.add("peeking");
  const r = el.getBoundingClientRect();
  if (r.width && r.right + r.width * TAIL_REACH > window.innerWidth - 4) el.classList.add("peek-left");
}
/** How far past its hiding place a peeking tail reaches, as a share of the place's width (meadow.css). */
const TAIL_REACH = 0.26;

function replay(el, cls) {
  el.classList.remove(cls);
  void el.offsetWidth; // restart the CSS animation
  el.classList.add(cls);
}

/** The found friend talks; peek.talking stays true until its words finish. */
function friendSays(lines, peeker) {
  const id = ++peek.talkId;
  peek.talking = true;
  return say(lines, peeker).then((ok) => {
    if (id === peek.talkId) peek.talking = false;
    return ok;
  });
}

/** (Re)plan when the found friend moves on: after a calm pause from the last tap. */
function planLeave() {
  clearTimeout(peek.leaveTimer);
  const wait = Math.max(0, friendLeavesAt(peek.foundAt, peek.lastTapAt) - Date.now());
  peek.leaveTimer = setTimeout(friendLeaves, wait);
}

/** The calm pause is over: the friend ducks back down, then the next one hides. */
function friendLeaves() {
  peek.leaveTimer = 0;
  if (!peek.revealed || peek.leaving) return;
  if (!screens.meadow.classList.contains("is-active") || activeScene !== "peek") return;
  // Still saying its line or giggling: let it finish first (never for good).
  if (peek.talking && Date.now() - peek.lastTapAt < TURN_MAX_MS) {
    peek.leaveTimer = setTimeout(friendLeaves, 600);
    return;
  }
  peek.busySince = null;
  if (endIfNight()) return;
  peek.leaving = true;
  const el = spotEls()[peek.spot];
  el.classList.add("leaving");
  el.classList.remove("reveal", "wiggle");
  peek.leaveTimer = setTimeout(() => {
    peek.leaveTimer = 0;
    if (!screens.meadow.classList.contains("is-active") || activeScene !== "peek") return;
    if (endIfNight()) return;
    hideNextAnimal(true); // "Who is hiding?" starts every round
  }, FRIEND_DUCK_MS);
}

async function tapSpot(i) {
  ensureAudio();
  const el = spotEls()[i];
  if (peek.leaving) return; // the friend is ducking away; the next one hides in a moment
  if (i !== peek.spot) {
    replay(el, "rustle");
    sfx("rustle");
    flutter(el);
    peek.misses++;
    // After two empty spots, the hiding place gives a little wiggle.
    if (peek.misses >= 2 && !peek.revealed) replay(spotEls()[peek.spot], "hint");
    return;
  }
  const a = peek.animal;
  const peeker = el.querySelector(".peeker");
  if (peek.revealed) {
    // The child keeps playing with the friend: it stays, and every tap
    // gives it a little longer before it moves on.
    peek.lastTapAt = Date.now();
    peek.busySince = peek.lastTapAt;
    replay(el, "wiggle");
    const pause = tapSound(a.id, tapMove(peeker));
    friendSays([...(pause ? [{ pause }] : []), ...saysLines(a, turnLangs())], peeker);
    planLeave();
    return;
  }
  if (isBusy(peek)) return;
  peek.busySince = Date.now();
  peek.foundAt = peek.lastTapAt = peek.busySince;
  peek.revealed = true;
  peek.finds++;
  el.classList.remove("hint", "peeking");
  liftFriend(el);
  el.classList.add("reveal");
  peekCaption.textContent = `${a.hi} · ${a.en}`;
  setCoplay("found", a.id);
  tapMove(peeker, { first: true });
  const ls = turnLangs();
  const lines = [callLine(a), ...nameLines(a, ls)];
  if (peek.seek) {
    // Hide and seek: it pops out giggling, "धप्पा!", then says hello as usual.
    const giggle = giggleNotes(a.id);
    playNotes(giggle, tapFader());
    lines.unshift({ pause: Math.ceil(notesLength(giggle) * 1000) + 15 }, ...dhappaLines(ls));
  } else {
    tapSound(a.id, "is-tap1");
  }
  if (peek.finds % 3 === 0) lines.push(...phraseLines("praise", ls));
  // Now and then, a silly surprise once the friend has said hello.
  const surprise = surpriseFor(peek.finds, peek.lastSurpriseFind, peek.lastSurprise);
  if (surprise) {
    peek.lastSurpriseFind = peek.finds;
    peek.lastSurprise = surprise;
  }
  // Or, now and then, the friend asks everyone to copy its big move.
  const copyMe = copyDue(peek.finds, peek.lastCopyFind, Boolean(surprise));
  if (copyMe) peek.lastCopyFind = peek.finds;
  const round = peek.finds;
  friendSays(lines, peeker).then((finished) => {
    if (surprise) playSurprise(surprise, round, el, peeker, a);
    else if (copyMe) playCopyMe(round, peeker, a);
    else if (finished) setState(peeker, "is-happy", 1400);
  });
  planLeave();
}

/*
 * A found friend springs up out of its hiding place into the open sky,
 * big and clear of every hiding place and of the grown-up's line
 * (friendLift in logic.mjs works out where).
 */
/** Where a found friend in this hiding place goes when lifted: the move (friendLift) and the box it then fills on screen. */
function liftPlanFor(spotEl, peeker) {
  const r = spotEl.getBoundingClientRect();
  const parentBar = meadowEl.querySelector(".parent-bar").getBoundingClientRect();
  const coplay = $("coplay");
  const coplayBottom = coplay.hidden ? 0 : coplay.getBoundingClientRect().bottom;
  const peekerSize = peeker.offsetHeight;
  const plan = friendLift({
    spot: { left: r.left, top: r.top, width: r.width, height: r.height },
    peekerSize,
    sceneryTop: spotsEl.getBoundingClientRect().top,
    skyTop: Math.max(parentBar.bottom, coplayBottom) + 8,
    viewWidth: window.innerWidth,
    viewHeight: window.innerHeight
  });
  const cx = r.left + r.width / 2 + plan.dx;
  const cy = r.top + r.height * 0.7 - peekerSize / 2 + plan.dy; // its box's bottom sits 30% up the spot (CSS)
  const half = plan.size / 2;
  return { plan, box: { left: cx - half, top: cy - half, right: cx + half, bottom: cy + half } };
}

function liftFriend(spotEl) {
  const peeker = spotEl.querySelector(".peeker");
  if (!peeker) return;
  const { plan } = liftPlanFor(spotEl, peeker);
  peeker.style.setProperty("--lift-x", plan.dx + "px");
  peeker.style.setProperty("--lift-y", plan.dy + "px");
  peeker.style.setProperty("--lift-s", String(plan.scale));
  peeker.classList.add("is-lifted");
}
// Phone turned or window resized: the found friend finds its place again.
window.addEventListener("resize", () => {
  if (peek.revealed && !peek.leaving) {
    const el = spotEls()[peek.spot];
    if (el) liftFriend(el);
  } else if (peek.seek && !peek.revealed && activeScene === "peek") showTail(); // the tail finds its side again
});

function flutter(fromEl) {
  const b = document.createElement("span");
  b.className = "flutter";
  b.textContent = Math.random() < 0.5 ? "🦋" : "🍃";
  b.setAttribute("aria-hidden", "true");
  fromEl.appendChild(b);
  setTimeout(() => b.remove(), 1400);
}

/* ---------------- silly surprises ---------------- */

// A found friend sometimes does something silly after its hello: a sneeze,
// the hiccups, a hat dropping onto its head, or a second friend popping out
// of the same hiding place. Rare (see surpriseFor), soft and short, and
// never anything the child did wrong. Everything is drawn and made in code.
const SURPRISE_MOVES = ["is-sneeze", "is-hiccup"];
const SURPRISE_MS = { sneeze: 1300, hiccup: 1400, hat: 1400, buddy: 2400 };

function playSurprise(kind, round, el, peeker, a) {
  const still = () => peek.finds === round && peek.revealed && !peek.leaving && activeScene === "peek";
  if (!still()) return;
  const later = (fn, ms) => setTimeout(() => still() && fn(), ms);
  // The friend stays for the whole surprise, then a calm pause after it.
  peek.lastTapAt = Date.now() + SURPRISE_MS[kind];
  peek.busySince = Date.now();
  planLeave();
  showCoplay(surprisePrompt(kind, settings.lang));
  if (kind === "sneeze") {
    replay(peeker, "is-sneeze");
    playNotes(sneezeNotes(a.id));
    later(() => {
      sfx("puff");
      flutter(el);
    }, 760);
    later(() => playNotes(giggleNotes(a.id)), 1250);
  } else if (kind === "hiccup") {
    replay(peeker, "is-hiccup");
    playNotes(hiccupNotes(a.id));
    later(() => playNotes(giggleNotes(a.id)), 1350);
  } else if (kind === "hat") {
    const hat = document.createElement("span");
    hat.className = "silly-hat";
    hat.textContent = "👒";
    hat.setAttribute("aria-hidden", "true");
    peeker.appendChild(hat);
    later(() => {
      playNotes(boingNotes());
      setState(peeker, "is-surprised", 900);
    }, 520);
    later(() => playNotes(giggleNotes(a.id)), 1300);
  } else if (kind === "buddy") {
    const other = buddyFor(a.id);
    const b = document.createElement("span");
    b.className = "buddy";
    b.setAttribute("aria-hidden", "true");
    b.innerHTML = characterSVG(other);
    el.appendChild(b);
    later(() => playNotes(tapNotes(other)), 250);
    later(() => setState(peeker, "is-surprised", 900), 450);
    later(() => {
      setState(b, "is-happy");
      playNotes(giggleNotes(other));
    }, 1000);
    later(() => playNotes(giggleNotes(a.id)), 1600);
    setTimeout(() => b.remove(), SURPRISE_MS.buddy + 100);
  }
  setTimeout(() => peeker.classList.remove(...SURPRISE_MOVES), SURPRISE_MS[kind] + 100);
}

/* ---------------- copy me moves ---------------- */

// Now and then a found friend does its big move and asks everyone to copy
// it: "Stomp like the elephant!". The game waits while the child and the
// grown-up stomp, jump or flap along, then the friend cheers. It never
// checks whether the child did it; whatever happens, the friend is happy.
const COPY_CLASSES = Object.values(COPY_MOVES).map((m) => `copy-${m.move}`);

function playCopyMe(round, peeker, a) {
  const still = () => peek.finds === round && peek.revealed && !peek.leaving && activeScene === "peek";
  if (!still()) return;
  const move = copyMoveFor(a.id);
  if (!move) return;
  // The friend stays for the whole move and the cheer, then a calm pause.
  peek.lastTapAt = Date.now() + COPY_MS + 1500;
  peek.busySince = Date.now();
  planLeave();
  showCoplay(copyPrompt(settings.lang));
  setState(peeker, null);
  friendSays(copyLines(a, turnLangs()), peeker).then(() => {
    if (!still()) return;
    peeker.classList.remove(...COPY_CLASSES);
    void peeker.offsetWidth;
    peeker.classList.add(`copy-${move}`);
    playNotes(tapNotes(a.id));
    setTimeout(() => {
      peeker.classList.remove(`copy-${move}`);
      if (!still()) return;
      // The cheer: whatever the child did, it was perfect.
      setState(peeker, "is-happy", 1400);
      friendSays(phraseLines("praise", turnLangs()), peeker).then((finished) => {
        if (finished && still()) playNotes(giggleNotes(a.id));
      });
    }, COPY_MS);
  });
}

/* ---------------- feed the friends ---------------- */

const dinerEl = $("diner");
const wishEl = $("wish");
const trayEl = $("tray");
const feedCaption = $("feedCaption");
const feed = { animal: null, recent: [], busySince: null, fed: 0, wrong: 0 };

function newDiner() {
  feed.animal = pickAnimal(feed.recent);
  feed.recent.push(feed.animal.id);
  feed.busySince = null;
  feed.wrong = 0;
  markActivity();
  const a = feed.animal;
  dinerEl.innerHTML = characterSVG(a.id);
  dinerEl.setAttribute("aria-label", `${a.en}, hungry`);
  dinerEl.className = "diner-animal";
  dinerEl.dataset.taps = "0";
  replay(dinerEl, "arrive");
  wishEl.textContent = foodById[a.food].emoji;
  replay(wishEl, "pop-in");
  feedCaption.textContent = `${a.hi} · ${a.en}`;
  setCoplay("hungry", a.id);
  trayEl.innerHTML = "";
  for (const f of foodChoices(a)) trayEl.appendChild(foodButton(f));
  say([callLine(a), ...phraseLines("hungry", turnLangs())], dinerEl);
}

// Tapping the hungry animal itself: its own move, straight away.
dinerEl.addEventListener("pointerdown", (e) => {
  e.preventDefault();
  ensureAudio();
  if (!feed.animal) return;
  tapSound(feed.animal.id, tapMove(dinerEl));
});

function foodButton(f) {
  const btn = document.createElement("button");
  btn.type = "button";
  btn.className = "food";
  btn.textContent = f.emoji;
  btn.dataset.food = f.id;
  btn.setAttribute("aria-label", f.en);

  let start = null;
  btn.addEventListener("pointerdown", (e) => {
    e.preventDefault();
    ensureAudio();
    if (isBusy(feed)) return;
    start = { x: e.clientX, y: e.clientY, id: e.pointerId };
    try { btn.setPointerCapture(e.pointerId); } catch { /* old browsers */ }
    btn.classList.add("lifted");
  });
  btn.addEventListener("pointermove", (e) => {
    if (!start || e.pointerId !== start.id) return;
    btn.style.transform = `translate(${e.clientX - start.x}px, ${e.clientY - start.y}px) scale(1.15)`;
  });
  const end = (e, cancelled) => {
    if (!start || e.pointerId !== start.id) return;
    const moved = Math.hypot(e.clientX - start.x, e.clientY - start.y);
    start = null;
    btn.classList.remove("lifted");
    const r = dinerEl.getBoundingClientRect();
    const pad = Math.max(90, Math.min(window.innerWidth, window.innerHeight) * 0.18);
    // Any tap counts; a drag counts if it ends anywhere near the animal.
    if (!cancelled && (moved < 14 || isNearTarget({ x: e.clientX, y: e.clientY }, r, pad))) {
      offer(f, btn);
    } else {
      springBack(btn);
    }
  };
  btn.addEventListener("pointerup", (e) => end(e, false));
  btn.addEventListener("pointercancel", (e) => end(e, true));
  btn.addEventListener("keydown", (e) => {
    if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      ensureAudio();
      if (!isBusy(feed)) offer(f, btn);
    }
  });
  return btn;
}

function springBack(btn) {
  btn.style.transition = "transform 0.35s cubic-bezier(.3,1.6,.5,1)";
  btn.style.transform = "";
  setTimeout(() => (btn.style.transition = ""), 400);
}

function flyTo(btn, target, scale) {
  const a = btn.getBoundingClientRect();
  const b = target.getBoundingClientRect();
  const dx = b.left + b.width / 2 - (a.left + a.width / 2);
  const dy = b.top + b.height * 0.6 - (a.top + a.height / 2);
  btn.style.transition = "transform 0.4s ease-in, opacity 0.4s ease-in";
  btn.style.transform = `translate(${dx}px, ${dy}px) scale(${scale})`;
}

async function offer(f, btn) {
  if (isBusy(feed)) return;
  const a = feed.animal;
  if (isRightFood(a, f.id)) {
    feed.busySince = Date.now();
    feed.fed++;
    // No narrator here: the friend munches, giggles and dances, like a pet
    // that just got its favourite treat. Stop the "I'm hungry" line too.
    stopAllSound();
    if (talker) talker.classList.remove("is-talk");
    flyTo(btn, dinerEl, 0.3);
    btn.style.opacity = "0";
    setTimeout(() => {
      setState(dinerEl, "is-eat", 1100);
      sfx("munch");
    }, 380);
    wishEl.textContent = "💛";
    replay(wishEl, "pop-in");
    // After the munch: a happy dance with its own happy voice ("Moo!"),
    // then a little giggle.
    setTimeout(() => {
      if (feed.animal !== a) return;
      replay(dinerEl, "dance");
      setState(dinerEl, "is-happy", FED_CHEER_MS - 1300);
      playCall(a, "happy").then(() => {
        if (feed.animal === a && !muted) playNotes(giggleNotes(a.id));
      });
    }, 1300);
    const diner = a;
    // Then the next hungry friend comes by itself, a few seconds later.
    await cheerThenNext({
      cheer: () => null,
      minMs: FED_CHEER_MS,
      next: () =>
        setTimeout(() => {
          if (feed.animal !== diner) return; // the scene changed meanwhile
          feed.busySince = null;
          if (!screens.meadow.classList.contains("is-active") || activeScene !== "feed") return;
          if (endIfNight()) return;
          newDiner();
        }, 400)
    });
  } else {
    // A playful head-shake and a soft "hmm, not this one?" in the animal's
    // own voice, never a buzzer or a cry. Then the narrator names what it
    // wants, once, in one language.
    setState(dinerEl, "is-no", 900);
    replay(wishEl, "pop-in");
    springBack(btn);
    say([callLine(a, "notThis"), ...foodLines(foodById[a.food], turnLangs())]);
    // Then the food it wants gives a little wiggle and a glow, the same
    // help peekaboo gives after empty spots.
    feed.wrong++;
    setTimeout(() => hintFood(a), 600);
  }
}

/** The wanted food on the tray wiggles and glows, so a child who can't match pictures yet still finds it. */
function hintFood(a) {
  if (feed.animal !== a || isBusy(feed)) return;
  const id = foodToHint(a, feed.wrong);
  const btn = id && trayEl.querySelector(`.food[data-food="${id}"]`);
  if (btn) replay(btn, "hint");
}

/* ---------------- scene switch ---------------- */

let activeScene = "peek";
function setScene(name) {
  activeScene = name;
  $("peekaboo").hidden = name !== "peek";
  $("feed").hidden = name !== "feed";
  $("peekaboo").classList.toggle("is-active", name === "peek");
  $("feed").classList.toggle("is-active", name === "feed");
  $("toPeek").classList.toggle("is-on", name === "peek");
  $("toFeed").classList.toggle("is-on", name === "feed");
  peek.busySince = null;
  feed.busySince = null;
  if (name === "peek") hideNextAnimal(true);
  else newDiner();
  placeVisitor();
  happeningInTheWay();
}
$("toPeek").addEventListener("click", () => { ensureAudio(); if (activeScene !== "peek") setScene("peek"); });
$("toFeed").addEventListener("click", () => { ensureAudio(); if (activeScene !== "feed") setScene("feed"); });

/* ---------------- session + sunset ---------------- */

let session = null;
let pausedAt = null;
let clock = null;
// Play time this session (the clock's ticks, so pauses don't count), the
// cloud hints shown so far, and whether it has rained yet.
let playedMs = 0;
let cloudHints = 0;
let rainedThisPlay = false;

/*
 * The play clock stops while a grown-up is in settings or recording, and
 * while the phone is locked or the app is in the background, so locking the
 * phone for 10 minutes no longer uses up 10 minutes of play.
 */
const pauseReasons = new Set();
function pauseClock(reason) {
  if (!session) return;
  if (pauseReasons.size === 0) pausedAt = Date.now();
  pauseReasons.add(reason);
}
function resumeClock(reason) {
  if (!pauseReasons.delete(reason) || pauseReasons.size > 0) return;
  if (session && pausedAt) session = pausedSession(session, Date.now() - pausedAt);
  pausedAt = null;
}

function startPlay() {
  ensureAudio();
  pauseReasons.clear();
  // Every play from the start screen is a new visit: it opens with hide and seek.
  peek.rounds = 0;
  peek.seek = false;
  playedMs = 0;
  cloudHints = 0;
  rainedThisPlay = false;
  pausedAt = null;
  session = createSession(settings.minutes, Date.now());
  try { localStorage.removeItem(NIGHT_KEY); } catch { /* ignore */ }
  setPhase("day");
  show("meadow");
  // Warm up the bundled animal clips so the first tap is instant.
  // Measuring each clip's loudness here too keeps that work off the first tap.
  ANIMALS.filter((a) => a.sound).forEach((a) => bufferFromUrl(a.sound).then(levelOf).catch(() => {}));
  setScene(activeScene);
  welcomeVisitor(); // a different friend comes to visit each time play starts
  resetHappenings(); // and something new comes along about once a minute
  clearInterval(clock);
  clock = setInterval(tick, 1000);
}

function tick() {
  if (!session || pausedAt || document.hidden) return;
  playedMs += 1000;
  maybeCloudHint();
  maybeHappening();
  const phase = sessionPhase(session, Date.now());
  if (phase === "evening") setPhase("evening");
  if (phase === "night") endIfNight();
}

/** Go to the sunset once the current little moment has finished. */
function endIfNight() {
  if (!session || pausedAt || document.hidden || sessionPhase(session, Date.now()) !== "night") return false;
  if (isBusy(peek) || isBusy(feed)) return false;
  goNight(true);
  return true;
}

function goNight(speakIt) {
  clearInterval(clock);
  session = null;
  clearHappening();
  stopAllSound();
  setPhase("night");
  const sleepers = $("sleepers");
  sleepers.innerHTML = "";
  for (const a of ANIMALS) {
    const s = document.createElement("span");
    s.className = "sleeper is-sleep";
    s.innerHTML = characterSVG(a.id);
    s.addEventListener("pointerdown", (e) => {
      e.preventDefault();
      snore(s, a.id);
    });
    sleepers.appendChild(s);
  }
  // "Good night" only in the evening; in the day the friends say bye bye.
  const ending = endingFor(new Date().getHours());
  $("nightCaption").textContent = endingCaption(ending, settings.childName, settings.lang);
  $("night").setAttribute("aria-label", ending === "night" ? "Good night" : "See you soon");
  setCoplay("night", null, $("nightTip"));
  show("night");
  try { localStorage.setItem(NIGHT_KEY, String(Date.now())); } catch { /* ignore */ }
  if (speakIt) {
    const ls = turnLangs();
    say(ending === "night"
      ? [...phraseLines("sunset", ls), ...phraseLines("goodnight", ls)]
      : phraseLines("byebye", ls));
  }
}

/**
 * A tap on a sleeping friend: it breathes a little deeper, a 💤 floats up
 * and it snores softly. It never wakes up; the night stays calm.
 */
const SNORE_MS = 1600;
function snore(el, id) {
  ensureAudio();
  if (el.dataset.snoring === "1") return;
  el.dataset.snoring = "1";
  replay(el, "snore");
  const z = document.createElement("span");
  z.className = "zzz";
  z.textContent = "💤";
  z.setAttribute("aria-hidden", "true");
  el.appendChild(z);
  playNotes(snoreNotes(id));
  setTimeout(() => {
    z.remove();
    el.classList.remove("snore");
    el.dataset.snoring = "";
  }, SNORE_MS);
}

/* ---------------- grown-up buttons (double tap, see gate.mjs) ---------------- */

doubleTapGate($("startGate"), openParent);
doubleTapGate($("voiceGate"), () => openGuided());
doubleTapGate($("meadowGate"), openParent, showGateHint);
doubleTapGate($("nightGate"), startPlay);
doubleTapGate($("nightHome"), goHome);
doubleTapGate($("homeGate"), goHome, showHomeHint);

/*
 * The way home (A to Z, Rhymes & songs) is for grown-ups: it sits behind a
 * double tap, in the grown-ups panel and on the sunset screen, never on a
 * toddler's single tap. A single tap on the settings button only says to
 * double tap it.
 */
const gateHint = $("gateHint");
let gateHintTimer = 0;
function showGateHint() {
  $("muteHint").hidden = true;
  $("homeHint").hidden = true;
  gateHint.hidden = false;
  clearTimeout(gateHintTimer);
  gateHintTimer = setTimeout(() => (gateHint.hidden = true), 2200);
}
const homeHint = $("homeHint");
let homeHintTimer = 0;
function showHomeHint() {
  $("muteHint").hidden = true;
  gateHint.hidden = true;
  homeHint.hidden = false;
  clearTimeout(homeHintTimer);
  homeHintTimer = setTimeout(() => (homeHint.hidden = true), 2200);
}
function goHome() {
  stopAllSound();
  location.href = "../";
}

/* ---------------- grown-ups panel ---------------- */

const parentEl = $("parent");

function openParent() {
  stopAllSound();
  pauseClock("panel");
  $("childName").value = settings.childName;
  document.querySelectorAll('input[name="lang"]').forEach((r) => (r.checked = r.value === settings.lang));
  $("minutes").value = String(settings.minutes);
  $("tipsOn").checked = settings.tips;
  // How much play is left, for the grown-up only (the clock is paused now).
  const left = session ? minutesLeft(session, pausedAt || Date.now()) : 0;
  $("timeLeft").hidden = !session;
  $("timeLeft").textContent = left <= 1
    ? "About 1 minute of play left. The clock waits while this is open."
    : `About ${left} minutes of play left. The clock waits while this is open.`;
  renderVoicePickers();
  showPanelVoices(false);
  parentEl.hidden = false;
  $("parentDone").focus();
}

/** The grown-ups panel shows either its short settings or the family voices screen. */
function showPanelVoices(on) {
  $("panelMain").hidden = on;
  $("panelVoices").hidden = !on;
  if (on) renderVoiceList();
  updateVoicesCount();
}

function updateVoicesCount() {
  // Only Meadow Day's own lines: A to Z and Rhymes keep their recordings in
  // the same on-phone store, and those shouldn't add to this count.
  const own = new Set(voiceGroups().flatMap((g) => g.rows.map((r) => r.key)));
  const n = [...clipKeys].filter((k) => own.has(k)).length;
  $("voicesCount").textContent = n ? `(${n} recorded)` : "(none yet)";
}
$("openVoices").addEventListener("click", () => showPanelVoices(true));
$("voicesBack").addEventListener("click", () => showPanelVoices(false));
$("startGuided").addEventListener("click", () => openGuided());
// The 2-minute recording, easy to find: first thing under the settings.
$("quickRecord").addEventListener("click", () => openGuided());

function closeParent() {
  settings.childName = $("childName").value;
  const lang = document.querySelector('input[name="lang"]:checked');
  if (lang) settings.lang = lang.value;
  const newMinutes = Number($("minutes").value);
  const minutesChanged = newMinutes !== settings.minutes;
  settings.minutes = newMinutes;
  settings.voiceHi = $("voiceHi").value;
  settings.voiceEn = $("voiceEn").value;
  settings.tips = $("tipsOn").checked;
  saveSettings();
  stopRecording();
  parentEl.hidden = true;
  // The clock paused while a grown-up was in settings.
  resumeClock("panel");
  if (session && minutesChanged) session = createSession(settings.minutes, Date.now());
  refreshCoplay();
  markLangButtons();
  markActivity();
}

/** After a settings change, the line in the sky follows the new language or switch. */
function refreshCoplay() {
  if (!screens.meadow.classList.contains("is-active")) return;
  if (activeScene === "peek" && peek.animal) hidingCoplay();
  else if (activeScene === "feed" && feed.animal) setCoplay("hungry", feed.animal.id);
}

$("parentClose").addEventListener("click", closeParent);
// Leaving for the home page keeps whatever was just changed in the panel.
for (const id of ["homeLink", "footHome"]) {
  $(id).addEventListener("click", () => {
    closeParent();
    stopAllSound();
  });
}
$("parentDone").addEventListener("click", closeParent);
parentEl.addEventListener("keydown", (e) => { if (e.key === "Escape") closeParent(); });

const minutesSel = $("minutes");
for (const m of SESSION_MINUTES) {
  const o = document.createElement("option");
  o.value = String(m);
  o.textContent = `${m} minutes`;
  minutesSel.appendChild(o);
}

/* Narrator voice pickers: best-sounding voices first, "Automatic" picks the top one. */
function renderVoicePickers() {
  refreshVoices();
  for (const lang of ["hi", "en"]) {
    const sel = $(lang === "hi" ? "voiceHi" : "voiceEn");
    const current = lang === "hi" ? settings.voiceHi : settings.voiceEn;
    const ranked = rankVoices(voices, lang);
    sel.innerHTML = "";
    const auto = document.createElement("option");
    auto.value = "";
    auto.textContent = ranked.length ? `Automatic (${ranked[0].name})` : "Automatic";
    sel.appendChild(auto);
    for (const v of ranked) {
      const o = document.createElement("option");
      o.value = v.voiceURI || v.name;
      o.textContent = `${v.name} · ${v.lang}`;
      sel.appendChild(o);
    }
    sel.value = ranked.some((v) => (v.voiceURI || v.name) === current) ? current : "";
  }
  // Keep the tip up until this phone has a better-quality voice: the
  // basic voices are the flat ones, and the better ones are a free download.
  const best = (lang) => rankVoices(voices, lang)[0];
  const good = (v) => Boolean(v) && /(enhanced|premium|natural|neural|google|online)/i.test(v.name || "");
  $("voiceTip").hidden = good(best("hi")) && good(best("en"));
}

function tryVoice(lang) {
  ensureAudio();
  stopAllSound();
  const id = $(lang === "hi" ? "voiceHi" : "voiceEn").value;
  const v = chooseVoice(voices, lang, id);
  const name = $("childName").value.trim();
  speak(speechText("phrase", "praise", lang, name) + " " + speechText("phrase", "who", lang, name), lang, v);
}
$("tryHi").addEventListener("click", () => tryVoice("hi"));
$("tryEn").addEventListener("click", () => tryVoice("en"));
if ("speechSynthesis" in window) {
  window.speechSynthesis.addEventListener?.("voiceschanged", () => {
    if (!parentEl.hidden) renderVoicePickers();
  });
}

function voiceGroups() {
  const name = $("childName").value.trim();
  return [
    {
      title: "Animal names",
      rows: ANIMALS.flatMap((a) => [
        { key: `animal:${a.id}:hi`, icon: a.emoji, label: `${a.hi} (Hindi)`, dark: a.tint === "dark" },
        { key: `animal:${a.id}:en`, icon: a.emoji, label: `${a.en} (English)`, dark: a.tint === "dark" }
      ])
    },
    {
      title: "Animal sounds",
      rows: ANIMALS.map((a) => ({ key: `call:${a.id}`, icon: a.emoji, label: `${a.en}: “${a.call}”`, dark: a.tint === "dark" }))
    },
    {
      title: "What the animals say",
      rows: ANIMALS.flatMap((a) => [
        { key: `says:${a.id}:hi`, icon: a.emoji, label: `${ANIMAL_SAYS[a.id].hi} (Hindi)`, dark: a.tint === "dark" },
        { key: `says:${a.id}:en`, icon: a.emoji, label: `${ANIMAL_SAYS[a.id].en} (English)`, dark: a.tint === "dark" }
      ])
    },
    {
      title: "Copy me moves",
      rows: ANIMALS.flatMap((a) => [
        { key: `copy:${a.id}:hi`, icon: a.emoji, label: `${COPY_MOVES[a.id].hi} (Hindi)`, dark: a.tint === "dark" },
        { key: `copy:${a.id}:en`, icon: a.emoji, label: `${COPY_MOVES[a.id].en} (English)`, dark: a.tint === "dark" }
      ])
    },
    {
      title: "Foods",
      rows: FOODS.flatMap((f) => [
        { key: `food:${f.id}:hi`, icon: f.emoji, label: `${f.hi} (Hindi)` },
        { key: `food:${f.id}:en`, icon: f.emoji, label: `${f.en} (English)` }
      ])
    },
    {
      title: "Little phrases",
      rows: Object.keys(PHRASES).flatMap((k) => [
        { key: `phrase:${k}:hi`, icon: "💬", label: `${phraseText(k, "hi", name)}`, hint: PHRASE_LABELS[k] },
        { key: `phrase:${k}:en`, icon: "💬", label: `${phraseText(k, "en", name)}`, hint: PHRASE_LABELS[k] }
      ])
    }
  ];
}

let recording = null; // { key, handle }

function renderVoiceList() {
  const list = $("voiceList");
  const can = clips.recordingSupported();
  $("recordUnsupported").hidden = can;
  list.innerHTML = "";
  voiceGroups().forEach((g, gi) => {
    const det = document.createElement("details");
    det.className = "voice-group";
    if (gi === 0) det.open = true;
    const recorded = g.rows.filter((r) => clipKeys.has(r.key)).length;
    const sum = document.createElement("summary");
    sum.textContent = `${g.title} (${recorded}/${g.rows.length} recorded)`;
    det.appendChild(sum);
    for (const r of g.rows) det.appendChild(voiceRow(r, can));
    list.appendChild(det);
  });
}

function voiceRow(r, can) {
  const row = document.createElement("div");
  row.className = "voice-row";
  const has = clipKeys.has(r.key);
  const isRec = recording && recording.key === r.key;
  row.innerHTML = `
    <span class="v-icon${r.dark ? " dark" : ""}" aria-hidden="true"></span>
    <span class="v-label"></span>
    <button type="button" class="v-btn v-rec${isRec ? " is-recording" : ""}"></button>
    <button type="button" class="v-btn v-play" aria-label="Play">▶</button>
    <button type="button" class="v-btn v-del" aria-label="Delete">✕</button>`;
  row.querySelector(".v-icon").textContent = r.icon;
  row.querySelector(".v-label").textContent = r.label;
  if (r.hint) row.querySelector(".v-label").title = r.hint;
  const rec = row.querySelector(".v-rec");
  rec.textContent = isRec ? "■ Stop" : has ? "● Redo" : "● Record";
  rec.setAttribute("aria-label", isRec ? "Stop recording" : `Record ${r.label}`);
  rec.disabled = !can || Boolean(recording && !isRec);
  rec.addEventListener("click", () => (isRec ? stopRecording() : startRecording(r.key)));
  const play = row.querySelector(".v-play");
  play.disabled = !has;
  play.addEventListener("click", async () => {
    ensureAudio();
    stopAllSound();
    try { await playBuffer(await bufferFromClip(r.key), 6); } catch { /* ignore */ }
  });
  const del = row.querySelector(".v-del");
  del.disabled = !has;
  del.addEventListener("click", async () => {
    await clips.deleteClip(r.key).catch(() => {});
    clipKeys.delete(r.key);
    bufferCache.delete("clip:" + r.key);
    renderVoiceList();
    updateVoicesCount();
  });
  return row;
}

async function startRecording(key) {
  ensureAudio();
  stopAllSound();
  try {
    const handle = await clips.recordClip();
    recording = { key, handle };
    renderVoiceList();
    const blob = await handle.done;
    if (blob && blob.size > 0) {
      await clips.saveClip(key, blob);
      clipKeys.add(key);
      bufferCache.delete("clip:" + key);
    }
  } catch (err) {
    console.warn("Recording failed:", err);
    const warn = $("recordUnsupported");
    warn.textContent = "The microphone isn't available. Allow microphone access for this site and try again.";
    warn.hidden = false;
  } finally {
    recording = null;
    updateVoicesCount();
    if (!parentEl.hidden && !$("panelVoices").hidden) {
      const openTitles = Array.from(document.querySelectorAll(".voice-group[open] summary")).map((s) => s.textContent.split(" (")[0]);
      renderVoiceList();
      document.querySelectorAll(".voice-group").forEach((d) => {
        d.open = openTitles.includes(d.querySelector("summary").textContent.split(" (")[0]);
      });
    }
  }
}

function stopRecording() {
  if (recording) recording.handle.stop();
}

$("childName").addEventListener("input", () => {
  // Keep the phrase labels showing the name as it's typed.
  if (!parentEl.hidden && !$("panelVoices").hidden) {
    const open = Array.from(document.querySelectorAll(".voice-group")).map((d) => d.open);
    renderVoiceList();
    document.querySelectorAll(".voice-group").forEach((d, i) => (d.open = open[i]));
  }
});

/* ---------------- the sky answers too ---------------- */

// The sky fills the top half of the phone, where toddlers tap first, so it
// answers: the sun giggles, a cloud puffs, and the open sky twinkles.
const meadowEl = screens.meadow;
const sunEl = meadowEl.querySelector(".sun-disc");
const skyClouds = Array.from(meadowEl.querySelectorAll(".sky .cloud"));
const grassEl = meadowEl.querySelector(".grass");
const SKY_PAD = 30;

// Life in the top half of the sky: a smiling sun, a kite on its string and
// a few birds gliding past now and then. All drawn in scenery.mjs.
sunEl.innerHTML = skyArt("sunface");
const skyEl = meadowEl.querySelector(".sky");
const kiteEl = document.createElement("span");
kiteEl.className = "kite";
kiteEl.innerHTML = skyArt("kite");
skyEl.appendChild(kiteEl);
const birdsEl = document.createElement("span");
birdsEl.className = "birds";
birdsEl.innerHTML = skyArt("birds");
skyEl.appendChild(birdsEl);

function bounce(el, frames, ms) {
  if (el && typeof el.animate === "function") el.animate(frames, { duration: ms, easing: "ease-out" });
}

function sparkle(x, y) {
  const s = document.createElement("span");
  s.className = "sparkle";
  s.textContent = "✨";
  s.setAttribute("aria-hidden", "true");
  s.style.left = x + "px";
  s.style.top = y + "px";
  meadowEl.appendChild(s);
  setTimeout(() => s.remove(), 900);
}

meadowEl.addEventListener("pointerdown", (e) => {
  // Only the open sky: animals, hiding spots, foods and buttons have their own answers.
  if (e.target.closest("button, .spot, .food, .diner, .tray, .parent-bar, .scene-switch")) return;
  const point = { x: e.clientX, y: e.clientY };
  const where = skyTapTarget(point, {
    sun: sunEl.getBoundingClientRect(),
    kite: kiteEl.querySelector(".kite-body").getBoundingClientRect(),
    clouds: skyClouds.map((c) => c.getBoundingClientRect()),
    skyBottom: grassEl.getBoundingClientRect().top + 20
  }, SKY_PAD);
  if (!where) return;
  ensureAudio();
  if (where === "sun") {
    bounce(sunEl, [{ scale: "1" }, { scale: "1.25" }, { scale: "0.95" }, { scale: "1" }], 600);
    playNotes(sunNotes());
  } else if (where === "kite") {
    // The kite swoops round in a loop: "wheee!"
    replay(kiteEl, "is-looping");
    playNotes(kiteNotes());
  } else if (where === "cloud") {
    const cloud = skyClouds.find((c) => isNearTarget(point, c.getBoundingClientRect(), SKY_PAD));
    bounce(cloud, [{ scale: "1" }, { scale: "1.2 0.8" }, { scale: "0.95 1.08" }, { scale: "1" }], 550);
    sfx("puff");
    cloudTapped(cloud);
  } else {
    sparkle(point.x, point.y);
    playNotes(twinkleNotes());
  }
});

/* ---------------- rain and rainbow ---------------- */

// Three taps on a cloud within a few seconds: the cloud turns grey, soft
// drops fall to the grass, flowers pop up where they land, and when the
// rain stops a rainbow comes out. Then the sky rests a while before the
// next shower, so it stays a treat. No thunder, nothing loud.
let cloudTaps = [];
let lastRainAt = 0;

function cloudTapped(cloud) {
  const now = Date.now();
  cloudTaps = cloudTaps.filter((t) => now - t <= RAIN_TAP_WINDOW_MS);
  cloudTaps.push(now);
  if (!cloud || !rainDue(cloudTaps, now, lastRainAt)) return;
  cloudTaps = [];
  lastRainAt = now;
  startRain(cloud);
}

function visibleFriend() {
  if (activeScene === "feed") return dinerEl;
  return peek.revealed ? spotEls()[peek.spot]?.querySelector(".peeker") : null;
}

function startRain(cloud) {
  rainedThisPlay = true;
  const c = cloud.getBoundingClientRect();
  const groundY = grassEl.getBoundingClientRect().top + 30;
  const rain = document.createElement("div");
  rain.className = "rain";
  rain.setAttribute("aria-hidden", "true");
  const left = Math.max(0, c.left - 20);
  rain.style.left = left + "px";
  rain.style.top = c.top + c.height * 0.6 + "px";
  rain.style.width = c.width + 40 + "px";
  const fall = Math.max(80, groundY - (c.top + c.height * 0.6));
  rain.style.height = fall + "px";
  rain.style.setProperty("--fall", fall + "px");
  for (let i = 0; i < 14; i++) {
    const d = document.createElement("span");
    d.className = "drop";
    d.style.left = Math.round(4 + Math.random() * 92) + "%";
    d.style.animationDelay = Math.round(Math.random() * 900) + "ms";
    rain.appendChild(d);
  }
  meadowEl.appendChild(rain);
  cloud.classList.add("is-raining");
  meadowEl.classList.add("is-raining");
  playNotes(dripNotes());
  rainSound(RAIN_MS / 1000);
  say(phraseLines("rain", turnLangs()));
  showCoplay(rainPrompt(settings.lang));
  const friend = visibleFriend();
  if (friend && !friend.classList.contains("is-eat")) tapMove(friend);

  // Flowers pop up on the grass where the rain lands, one after another.
  rainFlowers().forEach((f, i) =>
    setTimeout(() => {
      const fl = document.createElement("span");
      fl.className = "rain-flower";
      fl.textContent = f.kind;
      fl.setAttribute("aria-hidden", "true");
      // Under this cloud's rain, spread across it.
      const x = left + (c.width + 40) * f.x;
      fl.style.left = Math.round((x / window.innerWidth) * 1000) / 10 + "%";
      fl.style.top = Math.round(f.y * 100) + "%";
      grassEl.appendChild(fl);
      playNotes(popNotes(i + 2));
      const all = grassEl.querySelectorAll(".rain-flower");
      for (let k = 0; k < all.length - MAX_FLOWERS; k++) all[k].remove();
    }, 1200 + i * 800)
  );

  setTimeout(() => {
    rain.classList.add("is-stopping");
    cloud.classList.remove("is-raining");
    meadowEl.classList.remove("is-raining");
    setTimeout(() => rain.remove(), 700);
    showRainbow();
  }, RAIN_MS);
}

function showRainbow() {
  const r = document.createElement("span");
  r.className = "rainbow";
  r.setAttribute("aria-hidden", "true");
  skyEl.appendChild(r);
  playNotes(rainbowNotes());
  setTimeout(() => say(phraseLines("rainbow", turnLangs())), 500);
  const friend = visibleFriend();
  if (friend && !friend.classList.contains("is-eat")) setState(friend, "is-happy", 1400);
  setTimeout(() => r.classList.add("is-fading"), RAINBOW_MS - 1200);
  setTimeout(() => r.remove(), RAINBOW_MS);
}

/** Soft rain: filtered noise that swells in and fades out, quieter than any voice. */
function rainSound(seconds) {
  if (!ctx || muted) return;
  const t = ctx.currentTime;
  const buf = ctx.createBuffer(1, Math.floor(ctx.sampleRate * seconds), ctx.sampleRate);
  const data = buf.getChannelData(0);
  for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
  const src = ctx.createBufferSource();
  src.buffer = buf;
  const f = ctx.createBiquadFilter();
  f.type = "lowpass";
  f.frequency.value = 1400;
  const g = ctx.createGain();
  g.gain.setValueAtTime(0, t);
  g.gain.linearRampToValueAtTime(0.05, t + 0.8);
  g.gain.setValueAtTime(0.05, t + seconds - 1);
  g.gain.linearRampToValueAtTime(0, t + seconds);
  src.connect(f);
  f.connect(g);
  g.connect(master);
  src.start(t);
}

/* ---------------- a hint that clouds can be tapped ---------------- */

// Most grown-ups never found the rain. After a little play with no rain
// yet, a cloud on screen bounces with a pointing hand, and the grown-up's
// line says "Tap a cloud 3 times: rain!" for a few seconds. Twice at most.
function maybeCloudHint() {
  if (!cloudHintDue(playedMs, cloudHints, rainedThisPlay)) return;
  if (!screens.meadow.classList.contains("is-active") || meadowEl.classList.contains("is-raining")) return;
  if (isBusy(peek) || isBusy(feed)) return; // not over a friend's moment
  const w = window.innerWidth;
  const cloud = skyClouds.find((c) => {
    const r = c.getBoundingClientRect();
    return r.left > 10 && r.right < w - 10;
  });
  if (!cloud) return; // both clouds are drifting past the edge; try again next second
  cloudHints++;
  replay(cloud, "is-hinting");
  const hand = document.createElement("span");
  hand.className = "cloud-hand";
  hand.textContent = "👆";
  hand.setAttribute("aria-hidden", "true");
  cloud.appendChild(hand);
  setTimeout(() => {
    hand.remove();
    cloud.classList.remove("is-hinting");
  }, 3600);
  const line = $("coplay");
  showCoplay(cloudHintPrompt(settings.lang));
  const shown = line.innerHTML;
  // Then back to the line for the moment, unless something newer took its place.
  setTimeout(() => {
    if (line.innerHTML === shown) refreshCoplay();
  }, CLOUD_HINT_MS);
}

/* ---------------- bubbles ---------------- */

// A bubble wand in the grass: a tap blows a few soft bubbles that drift up
// across the meadow. A tap on a bubble pops it with a "plip" (each pop a
// step of a little tune), and every third pop becomes a butterfly. Big,
// slow bubbles, so there is no way to miss; the ones nobody pops float off.
const wandEl = $("wand");
let lastBlowAt = 0;
let pops = 0;

wandEl.addEventListener("pointerdown", (e) => {
  e.preventDefault();
  ensureAudio();
  const now = Date.now();
  if (now - lastBlowAt < WAND_REST_MS) return;
  lastBlowAt = now;
  replay(wandEl, "is-blowing");
  const onScreen = meadowEl.querySelectorAll(".bubble").length;
  const batch = bubbleBatch(onScreen);
  if (!batch.length) return;
  playNotes(blowNotes());
  const from = wandEl.querySelector(".wand-ring").getBoundingClientRect();
  batch.forEach((b) => setTimeout(() => blowBubble(b, from), b.delay));
  // The friend on screen looks up at the bubbles.
  const friend = activeScene === "feed" ? dinerEl : peek.revealed ? spotEls()[peek.spot]?.querySelector(".peeker") : null;
  if (friend && !friend.classList.contains("is-eat")) setState(friend, "is-surprised", 900);
});

function blowBubble(b, from) {
  if (!screens.meadow.classList.contains("is-active")) return;
  const el = document.createElement("span");
  el.className = "bubble";
  el.setAttribute("aria-hidden", "true");
  el.style.setProperty("--hue", String(b.hue));
  el.style.width = el.style.height = b.size + "px";
  el.style.left = from.left + from.width / 2 - b.size / 2 + "px";
  el.style.top = from.top + from.height / 2 - b.size / 2 + "px";
  meadowEl.appendChild(el);
  const rise = Math.round(window.innerHeight * b.rise);
  const wobble = Math.round(b.dx / 3);
  const fly = typeof el.animate === "function"
    ? el.animate(
        [
          { transform: "translate(0, 0) scale(0.3)", opacity: 0 },
          { transform: `translate(${wobble}px, ${-rise * 0.2}px) scale(1)`, opacity: 1, offset: 0.12 },
          { transform: `translate(${wobble * 2}px, ${-rise * 0.55}px) scale(1.04, 0.96)`, opacity: 1, offset: 0.5 },
          { transform: `translate(${b.dx}px, ${-rise}px) scale(1)`, opacity: 0.9, offset: 0.9 },
          { transform: `translate(${b.dx}px, ${-rise - 30}px) scale(1.1)`, opacity: 0 }
        ],
        { duration: b.ms, easing: "ease-out", fill: "forwards" }
      )
    : null;
  const done = setTimeout(() => el.remove(), b.ms + 50);
  el.addEventListener("pointerdown", (e) => {
    e.preventDefault();
    e.stopPropagation();
    if (el.classList.contains("is-popped")) return;
    clearTimeout(done);
    const r = el.getBoundingClientRect();
    if (fly) fly.pause();
    el.classList.add("is-popped");
    playNotes(popNotes(pops));
    pops++;
    if (popMakesButterfly(pops)) bubbleButterfly(r.left + r.width / 2, r.top + r.height / 2);
    setTimeout(() => el.remove(), 260);
  });
}

function bubbleButterfly(x, y) {
  const f = document.createElement("span");
  f.className = "bubble-butterfly";
  f.textContent = "🦋";
  f.setAttribute("aria-hidden", "true");
  f.style.left = x + "px";
  f.style.top = y + "px";
  meadowEl.appendChild(f);
  setTimeout(() => f.remove(), 2200);
}

/* ---------------- a soft nudge when play goes quiet ---------------- */

// After about 8 seconds with no tap, the meadow helps a little: the hiding
// place rustles (then the friend peeks out) and the narrator asks again, or
// the hungry friend asks again and its food wiggles. Three nudges at most
// until the child taps again.
let lastActivityAt = Date.now();
let nudges = 0;
function markActivity() {
  lastActivityAt = Date.now();
  nudges = 0;
}
document.addEventListener("pointerdown", markActivity, true);

function nudge() {
  if (!session || pausedAt || document.hidden || !parentEl.hidden || !guidedEl.hidden) return;
  if (!screens.meadow.classList.contains("is-active")) return;
  if (!nudgeDue(lastActivityAt, Date.now(), nudges)) return;
  if (activeScene === "peek") {
    if (peek.revealed || peek.leaving || isBusy(peek)) return;
    const el = spotEls()[peek.spot];
    replay(el, nudges === 0 ? "rustle" : "hint");
    say(peek.seek ? whereLines(peek.animal.id, turnLangs()) : phraseLines("who", turnLangs()));
  } else {
    const a = feed.animal;
    if (!a || isBusy(feed)) return;
    replay(wishEl, "pop-in");
    tapMove(dinerEl);
    say([callLine(a), ...phraseLines("hungry", turnLangs())], dinerEl);
    if (nudges >= 1) {
      const btn = trayEl.querySelector(`.food[data-food="${a.food}"]`);
      if (btn) replay(btn, "hint");
    }
  }
  nudges++;
}
setInterval(nudge, Math.round(NUDGE_IDLE_MS / 8));

/* ---------------- no accidental zoom or reload ---------------- */

// Two or three small fingers mashing the screen must not zoom the game
// half off screen: iPhone Safari ignores the page's no-zoom setting, so
// stop its pinch gesture here. The screens also set touch-action: none and
// the page overscroll-behavior: none (meadow.css), which stops Android's
// pull-to-refresh. The grown-ups panel keeps normal scrolling.
document.addEventListener("gesturestart", (e) => e.preventDefault());
document.addEventListener("touchmove", (e) => {
  if (e.touches && e.touches.length > 1 && !(e.target.closest && e.target.closest(".parent-overlay"))) e.preventDefault();
}, { passive: false });

/* ---------------- today's visitor ---------------- */

// Every time play starts, a different friend visits the meadow (visitors.mjs):
// a peacock, a rabbit, a frog, a duck, a squirrel or a tortoise. It walks in
// onto the hill and does its own move and sound on every tap, so each visit
// has something new to find. Which one comes is kept on this phone only.
const visitorEl = $("visitor");
const VISITOR_MOVES = ["is-dance", "is-hop", "is-leap", "is-waddle", "is-flick", "is-peek", "is-bounce"];
const VISITOR_MOVE_MS = 1100;
// How long the arrival waits for a line that is still being said (then it comes anyway).
const VISITOR_WAIT_TRIES = 15;
const VISITOR_WAIT_MS = 400;
const visitor = { id: null, taps: 0, arriveTimer: 0, tipTimer: 0, moveTimer: 0, lastSoundAt: 0 };
let visitorMemory = null; // the same bag, kept here too when the browser won't store it

function pickVisitor() {
  let saved = visitorMemory;
  try { saved = localStorage.getItem(VISITOR_KEY) || visitorMemory; } catch { /* private mode */ }
  const { id, state } = nextVisitor(saved);
  visitorMemory = state;
  try { localStorage.setItem(VISITOR_KEY, JSON.stringify(state)); } catch { /* private mode */ }
  return id;
}

/**
 * Stand on the hill (visitorPlace): in Peekaboo on top of the hiding places,
 * in Feed on the grass, clear of the hungry friend and its wish bubble.
 */
function placeVisitor() {
  if (visitorEl.hidden) return;
  const box = (el) => {
    const r = el.getBoundingClientRect();
    return { left: r.left, top: r.top, right: r.right, bottom: r.bottom };
  };
  const spots = spotsEl.getBoundingClientRect();
  const feeding = activeScene === "feed" || !(spots.height > 0);
  const plan = visitorPlace({
    groundTop: feeding ? grassEl.getBoundingClientRect().top : spots.top,
    rightCeiling: sunEl.getBoundingClientRect().bottom + 4,
    leftCeiling: meadowEl.querySelector(".parent-bar").getBoundingClientRect().bottom + 4,
    viewWidth: window.innerWidth,
    viewHeight: window.innerHeight,
    landscape: window.innerWidth > window.innerHeight,
    avoid: feeding ? [box(dinerEl), box(wishEl)] : []
  });
  if (!plan) return;
  Object.assign(visitorEl.style, {
    left: plan.left + "px",
    top: plan.top + "px",
    right: "auto",
    bottom: "auto",
    width: plan.size + "px",
    height: plan.size + "px"
  });
  happeningInTheWay(); // a happening resting where the visitor now stands fades away
}
window.addEventListener("resize", placeVisitor);

function welcomeVisitor() {
  clearTimeout(visitor.arriveTimer);
  clearTimeout(visitor.tipTimer);
  clearTimeout(visitor.moveTimer);
  const v = visitorById[pickVisitor()];
  visitor.id = v.id;
  visitor.taps = 0;
  visitor.lastSoundAt = 0;
  visitorEl.className = "visitor";
  visitorEl.dataset.visitor = v.id;
  visitorEl.setAttribute("aria-label", `${v.en}, ${v.hi}`);
  visitorEl.innerHTML = visitorArt(v.id);
  visitorEl.hidden = true;
  visitor.arriveTimer = setTimeout(() => visitorArrives(0), VISITOR_ARRIVE_MS);
}

/** Nothing is being said or played right now (or about to be). */
function nothingTalking() {
  if (sayInFlight() || liveSources.size > 0) return false;
  const synth = "speechSynthesis" in window ? window.speechSynthesis : null;
  return !(synth && (synth.speaking || synth.pending));
}

/** Nothing else is talking or in the middle of a moment, so the narrator can name the visitor. */
function narratorQuiet() {
  return !muted && !isBusy(peek) && !isBusy(feed) && !peek.talking && nothingTalking();
}

/**
 * It walks in with a little "ta-da" once "Who is hiding?" has been said, and
 * not while the grown-ups panel or the recorder is open or the phone is away.
 */
function visitorArrives(tries) {
  if (!screens.meadow.classList.contains("is-active") || !visitor.id) return;
  const away = document.hidden || !parentEl.hidden || !guidedEl.hidden;
  if (away || (tries < VISITOR_WAIT_TRIES && !nothingTalking())) {
    visitor.arriveTimer = setTimeout(() => visitorArrives(away ? tries : tries + 1), VISITOR_WAIT_MS);
    return;
  }
  const v = visitorById[visitor.id];
  visitorEl.hidden = false;
  placeVisitor();
  replay(visitorEl, "is-arriving");
  playNotes(arriveNotes());
  // The grown-up's line says who came, then goes back to the moment's line.
  // Not while a hide and seek tail is waiting to be found: that line matters more.
  if (activeScene === "peek" && peek.seek && !peek.revealed) return;
  const line = $("coplay");
  showCoplay(visitorPrompt(v.id, settings.lang));
  const shown = line.innerHTML;
  visitor.tipTimer = setTimeout(() => {
    if (line.innerHTML === shown) refreshCoplay();
  }, VISITOR_TIP_MS);
}

// After walking in it goes back to its gentle idle breathing.
visitorEl.addEventListener("animationend", (e) => {
  if (e.target === visitorEl && e.animationName === "visitor-arrive") visitorEl.classList.remove("is-arriving");
});

function tapVisitor() {
  ensureAudio();
  if (!visitor.id || visitorEl.hidden) return;
  visitor.taps++;
  // Every tap answers at once: a move and a sparkle...
  visitorEl.classList.remove("is-arriving", ...VISITOR_MOVES);
  replay(visitorEl, "is-" + visitorMove(visitor.id, visitor.taps));
  clearTimeout(visitor.moveTimer);
  visitor.moveTimer = setTimeout(() => visitorEl.classList.remove(...VISITOR_MOVES), VISITOR_MOVE_MS);
  const r = visitorEl.getBoundingClientRect();
  sparkle(r.left + r.width / 2, r.top + r.height * 0.15);
  // ...and its own sound, unless the last one was a moment ago (fast taps never pile up).
  const now = Date.now();
  if (!visitorSoundDue(visitor.lastSoundAt, now)) return;
  visitor.lastSoundAt = now;
  const notes = visitorNotes(visitor.id);
  playNotes(notes);
  // Its name, then its line, after its sound, and only when nothing else is
  // talking, so a tap here never cuts off the hiding or feeding game. A name
  // and its line share one language in "Both".
  if (narratorQuiet()) {
    const ls = turnLanguages(settings.lang, visitorTurn(visitor.taps));
    say([{ pause: Math.round(notesLength(notes) * 1000) }, ...visitorSpeech(visitor.id, visitor.taps, ls)]);
  }
}
visitorEl.addEventListener("pointerdown", (e) => {
  e.preventDefault();
  tapVisitor();
});
visitorEl.addEventListener("keydown", (e) => {
  if (e.key === "Enter" || e.key === " ") {
    e.preventDefault();
    tapVisitor();
  }
});

/* ---------------- a new happening about once a minute ---------------- */

// While a child plays, something small and new comes into the meadow on
// its own about once a minute (happenings.mjs): a balloon, butterflies, a
// ball, a little bird or a toy plane. A tap makes it wiggle, play its own
// sound and say its name. Left alone, it drifts gently back the way it
// came: nothing to win or lose, no countdown. Its whole path is kept clear
// of the animals, the wish bubble, today's visitor and the grown-up
// buttons. Which one comes is kept on this phone only.
const happening = {
  el: null, art: null, id: null, plan: null, dx: 0, taps: 0, spoken: 0,
  arrivedAt: NaN, lastTapAt: null, lastSoundAt: 0, dueAt: HAPPENING_FIRST_MS,
  leaving: false, fading: false, move: null, idle: null, tipTimer: 0, tipShown: null
};
let happeningMemory = null; // the same bag, kept here too when the browser won't store it
// Grown-ups who asked their phone for less motion get a gentle fade in and out, with no bobbing.
const calmMotion = () => typeof window.matchMedia === "function" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

/** A box on screen, or null when it isn't showing. */
function screenBox(el) {
  if (!el || el.hidden) return null;
  const r = el.getBoundingClientRect();
  return r.width > 0 && r.height > 0 ? { left: r.left, top: r.top, right: r.right, bottom: r.bottom } : null;
}

/**
 * A box from the page's layout, ignoring any animation playing on it (a
 * friend still growing in, a visitor mid-hop), measured from its parent's box.
 */
function layoutBox(el) {
  if (!el || el.hidden || !el.offsetParent) return null;
  const p = el.offsetParent.getBoundingClientRect();
  const left = p.left + el.offsetLeft;
  const top = p.top + el.offsetTop;
  return el.offsetWidth > 0 && el.offsetHeight > 0 ? { left, top, right: left + el.offsetWidth, bottom: top + el.offsetHeight } : null;
}

/** Grow a box by shares of its own size: up, right, down, left. */
function grow(b, up = 0, right = 0, down = 0, left = 0) {
  if (!b) return null;
  const w = b.right - b.left;
  const h = b.bottom - b.top;
  return { left: b.left - w * left, top: b.top - h * up, right: b.right + w * right, bottom: b.bottom + h * down };
}

/** A strip as wide as `maxW` (or the screen), centred, from `top` for `height` px. */
function centredStrip(top, height, maxW) {
  const w = Math.min(window.innerWidth * 0.9, maxW);
  return { left: (window.innerWidth - w) / 2, top, right: (window.innerWidth + w) / 2, bottom: top + height };
}

/** Where a happening may go right now, and everything it must keep clear of. */
function happeningLayout() {
  const avoid = [];
  const add = (b) => { if (b) avoid.push(b); };
  const vmin = Math.min(window.innerWidth, window.innerHeight);
  // The grown-up buttons, and the strip under them where their "double tap" hints appear.
  const bar = meadowEl.querySelector(".parent-bar");
  const barBox = screenBox(bar);
  add(barBox);
  bar.querySelectorAll("button, .hold-hint").forEach((el) => add(screenBox(el)));
  if (barBox) add({ left: 0, top: barBox.top, right: Math.min(window.innerWidth, barBox.left + 360), bottom: barBox.bottom + 40 });
  // The grown-up's line: its words change with each moment and can run to
  // several lines, so keep its whole width and a few lines' height clear.
  const tip = $("coplay");
  if (!tip.hidden) {
    add(centredStrip(tip.getBoundingClientRect().top, 110, 460));
    add(screenBox(tip)); // and the line itself, should it ever run longer
  }
  // Today's visitor, with room for its leaps and hops.
  add(grow(layoutBox(visitorEl), 0.5, 0.15, 0.05, 0.45));
  if (activeScene === "peek") {
    // Every hiding place, where any of them may lift its friend into the sky
    // (with room for a hat dropping on and a wiggle), and the second friend
    // who sometimes pops out beside it.
    const buddy = Math.min(110, Math.max(70, vmin * 0.18));
    spotEls().forEach((el) => {
      const b = screenBox(el);
      if (!b) return;
      add({ ...b, right: b.left + (b.right - b.left) * 0.92 + buddy });
      const peeker = el.querySelector(".peeker");
      if (peeker) add(grow(liftPlanFor(el, peeker).box, 0.3, 0.12, 0.05, 0.12));
    });
    add(centredStrip(peekCaption.getBoundingClientRect().top, 40, 360)); // "Gaay · Cow" when a friend is found
  } else {
    // The hungry friend (its whole place, even while it is still growing in),
    // its wish bubble, and the food tray.
    add(screenBox(dinerEl.parentElement));
    add(grow(layoutBox(dinerEl), 0.1, 0.1, 0, 0.1));
    add(grow(layoutBox(wishEl), 0.15, 0.15, 0.15, 0.15));
    add(screenBox(trayEl));
    add(centredStrip(feedCaption.getBoundingClientRect().top, 40, 360));
  }
  add(layoutBox(wandEl)); // from the layout: its blowing wiggle mustn't count
  add(screenBox(meadowEl.querySelector(".scene-switch")));
  // Best kept clear too, so their own taps still work: the sun, the kite and the clouds.
  const prefer = [screenBox(sunEl), screenBox(kiteEl.querySelector(".kite-body")), ...skyClouds.map(screenBox)].filter(Boolean);
  return {
    viewWidth: window.innerWidth,
    viewHeight: window.innerHeight,
    top: (barBox ? barBox.bottom : 0) + 4,
    skyBottom: grassEl.getBoundingClientRect().top,
    bottom: window.innerHeight - 4,
    avoid,
    prefer
  };
}

/** Called each second of play (tick): bring the next one when it's due, and send one on when its time is up. */
function maybeHappening() {
  const evening = !session || sessionPhase(session, Date.now()) !== "day";
  if (happening.el) {
    if (happening.leaving) return;
    // Evening: the meadow winds down, so it heads home too.
    if (evening || playedMs >= happeningLeavesAt(happening.arrivedAt, happening.lastTapAt)) happeningLeaves();
    else happeningInTheWay(); // something new where it rests (a caption, a moved friend)? it fades away instead of covering it
    return;
  }
  if (playedMs < happening.dueAt) return;
  // Nothing new once the sunset is near, behind the grown-ups panel, or with the phone away.
  const away = evening || !screens.meadow.classList.contains("is-active") || document.hidden || !parentEl.hidden || !guidedEl.hidden;
  const busy = isBusy(peek) || isBusy(feed) || meadowEl.classList.contains("is-raining");
  if (!happeningDue({ playedMs, dueAt: happening.dueAt, busy, away })) return;
  let saved = happeningMemory;
  try { saved = localStorage.getItem(HAPPENING_KEY) || happeningMemory; } catch { /* private mode */ }
  const pick = chooseHappening(saved, happeningLayout());
  if (!pick) {
    happening.dueAt = playedMs + HAPPENING_RETRY_MS; // no room right now: look again a little later
    return;
  }
  happeningMemory = pick.state;
  try { localStorage.setItem(HAPPENING_KEY, JSON.stringify(pick.state)); } catch { /* private mode */ }
  happeningArrives(pick.id, pick.plan);
}

function happeningArrives(id, plan) {
  const h = happeningById[id];
  const el = document.createElement("button");
  el.type = "button";
  el.className = "happening";
  el.dataset.happening = id;
  el.setAttribute("aria-label", `${h.en}, ${h.hi}`);
  el.innerHTML = happeningArt(id);
  // Styled here, so nothing else on the page has to change.
  Object.assign(el.style, {
    position: "absolute",
    left: plan.left + "px",
    top: plan.top + "px",
    width: plan.size + "px",
    height: plan.size + "px",
    padding: "0",
    margin: "0",
    border: "0",
    background: "transparent",
    zIndex: "2", // a found friend (z 3) always stays in front
    touchAction: "none",
    webkitTapHighlightColor: "transparent"
  });
  const art = el.firstElementChild;
  Object.assign(art.style, { display: "block", width: "100%", height: "100%", overflow: "visible", pointerEvents: "none" });
  meadowEl.appendChild(el);
  Object.assign(happening, {
    el, art, id, plan, taps: 0, spoken: 0, arrivedAt: playedMs, lastTapAt: null, lastSoundAt: 0, leaving: false, fading: false,
    // From just off its side of the screen.
    dx: plan.from === "left" ? -(plan.left + plan.size + 8) : window.innerWidth - plan.left + 8
  });
  // The button travels in; the drawing inside breathes and answers taps,
  // so a tap on the way in never stops it coming.
  if (typeof el.animate === "function") {
    if (calmMotion()) {
      happening.move = el.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 600, fill: "both" });
      if (typeof art.pauseAnimations === "function") art.pauseAnimations(); // no flapping wings or spinning propeller
    } else {
      happening.move = el.animate(arriveFrames(id, happening.dx), { duration: HAPPENING_ARRIVE_MS, easing: "ease-out", fill: "both" });
      happening.idle = art.animate(idleFrames(id), { duration: 2600, iterations: Infinity, easing: "ease-in-out" });
    }
  }
  el.addEventListener("pointerdown", (e) => {
    e.preventDefault();
    e.stopPropagation();
    tapHappening(el);
  });
  el.addEventListener("keydown", (e) => {
    if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      tapHappening(el);
    }
  });
  // A soft "ting-ting" only when nothing is being said, so it never talks over the game.
  if (nothingTalking()) playNotes(happeningArriveNotes());
  // The grown-up's line says what came, then goes back to the moment's line.
  const line = $("coplay");
  showCoplay(happeningPrompt(id, settings.lang));
  const shown = line.innerHTML;
  happening.tipShown = shown;
  clearTimeout(happening.tipTimer);
  happening.tipTimer = setTimeout(() => {
    if (line.innerHTML === shown) refreshCoplay();
  }, HAPPENING_TIP_MS);
}

function tapHappening(el) {
  ensureAudio();
  if (el !== happening.el || happening.fading) return;
  happening.taps++;
  happening.lastTapAt = playedMs;
  // Drifting away? It comes back to play (not when it is fading because
  // something now stands there, and not in the evening, when it heads home).
  const evening = !session || sessionPhase(session, Date.now()) !== "day";
  if (happening.leaving && !happening.fading && !evening && happening.move) {
    happening.leaving = false;
    happening.move.reverse();
  }
  // Every tap answers at once: its happy move and a sparkle...
  if (typeof happening.art.animate === "function") {
    const frames = calmMotion() ? [{ transform: "scale(1)" }, { transform: "scale(1.08)" }, { transform: "scale(1)" }] : tapFrames(happening.id);
    happening.art.animate(frames, { duration: 700, easing: "ease-out", composite: "add" });
  }
  const r = el.getBoundingClientRect();
  sparkle(r.left + r.width / 2, r.top + r.height * 0.2);
  // ...and its own sound, unless the last one was a moment ago (fast taps never pile up).
  const now = Date.now();
  if (!happeningSoundDue(happening.lastSoundAt, now)) return;
  happening.lastSoundAt = now;
  const notes = happeningNotes(happening.id);
  playNotes(notes);
  // Its name, then its line, after its sound, and only when nothing else is talking.
  // Counting only the taps that spoke keeps name, then line, in one language, however fast the taps come.
  if (narratorQuiet()) {
    happening.spoken++;
    const ls = turnLanguages(settings.lang, happeningTurn(happening.spoken));
    say([{ pause: Math.round(notesLength(notes) * 1000) }, ...happeningSpeech(happening.id, happening.spoken, ls)]);
  }
}

/** Drifts gently back the way it came; the next one comes about a minute later. */
function happeningLeaves() {
  const el = happening.el;
  if (!el || happening.leaving) return;
  happening.leaving = true;
  if (happening.move) happening.move.cancel();
  if (typeof el.animate !== "function") return clearHappening();
  const frames = calmMotion() ? [{ opacity: 1 }, { opacity: 0 }] : leaveFrames(happening.id, happening.dx);
  const move = el.animate(frames, { duration: HAPPENING_LEAVE_MS, easing: "ease-in", fill: "forwards" });
  happening.move = move;
  // A tap on the way out turns it round (tapHappening); only a finished leave takes it away.
  move.onfinish = () => {
    if (happening.el === el && happening.leaving && happening.move === move && move.playbackRate > 0) clearHappening();
  };
}

/** Takes it away at once and plans the next one, about a minute after this one came. */
function clearHappening() {
  clearTimeout(happening.tipTimer);
  if (happening.el) {
    if (happening.move) happening.move.cancel();
    if (happening.idle) happening.idle.cancel();
    happening.el.remove();
    happening.dueAt = nextHappeningAt(happening.arrivedAt, playedMs);
    // The grown-up's line no longer talks about something that has gone.
    const line = $("coplay");
    if (happening.tipShown && line.innerHTML === happening.tipShown && screens.meadow.classList.contains("is-active")) refreshCoplay();
  }
  Object.assign(happening, { el: null, art: null, id: null, plan: null, move: null, idle: null, leaving: false, fading: false, tipShown: null });
}

/** A new play: nothing on screen, the first one about a minute in. */
function resetHappenings() {
  clearHappening();
  happening.dueAt = HAPPENING_FIRST_MS;
}

/**
 * After a scene switch or a turn of the phone, or as play goes on,
 * something may now stand where it rests (or it may be off the screen):
 * then it fades away where it is, rather than cover anyone, and can no
 * longer be tapped.
 */
function happeningInTheWay() {
  const el = happening.el;
  if (!el || happening.fading) return;
  // Not while a grown-up is in the panel: the phone's keyboard opening there is not a reason to go.
  if (!parentEl.hidden || !guidedEl.hidden) return;
  const reach = happeningReachBox(happening.plan);
  const layout = happeningLayout();
  const onScreen = happening.plan.left >= 0 && happening.plan.top >= 0 &&
    happening.plan.left + happening.plan.size <= layout.viewWidth && happening.plan.top + happening.plan.size <= layout.viewHeight;
  if (onScreen && happeningStillClear(reach, layout.avoid)) return;
  happening.leaving = true;
  happening.fading = true;
  el.style.pointerEvents = "none";
  // Stop where it is (no jump back to its resting place), then fade.
  if (happening.move) happening.move.pause();
  const target = typeof happening.art.animate === "function" ? happening.art : null;
  if (!target) return clearHappening();
  const fade = target.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 500, fill: "forwards" });
  fade.onfinish = () => {
    if (happening.el === el) clearHappening();
  };
}
window.addEventListener("resize", happeningInTheWay);

/* ---------------- start ---------------- */

const playBtn = $("playBtn");
let starting = false;
function onPlay(e) {
  e.preventDefault();
  if (starting) return;
  starting = true;
  // Sound unlocks only inside the tap itself. Drawing the meadow is the
  // biggest piece of work on the page, so the Play button shows its press
  // first and the meadow comes on the next frame: the tap reacts at once
  // even on a slow phone.
  ensureAudio();
  const go = $("playGo");
  go.classList.add("is-pressed");
  requestAnimationFrame(() =>
    setTimeout(() => {
      go.classList.remove("is-pressed");
      startPlay();
    }, 0)
  );
  setTimeout(() => (starting = false), 500);
}
playBtn.addEventListener("pointerdown", onPlay);
playBtn.addEventListener("click", onPlay);
$("playGo").addEventListener("pointerdown", onPlay);
$("playGo").addEventListener("click", onPlay);

// A new family shouldn't have to guess where to tap: a tap anywhere on the
// start screen starts play. Only the grown-ups button (double tap to open) and the
// friends (who say hello first) are left out.
$("start").addEventListener("pointerdown", (e) => {
  if (e.target.closest(".gate-btn, .start-friend, #playBtn, #playGo, .intro-card, .start-more")) return;
  onPlay(e);
});

// A few friends peek up on the start screen; a tap makes one wiggle and
// giggle, and then play starts.
const FRIEND_HELLO_MS = 700;
const startFriends = $("startFriends");
for (const id of ["cow", "monkey", "elephant", "hen"]) {
  const f = document.createElement("span");
  f.className = "start-friend";
  f.innerHTML = characterSVG(id);
  f.addEventListener("pointerdown", (e) => {
    e.preventDefault();
    ensureAudio();
    setState(f, "is-happy", 1200);
    const move = tapMove(f);
    tapSound(id, move);
    // A friend's happy wiggle and sound, then the meadow opens.
    setTimeout(() => {
      if ($("start").classList.contains("is-active") && !starting) onPlay({ preventDefault() {} });
    }, FRIEND_HELLO_MS);
  });
  startFriends.appendChild(f);
}

/*
 * Mute is for grown-ups: one stray tap from a toddler must not silence the
 * game, so it takes a double tap. A single tap only shows a small
 * "Double tap to mute" hint.
 */
const muteHint = $("muteHint");
let muteHintTimer = 0;
function toggleMute() {
  muted = !muted;
  $("muteIcon").textContent = muted ? "🔇" : "🔊";
  $("muteBtn").setAttribute("aria-pressed", String(muted));
  $("muteBtn").setAttribute("aria-label", muted ? "Grown-ups: double tap to turn sound on" : "Grown-ups: double tap to mute");
  muteHint.textContent = muted ? "Double tap to unmute" : "Double tap to mute";
  if (master) master.gain.value = muted ? 0 : 0.8;
  if (muted) stopAllSound();
}
function showMuteHint() {
  gateHint.hidden = true;
  homeHint.hidden = true;
  muteHint.hidden = false;
  clearTimeout(muteHintTimer);
  muteHintTimer = setTimeout(() => (muteHint.hidden = true), 1600);
}
doubleTapGate($("muteBtn"), () => {
  muteHint.hidden = true;
  toggleMute();
}, showMuteHint);

// Pause sound when the app goes to the background.
// The play clock waits too: a locked phone doesn't use up play time.
document.addEventListener("visibilitychange", () => {
  if (document.hidden) {
    stopAllSound();
    pauseClock("hidden");
  } else {
    resumeClock("hidden");
    markActivity();
  }
});

clips.listClipKeys().then((keys) => (clipKeys = new Set(keys))).catch(() => {});

/* ---------------- every start: play together, and the language ---------------- */

// The play-together tips and the language choice show on every start, not
// only the first visit: a grandparent or a nanny playing the next day needs
// them too (100 testers, Dec 16). The tips follow the language picked:
// Devanagari for Hindi, English for English, both for both.
function markLangButtons() {
  document.querySelectorAll(".lang-btn").forEach((b) => {
    const on = b.dataset.lang === settings.lang;
    b.classList.toggle("is-on", on);
    b.setAttribute("aria-checked", String(on));
  });
  $("intro").dataset.lang = settings.lang;
}
markLangButtons();
document.querySelectorAll(".lang-btn").forEach((b) => {
  b.addEventListener("click", () => {
    settings.lang = b.dataset.lang;
    saveSettings();
    markLangButtons();
  });
});

/* ---------------- record your voice: six lines, about two minutes ---------------- */

const guidedEl = $("guided");
const guided = { lang: "hi", index: 0, handle: null, recording: false };

function starterRows(lang) {
  const icon = (key) => {
    const id = key.split(":")[1];
    return ANIMALS.find((a) => a.id === id)?.emoji || "💬";
  };
  return starterVoiceKeys(lang).map((key) => {
    const [kind, id, l] = key.split(":");
    const text = kind === "phrase" ? phraseText(id, l, settings.childName) : ANIMALS.find((a) => a.id === id)[l];
    return { key, text, icon: icon(key) };
  });
}

function openGuided() {
  stopAllSound();
  pauseClock("guided");
  guided.lang = recordLanguage(settings.lang);
  document.querySelectorAll('input[name="guidedLang"]').forEach((r) => (r.checked = r.value === guided.lang));
  const rows = starterRows(guided.lang);
  // Start at the first line nobody has recorded yet.
  const first = rows.findIndex((r) => !clipKeys.has(r.key));
  guided.index = first < 0 ? rows.length : first;
  $("guidedWarn").hidden = clips.recordingSupported();
  $("guidedWarn").textContent = "This browser can't record. Try Chrome on Android or Safari on iPhone.";
  renderGuided();
  guidedEl.hidden = false;
  $("guidedDoneBtn").focus();
}

function renderGuided() {
  const rows = starterRows(guided.lang);
  const done = guided.index >= rows.length;
  $("guidedRun").hidden = done;
  $("guidedDone").hidden = !done;
  if (done) return;
  const r = rows[guided.index];
  $("guidedStep").textContent = `${guided.index + 1} of ${rows.length}`;
  $("guidedIcon").textContent = r.icon;
  $("guidedLine").textContent = `"${r.text}"`;
  $("guidedLine").lang = guided.lang;
  const has = clipKeys.has(r.key);
  const rec = $("guidedRec");
  rec.textContent = guided.recording ? "■ Stop" : has ? "● Record again" : "● Record";
  rec.classList.toggle("is-recording", guided.recording);
  rec.disabled = !clips.recordingSupported();
  $("guidedHear").hidden = !has || guided.recording;
  $("guidedSkip").disabled = guided.recording;
}

async function guidedRecord() {
  if (guided.recording) {
    guided.handle?.stop();
    return;
  }
  const rows = starterRows(guided.lang);
  const r = rows[guided.index];
  if (!r) return;
  ensureAudio();
  stopAllSound();
  try {
    guided.handle = await clips.recordClip();
    guided.recording = true;
    renderGuided();
    const blob = await guided.handle.done;
    if (blob && blob.size > 0) {
      await clips.saveClip(r.key, blob);
      clipKeys.add(r.key);
      bufferCache.delete("clip:" + r.key);
      guided.index++; // the next line comes by itself
    }
  } catch (err) {
    console.warn("Recording failed:", err);
    $("guidedWarn").textContent = "The microphone isn't available. Allow microphone access for this site and try again.";
    $("guidedWarn").hidden = false;
  } finally {
    guided.recording = false;
    guided.handle = null;
    updateVoicesCount();
    if (!guidedEl.hidden) renderGuided();
  }
}

async function hearClip(key) {
  ensureAudio();
  stopAllSound();
  try { await playBuffer(await bufferFromClip(key), 6); } catch { /* nothing recorded */ }
}

$("guidedRec").addEventListener("click", guidedRecord);
$("guidedHear").addEventListener("click", () => {
  const r = starterRows(guided.lang)[guided.index];
  if (r) hearClip(r.key);
});
$("guidedSkip").addEventListener("click", () => {
  guided.index++;
  renderGuided();
});
$("guidedPlayAll").addEventListener("click", async () => {
  const token = ++playToken;
  for (const r of starterRows(guided.lang)) {
    if (token !== playToken || guidedEl.hidden) return;
    if (!clipKeys.has(r.key)) continue;
    ensureAudio();
    try { await playBuffer(await bufferFromClip(r.key), 6); } catch { /* skip */ }
  }
});
$("guidedAgain").addEventListener("click", () => {
  guided.index = 0;
  renderGuided();
});
document.querySelectorAll('input[name="guidedLang"]').forEach((r) =>
  r.addEventListener("change", () => {
    if (guided.recording) return;
    guided.lang = r.value;
    const first = starterRows(guided.lang).findIndex((x) => !clipKeys.has(x.key));
    guided.index = first < 0 ? starterRows(guided.lang).length : first;
    renderGuided();
  })
);

function closeGuided() {
  guided.handle?.stop();
  stopAllSound();
  guidedEl.hidden = true;
  resumeClock("guided");
  if (!parentEl.hidden && !$("panelVoices").hidden) renderVoiceList();
  markActivity();
}
$("guidedClose").addEventListener("click", closeGuided);
$("guidedDoneBtn").addEventListener("click", closeGuided);
guidedEl.addEventListener("keydown", (e) => { if (e.key === "Escape") closeGuided(); });
// "More lines": the full list of 72 lines in the grown-ups panel.
$("guidedMore").addEventListener("click", () => {
  closeGuided();
  if (parentEl.hidden) openParent();
  showPanelVoices(true);
});

/* ---------------- add to home screen (Android) ---------------- */

// Chrome on Android offers its own install prompt; it waits behind the
// grown-ups double tap, in the panel, never on the child's screens.
let installPrompt = null;
window.addEventListener("beforeinstallprompt", (e) => {
  e.preventDefault();
  installPrompt = e;
  $("installBtn").hidden = false;
});
$("installBtn").addEventListener("click", async () => {
  if (!installPrompt) return;
  installPrompt.prompt();
  try { await installPrompt.userChoice; } catch { /* dismissed */ }
  installPrompt = null;
  $("installBtn").hidden = true;
});
window.addEventListener("appinstalled", () => {
  installPrompt = null;
  $("installBtn").hidden = true;
});

// Opened again soon after a sunset? Stay on the sleeping meadow.
try {
  const nightAt = Number(localStorage.getItem(NIGHT_KEY) || 0);
  if (nightAt && Date.now() - nightAt < REST_AFTER_SUNSET_MS) goNight(false);
} catch { /* ignore */ }

// Offline play and "Add to home screen".
if ("serviceWorker" in navigator && (location.protocol === "https:" || location.hostname === "localhost")) {
  // When a newer version takes over while the start screen is still showing,
  // reload once so the family plays the new game, not the copy from last visit.
  const hadController = Boolean(navigator.serviceWorker.controller);
  let reloadedForUpdate = false;
  navigator.serviceWorker.addEventListener("controllerchange", () => {
    if (!hadController || reloadedForUpdate) return;
    if (!$("start").classList.contains("is-active")) return;
    reloadedForUpdate = true;
    location.reload();
  });
  navigator.serviceWorker.register("sw.js", { updateViaCache: "none" }).catch((err) => console.warn("Offline mode unavailable:", err));
}
