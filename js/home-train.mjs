/* Home page: the train of friends. Now and then a little train chugs into
   the jungle at the bottom of the home page, stops in the middle and
   chugs off to the left. Each of its open wagons (three, or two on a
   small phone) carries one of Meadow Day's animals with only its ears
   showing; a tap pops it up with its call and its name. A tap on the
   engine puffs smoke and whistles.

   It runs inside the dino jungle (js/home-jungle.mjs starts it and lends
   it the jungle's sound and voice), so it only comes when the jungle has
   room, and it never reaches up past the jungle's top. With "reduce
   motion" it doesn't drive: it fades in for a while, then fades out.
   Nothing is sent anywhere. The calls are the game's own clips, read from
   this site and played through the jungle's sound at Meadow Day's even
   loudness, cut at Meadow Day's longest call. */
import {
  TRAIN_FIRST_MS,
  TRAIN_ARRIVE_MS,
  TRAIN_LEAVE_MS,
  POP_MS,
  trainGap,
  trainLeavesAt,
  riderOrder,
  ridersFor,
  TRAIN_MAX_STOP_MS,
  coachesFor,
  trainFits,
  engineLines,
  riderLines,
  engineBoard,
  engineSVG,
  coachSVG,
  engineNotes
} from "./jungle/train.mjs?v=1";
import { ANIMALS } from "../meadow/js/data.mjs?v=5";
import { characterSVG } from "../meadow/js/characters.mjs?v=3";
import { tapNotes, clipLevelGain, CLIP_MOODS } from "../meadow/js/sounds.mjs?v=9";

/** With less motion the train fades in and out this fast (jungle.css). */
const CALM_FADE_MS = 300;
/** A drive ends when its animation does; this long after, a timer makes sure. */
const DRIVE_SLACK_MS = 600;
const soundOf = Object.fromEntries(ANIMALS.map((a) => [a.id, a.sound]));

/* An offline sound engine decodes the riders' calls ahead of the first
   tap. It never plays anything, so phones let a page make one at any
   time; a decoded call plays on the jungle's own sound later. One is
   shared by every train, and made only when the first call is read. */
let offline; // undefined: not tried yet; null: this phone has none
function aheadDecoder() {
  if (offline === undefined) {
    try {
      const Engine = window.OfflineAudioContext || window.webkitOfflineAudioContext;
      offline = Engine ? new Engine(1, 1, 44100) : null;
    } catch {
      offline = null;
    }
  }
  return offline;
}

/* Decodes the bytes with `engine` (a live or an offline one). */
function decodeWith(engine, bytes) {
  return new Promise((resolve, reject) => {
    // Older Safari only has the callback form, and needs its own copy of the bytes.
    const p = engine.decodeAudioData(bytes.slice(0), resolve, reject);
    if (p && typeof p.then === "function") p.then(resolve, reject);
  });
}

/**
 * Starts the trains. `kit` is lent by the jungle: its sound (ensureAudio,
 * playNotes, and output, the jungle's own volume), its voice (say) and
 * Meadow Day's settings. Returns
 * a hush for the jungle to call when the child goes to a play area.
 */
