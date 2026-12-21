/* Tap & Roar inside the Android app.
   Loaded first on every page of the app's copy of the game (see
   scripts/build-android-web.mjs). The website never loads this file.

   - Marks the page with the "in-app" class, so a style can tell.
   - Hides the grown-ups' feedback button (the app has no internet
     permission, so that form could never be sent) and the "Add to home
     screen" tip (the game already is an app).
   - Skips the offline service worker: every file is already inside the app.
   - Gives the game a working phone voice. Android's built-in browser view
     (WebView) has no text-to-speech of its own, so lines nobody recorded
     would be silent. When the app offers its speech bridge
     (window.TapRoarSpeech), speechSynthesis is replaced by a small stand-in
     that asks Android's own text-to-speech to say the line, using only
     voices that are on the phone. */
(function () {
  "use strict";
  var root = document.documentElement;
  root.classList.add("in-app");
  root.setAttribute("data-app", "android");

  var style = document.createElement("style");
  style.textContent =
    ".in-app #feedbackBtn, .in-app #feedbackHint, .in-app #feedbackModal, .in-app .field.install { display: none !important; }";
  (document.head || root).appendChild(style);

  try {
    var sw = navigator.serviceWorker;
    if (sw && typeof sw.register === "function") {
      sw.register = function () {
        return Promise.resolve(undefined);
      };
    }
  } catch (e) {
    /* Nothing to skip. */
  }

  var bridge = window.TapRoarSpeech;
  if (!bridge || typeof bridge.postMessage !== "function") return;

  var pageToken = Math.random().toString(36).slice(2, 8);
  var nextId = 1;
  var voices = [];
  var queue = []; // utterances sent to Android, oldest first
  var byId = {};

  function send(msg) {
    try {
      bridge.postMessage(JSON.stringify(msg));
    } catch (e) {
      /* The bridge is gone (page closing). */
    }
  }

  function fire(target, type, extra) {
    var ev;
    if (type === "error") {
      ev = new Event("error");
      ev.error = (extra && extra.error) || "synthesis-failed";
    } else {
      ev = new Event(type);
    }
    ev.utterance = target;
    ev.charIndex = 0;
    ev.elapsedTime = 0;
    try {
      target.dispatchEvent(ev);
    } catch (e) {
      /* A listener failed; keep going. */
    }
    var handler = target["on" + type];
    if (typeof handler === "function") {
      try {
        handler.call(target, ev);
      } catch (e) {
        console.warn("speech " + type + " handler failed", e);
      }
    }
  }

  function SpeechVoice(v) {
    this.name = v.name;
    this.voiceURI = v.name;
    this.lang = v.lang;
    this.localService = true;
    this.default = !!v.default;
  }

  class Utterance extends EventTarget {
    constructor(text) {
      super();
      this.text = text == null ? "" : String(text);
      this.lang = "";
      this.voice = null;
      this.rate = 1;
      this.pitch = 1;
      this.volume = 1;
      this.onstart = null;
      this.onend = null;
      this.onerror = null;
      this.onpause = null;
      this.onresume = null;
      this.onboundary = null;
      this.onmark = null;
    }
  }

  function finish(u, type, error) {
    var i = queue.indexOf(u);
    if (i >= 0) queue.splice(i, 1);
    delete byId[u._tapRoarId];
    u._tapRoarState = "done";
    fire(u, type, error ? { error: error } : null);
  }

  class Synth extends EventTarget {
    constructor() {
      super();
      this.onvoiceschanged = null;
    }
    get speaking() {
      return queue.some(function (u) {
        return u._tapRoarState === "speaking";
      });
    }
    get pending() {
      return queue.some(function (u) {
        return u._tapRoarState === "queued";
      });
    }
    get paused() {
      return false;
    }
    getVoices() {
      return voices.slice();
    }
    speak(u) {
      if (!(u instanceof Utterance)) throw new TypeError("speak() needs a SpeechSynthesisUtterance");
      var id = pageToken + "-" + nextId++;
      u._tapRoarId = id;
      u._tapRoarState = "queued";
      byId[id] = u;
      queue.push(u);
      send({
        type: "speak",
        id: id,
        text: u.text,
        lang: (u.voice && u.voice.lang) || u.lang || document.documentElement.lang || "en-IN",
        voice: u.voice ? u.voice.name : "",
        rate: Number(u.rate) || 1,
        pitch: Number(u.pitch) || 1,
        volume: u.volume == null ? 1 : Number(u.volume)
      });
    }
    cancel() {
      var was = queue.slice();
      send({ type: "cancel" });
      was.forEach(function (u) {
        finish(u, "error", u._tapRoarState === "speaking" ? "interrupted" : "canceled");
      });
    }
    pause() {}
    resume() {}
  }

  var synth = new Synth();

  bridge.onmessage = function (event) {
    var msg;
    try {
      msg = JSON.parse(event.data);
    } catch (e) {
      return;
    }
    if (msg.type === "voices") {
      voices = (msg.voices || []).map(function (v) {
        return new SpeechVoice(v);
      });
      var ev = new Event("voiceschanged");
      synth.dispatchEvent(ev);
      if (typeof synth.onvoiceschanged === "function") synth.onvoiceschanged(ev);
      return;
    }
    var u = byId[msg.id];
    if (!u) return; // already cancelled, or from an earlier page
    if (msg.type === "start") {
      u._tapRoarState = "speaking";
      fire(u, "start");
    } else if (msg.type === "end") {
      finish(u, "end");
    } else if (msg.type === "error") {
      finish(u, "error", msg.error || "synthesis-failed");
    }
  };

  try {
    Object.defineProperty(window, "speechSynthesis", { value: synth, configurable: true, writable: true });
    Object.defineProperty(window, "SpeechSynthesisUtterance", { value: Utterance, configurable: true, writable: true });
  } catch (e) {
    window.speechSynthesis = synth;
    window.SpeechSynthesisUtterance = Utterance;
  }

  // Stop talking when the page goes away, and ask Android which voices are on the phone.
  window.addEventListener("pagehide", function () {
    if (queue.length) synth.cancel();
  });
  send({ type: "voices" });
})();
