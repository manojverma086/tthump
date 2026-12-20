/* Home page: the train of friends. Now and then a little train chugs into
   the jungle at the bottom of the home page, stops in the middle and
   chugs off to the left. Each of its three open wagons carries one of
   Meadow Day's animals with only its ears showing; a tap pops it up with
   its call and its name. A tap on the engine puffs smoke and whistles.

   It runs inside the dino jungle (js/home-jungle.mjs starts it and lends
   it the jungle's sound and voice), so it only comes when the jungle has
   room, and it never reaches up past the jungle's top. With "reduce
   motion" it doesn't drive: it is simply there for a while, then gone.
   Nothing is fetched or sent; the calls are the game's own clips. */
import {
  TRAIN_FIRST_MS,
  TRAIN_ARRIVE_MS,
  TRAIN_LEAVE_MS,
  POP_MS,
  trainGap,
  trainLeavesAt,
  riderOrder,
  ridersFor,
  trainFits,
  engineLines,
  riderLines,
  engineBoard,
  engineSVG,
  coachSVG,
  engineNotes,
  arriveNotes
} from "./jungle/train.mjs?v=1";
import { ANIMALS } from "../meadow/js/data.mjs?v=5";
import { characterSVG } from "../meadow/js/characters.mjs?v=3";
import { tapNotes } from "../meadow/js/sounds.mjs?v=9";

const soundOf = Object.fromEntries(ANIMALS.map((a) => [a.id, a.sound]));

/**
 * Starts the trains. `kit` is lent by the jungle: its sound (ensureAudio,
 * running, playNotes), its voice (say) and Meadow Day's settings. Returns
 * a hush for the jungle to call when the child goes to a play area.
 */
export function startTrain(jungle, kit) {
  const clip = jungle.querySelector(".jungle-clip");
  const front = jungle.querySelector(".jungle-front");
  if (!clip || !front) return () => {};
  const calm = matchMedia("(prefers-reduced-motion: reduce)");
  const order = riderOrder();
  let visit = 0;
  let train = null;
  let stage = "away"; // away, arriving, stopped, leaving
  let stoppedAt = 0;
  let lastTapAt = null;
  let timer = null;
  let gone = false;
  const popTimers = new WeakMap();
  const lastPointer = new WeakMap();
  const sounds = {};
  let calling = null;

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
    el.setAttribute("role", "group");
    el.setAttribute("aria-label", "Train of friends");
    el.innerHTML = engine + coaches;
    return el;
  }

  /* ---------------- coming and going ---------------- */

  const jungleH = () => parseFloat(getComputedStyle(jungle).height) || 0;
  const canCome = () => !gone && jungle.isConnected && !jungle.hidden && !document.hidden && trainFits(jungleH());

  function arrive() {
    if (!jungle.isConnected) gone = true; // A to Z took the home screen away: no more trains
    if (gone) return;
    if (!canCome()) return later(arrive, 3000);
    const riders = ridersFor(order, visit++);
    // Each rider's call, ready before the first tap (the game's own clips, same site).
    for (const id of riders) {
      if (!sounds[id] && soundOf[id]) {
        const a = new Audio(new URL("meadow/" + soundOf[id], document.baseURI).href);
        a.preload = "auto";
        sounds[id] = a;
      }
    }
    train = draw(riders);
    front.after(train); // in front of the ferns, under the dinos' name clouds
    lastTapAt = null;
    if (kit.running()) kit.playNotes("train-arrive", arriveNotes());
    if (calm.matches) return stop();
    stage = "arriving";
    train.classList.add("is-arriving");
    later(stop, TRAIN_ARRIVE_MS);
  }

  function stop() {
    if (!train) return;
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
    for (const btn of train.querySelectorAll(".train-btn.is-up")) btn.classList.remove("is-up", "is-named");
    if (train.contains(document.activeElement)) document.activeElement.blur();
    if (calm.matches) return away();
    stage = "leaving";
    train.classList.remove("is-stopped");
    train.classList.add("is-leaving");
    later(away, TRAIN_LEAVE_MS);
  }

  function away() {
    if (train) train.remove();
    train = null;
    stage = "away";
    later(arrive, trainGap());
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
    if (btn.dataset.car === "engine") {
      if (kit.ensureAudio()) kit.playNotes("train-engine", engineNotes());
      kit.say(engineLines(prefs.lang), prefs);
      return;
    }
    const id = btn.dataset.rider;
    const lines = riderLines(id, prefs.lang);
    const call = sounds[id];
    if (calling && calling !== call) calling.pause();
    // The name comes once the call has had its moment, or straight away with no clip.
    if (call) {
      calling = call;
      try {
        call.currentTime = 0;
      } catch {
        /* not loaded yet */
      }
      const said = { done: false };
      const sayName = () => {
        if (said.done || gone || calling !== call) return;
        said.done = true;
        kit.say(lines, prefs);
      };
      call.onended = sayName;
      const played = call.play();
      if (played && played.catch)
        played.catch(() => {
          if (kit.ensureAudio()) kit.playNotes("train-" + id, tapNotes(id));
          sayName();
        });
      // A long clip still gives way to the name.
      setTimeout(sayName, 1600);
    } else {
      if (kit.ensureAudio()) kit.playNotes("train-" + id, tapNotes(id));
      kit.say(lines, prefs);
    }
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
  document.addEventListener("visibilitychange", () => {
    if (!document.hidden && stage === "away") later(arrive, TRAIN_FIRST_MS);
  });

  later(arrive, TRAIN_FIRST_MS);

  /* Going to a play area stops a call mid-moo (and the name after it). */
  return function hush() {
    if (calling) calling.pause();
    calling = null;
  };
}