export function startTrain(jungle, kit) {
  const clip = jungle.querySelector(".jungle-clip");
  const front = jungle.querySelector(".jungle-front");
  if (!clip || !front) return () => {};
  const calm = matchMedia("(prefers-reduced-motion: reduce)");
  const order = riderOrder();
  let seated = 0;
  let train = null;
  let stage = "away"; // away, arriving, stopped, leaving
  let stoppedAt = 0;
  let lastTapAt = null;
  let timer = null;
  let gone = false;
  const popTimers = new WeakMap();
  const lastPointer = new WeakMap();
  const clipBytes = {}; // id -> the clip file's bytes, read once
  const clipBufs = {}; // id -> the decoded call, once sound is on
  let calling = null; // the call playing now
  let callToken = 0; // a newer tap takes over the voice
  let nameTimer = null;

  const later = (fn, ms) => {
    clearTimeout(timer);
    timer = setTimeout(fn, ms);
  };

  /* ---------------- drawing ---------------- */

  function board(lines) {
    const [a, b] = lines;
    return `<span class="car-board" aria-hidden="true"><span class="car-board-first" lang="${a.lang}">${a.text}</span>${
      b ? `<span class="car-board-second" lang="${b.lang}">${b.text}</span>` : ""
    }</span>`;
  }

  function draw(riders) {
    const lang = kit.settings().lang;
    const named = (lines) => lines.map((l) => `<span class="sr-only" lang="${l.lang}">${l.text}</span>`).join(" ");
    const engine = `<div class="train-car train-car--engine">
      <button class="train-btn" type="button" data-car="engine">${named(engineBoard("both"))}<span class="car-bob"><span class="train-puff" aria-hidden="true"><i></i><i></i><i></i></span>${engineSVG()}${board(engineBoard(lang))}</span></button>
    </div>`;
    const coaches = riders
      .map(
        (id, i) => `<div class="train-car train-car--coach">
      <button class="train-btn" type="button" data-car="coach" data-rider="${id}">${named(riderLines(id, "both"))}<span class="car-bob"><span class="coach-rider" aria-hidden="true">${characterSVG(id)}</span>${coachSVG(i)}${board(riderLines(id, lang))}</span></button>
    </div>`
      )
      .join("");
    const el = document.createElement("div");
    el.className = "train";
    el.style.setProperty("--cars", String(riders.length));
    el.setAttribute("role", "group");
    el.setAttribute("aria-label", "Train of friends");
    el.innerHTML = engine + coaches;
    return el;
  }

  /* ---------------- coming and going ---------------- */

  const jungleH = () => parseFloat(getComputedStyle(jungle).height) || 0;
  const canCome = () => !gone && jungle.isConnected && !jungle.hidden && !document.hidden && trainFits(jungleH());

  /* The next train is built ahead, while nothing else is happening, so
     its arrival only puts it on the page. */
  let next = null;
  function prepare() {
    if (next || gone) return;
    const riders = ridersFor(order, seated, coachesFor(innerWidth));
    next = { riders, el: draw(riders) };
    // Each rider's call is made ready now, long before the train comes, but
    // only where a train has room to come (else it's read when one does).
    if (canCome()) for (const id of riders) readClip(id);
  }
  const prepareSoon = () => setTimeout(prepare, 1000);

  function arrive() {
    if (!jungle.isConnected) return goAway(); // A to Z took the home screen away: no more trains
    if (gone) return;
    if (!canCome()) return later(arrive, 3000);
    // Built for another screen width (the phone was turned): build it again.
    if (next && next.riders.length !== coachesFor(innerWidth)) next = null;
    prepare();
    const riders = next.riders;
    train = next.el;
    next = null;
    seated += riders.length;
    // Each rider's call, ready before the first tap (the game's own clips, on this site).
    for (const id of riders) readClip(id);
    front.after(train); // in front of the ferns, under the dinos' name clouds
    lastTapAt = null;
    if (calm.matches) return stop();
    stage = "arriving";
    train.addEventListener("animationend", (e) => {
      // The drive itself, not a puff or a bob inside it.
      if (e.target !== e.currentTarget) return;
      if (stage === "arriving") stop();
      else if (stage === "leaving") away();
    });
    train.classList.add("is-arriving");
    later(stop, TRAIN_ARRIVE_MS + DRIVE_SLACK_MS); // in case the drive's end is never seen
  }

  function stop() {
    if (!train || stage === "stopped") return;
    stage = "stopped";
    stoppedAt = Date.now();
    train.classList.remove("is-arriving");
    train.classList.add("is-stopped");
    waitToLeave();
  }

  function waitToLeave() {
    later(leave, Math.max(0, trainLeavesAt(stoppedAt, lastTapAt) - Date.now()));
  }

  function leave() {
    if (!train) return;
    const here = Date.now();
    // Never pull away from a child mid-tap: wait for the animal to sit down.
    if (here < trainLeavesAt(stoppedAt, lastTapAt)) return waitToLeave();
    // Nor from a grown-up's keyboard or screen reader on one of its cars (up to the longest wait).
    if (keyboardOn() && here < stoppedAt + TRAIN_MAX_STOP_MS) {
      lastTapAt = here;
      return waitToLeave();
    }
    for (const btn of train.querySelectorAll(".train-btn.is-up")) btn.classList.remove("is-up", "is-named");
    if (train.contains(document.activeElement)) document.activeElement.blur();
    // Leaving: taps no longer hold it, and a fading train takes no taps (jungle.css).
    stage = "leaving";
    if (calm.matches) {
      train.classList.add("is-fading");
      return later(away, CALM_FADE_MS);
    }
    train.classList.remove("is-stopped");
    train.classList.add("is-leaving");
    later(away, TRAIN_LEAVE_MS + DRIVE_SLACK_MS); // in case the drive's end is never seen
  }

  function away() {
    if (stage === "away") return;
    if (train) train.remove();
    train = null;
    stage = "away";
    later(arrive, trainGap());
    prepareSoon();
  }

  /* The home screen is gone for good: no more trains, and the calls are let go. */
  function goAway() {
    gone = true;
    clearTimeout(timer);
    document.removeEventListener("visibilitychange", onVisible);
    for (const id of Object.keys(clipBufs)) delete clipBufs[id];
    for (const id of Object.keys(clipBytes)) delete clipBytes[id];
    next = null;
  }

  // :focus-visible is new in Safari 15.4; asking for it on older phones would throw.
  const FOCUS_VISIBLE = window.CSS?.supports?.("selector(:focus-visible)") ? ".train-btn:focus-visible" : null;
  const keyboardOn = () => !!FOCUS_VISIBLE && !!train && !!train.querySelector(FOCUS_VISIBLE);

  /* ---------------- the riders' calls ----------------
     Read from this site when the train comes, decoded once sound is on,
     and played like Meadow Day plays them: each turned to the same
     loudness (clipLevelGain), through the jungle's volume, cut with a
     short fade at Meadow Day's longest call. */

  /* Reads a rider's call and gets it ready to play before any tap: the
     bytes are read, decoded by an offline engine (which needs no tap and
     makes no sound) and turned to Meadow Day's loudness. A first tap then
     only starts it, with nothing loading or decoding in between. */
  function readClip(id) {
    if (clipBytes[id] || !soundOf[id]) return;
    clipBytes[id] = fetch(new URL("meadow/" + soundOf[id], document.baseURI).href)
      .then((res) => (res.ok ? res.arrayBuffer() : null))
      .catch(() => null);
    const engine = aheadDecoder();
    if (engine && !clipBufs[id]) clipBufs[id] = ready(id, engine);
  }

  /* The call decoded with `engine` and levelled; null if it can't be. */
  function ready(id, engine) {
    const p = Promise.resolve(clipBytes[id])
      .then((bytes) => (bytes ? decodeWith(engine, bytes) : null))
      .then((buf) => (buf ? { buf, gain: levelOf(buf) } : null))
      .catch(() => {
        // Couldn't decode (or a sound engine replaced mid-decode, js/sound-wake.mjs): try again next tap.
        if (clipBufs[id] === p) delete clipBufs[id];
        return null;
      });
    return p;
  }

  function decoded(id, ctx) {
    if (!clipBufs[id]) clipBufs[id] = ready(id, ctx);
    return clipBufs[id];
  }

  function levelOf(buf) {
    try {
      return clipLevelGain(buf.getChannelData(0), buf.sampleRate, CLIP_MOODS.hello.maxSec);
    } catch {
      return 1;
    }
  }

  /* Stops the call playing now, with a short fade so it never clicks. */
  function quiet() {
    if (!calling) return;
    const { src, g, ctx } = calling;
    calling = null;
    try {
      const t = ctx.currentTime;
      g.gain.cancelScheduledValues(t);
      g.gain.setValueAtTime(g.gain.value, t);
      g.gain.linearRampToValueAtTime(0.0001, t + 0.08);
      src.stop(t + 0.1);
    } catch {
      /* already over */
    }
  }

  /* Plays a rider's call; resolves with how long it lasts, in seconds (0 if none). */
  async function playCall(id, token) {
    const ctx = kit.ensureAudio();
    if (!ctx) return 0;
    const clip = await decoded(id, ctx);
    if (token !== callToken || gone || !jungle.isConnected) return 0; // a newer tap, or the child moved on
    if (kit.output()?.context !== ctx) return 0; // the sound was replaced meanwhile (js/sound-wake.mjs)
    if (!clip) {
      kit.playNotes("train-" + id, tapNotes(id));
      return 0.2;
    }
    quiet();
    const src = ctx.createBufferSource();
    const g = ctx.createGain();
    try {
      src.buffer = clip.buf;
      src.connect(g);
      g.connect(kit.output());
    } catch {
      return 0;
    }
    const len = Math.min(clip.buf.duration, CLIP_MOODS.hello.maxSec);
    const t = ctx.currentTime;
    g.gain.setValueAtTime(clip.gain, t);
    g.gain.setValueAtTime(clip.gain, t + Math.max(0, len - 0.12));
    g.gain.linearRampToValueAtTime(0.0001, t + len);
    try {
      src.start(t);
      src.stop(t + len + 0.02);
    } catch {
      return 0;
    }
    calling = { src, g, ctx };
    src.onended = () => {
      if (calling && calling.src === src) calling = null;
    };
    return len;
  }

  /* ---------------- taps ---------------- */

  /* What a tap looks like: drawn at once, on the touch itself. */
  function cheer(btn) {
    if (stage === "stopped") {
      lastTapAt = Date.now();
      waitToLeave();
    }
    const again = btn.classList.contains("is-up");
    btn.classList.remove("is-up");
    if (again) requestAnimationFrame(() => btn.classList.add("is-up", "is-named"));
    else btn.classList.add("is-up", "is-named");
    clearTimeout(popTimers.get(btn));
    popTimers.set(
      btn,
      setTimeout(() => btn.classList.remove("is-up", "is-named"), POP_MS)
    );
  }

  /* What it sounds like: on the click, which every phone counts as a real tap for sound and speech. */
  function speak(btn) {
    if (gone || !jungle.isConnected) return;
    const prefs = kit.settings();
    // A new tap takes over: the last call stops, and its name is never said.
    const token = ++callToken;
    clearTimeout(nameTimer);
    quiet();
    if (btn.dataset.car === "engine") {
      if (kit.ensureAudio()) kit.playNotes("train-engine", engineNotes());
      kit.say(engineLines(prefs.lang), prefs);
      return;
    }
    const id = btn.dataset.rider;
    const lines = riderLines(id, prefs.lang);
    // The call first, then its name once the call is over.
    playCall(id, token).then((len) => {
      if (token !== callToken || gone || !jungle.isConnected) return;
      nameTimer = setTimeout(() => {
        if (token === callToken && !gone && jungle.isConnected) kit.say(lines, prefs);
      }, Math.round(len * 1000) + 80);
    });
  }

  jungle.addEventListener("pointerdown", (e) => {
    const btn = e.target.closest?.(".train-btn");
    if (!btn) return;
    lastPointer.set(btn, e.timeStamp);
    cheer(btn);
  });
  jungle.addEventListener("click", (e) => {
    const btn = e.target.closest?.(".train-btn");
    if (!btn) return;
    // A keyboard or screen-reader press has no pointerdown before it.
    const t = lastPointer.get(btn);
    if (t === undefined || e.timeStamp - t > 1000) cheer(btn);
    lastPointer.delete(btn);
    speak(btn);
  });

  // Away from the page: no train is waiting when the child comes back to an empty screen.
  function onVisible() {
    if (!document.hidden && stage === "away") later(arrive, TRAIN_FIRST_MS);
  }
  document.addEventListener("visibilitychange", onVisible);

  later(arrive, TRAIN_FIRST_MS);
  prepareSoon();

  /* Going to a play area stops a call mid-moo, and the name after it. */
  return function hush() {
    callToken++;
    clearTimeout(nameTimer);
    quiet();
  };
}
