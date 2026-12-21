/* =========================================================
   Tap & Roar — the A to Z board
   26 friends Indian toddlers know (Cow गाय, Elephant हाथी, Parrot तोता…),
   drawn in the Meadow Day style, with Hindi names. The letters, pictures
   and sounds live in js/abc/ (ES modules, loaded below); this file owns
   the page: start, keys, mute and the grown-up buttons.
   Sounds are made in code, plus three public-domain (CC0) clips from
   BigSoundBank for the cow, hen and parrot. Nothing loads from other sites.
   ========================================================= */

(function () {
  "use strict";

  const KEY_COLORS = ["var(--key-1)", "var(--key-2)", "var(--key-3)", "var(--key-4)", "var(--key-5)", "var(--key-6)"];
  const LETTER_KEYS = "ABCDEFGHIJKLMNOPQRSTUVWXYZ".split("");

  // The board's letters, pictures and sounds (js/abc/board.mjs).
  let board = null;
  const boardReady = import("./js/abc/board.mjs?v=8")
    .then((m) => {
      board = m;
      labelKeys();
      if (started && !lastLetter) showIdleState();
      return m;
    })
    .catch((err) => console.warn("A to Z board did not load:", err));

  // ---- DOM refs ----
  const splash = document.getElementById("splash");
  const startBtn = document.getElementById("startBtn");
  const stage = document.getElementById("stage");
  const keyboard = document.getElementById("keyboard");
  const animalCard = document.getElementById("animalCard");
  const animalArt = document.getElementById("animalArt");
  const animalName = document.getElementById("animalName");
  const idlePrompt = document.getElementById("idlePrompt");
  const speechBubble = document.getElementById("speechBubble");
  const fallingLetter = document.getElementById("fallingLetter");
  const muteBtn = document.getElementById("muteBtn");

  const MASTER_LEVEL = 0.35;
  let muted = false;
  let audioCtx = null;
  let masterGain = null;
  let lastPressedKey = null;
  let lastLetter = "";
  let idleTimer = null;
  // Letter -> { letter, name } for the (switched off) story player.
  const animalByLetter = {};

  // ---- Build the on-screen keyboard (also serves touch/tablet users) ----
  LETTER_KEYS.forEach((letter, i) => {
    const btn = document.createElement("button");
    btn.className = "key";
    btn.textContent = letter;
    btn.style.background = KEY_COLORS[i % KEY_COLORS.length];
    btn.setAttribute("aria-label", letter);
    btn.dataset.letter = letter;
    btn.addEventListener("pointerdown", (e) => {
      e.preventDefault();
      if (!started) startExperience();
      unlockAudioContext();
      playLetter(letter, btn);
    });
    keyboard.appendChild(btn);
  });

  // "C for Cow", once the board has loaded.
  function labelKeys() {
    keyboard.querySelectorAll(".key").forEach((btn) => {
      const item = board.letterFor(btn.dataset.letter);
      if (!item) return;
      btn.setAttribute("aria-label", item.letter + " for " + item.en);
      animalByLetter[item.letter] = { letter: item.letter, name: item.en };
    });
  }

  // ---- Unlock audio + reveal the stage on the first tap (required by
  //      browser autoplay policies). Some browsers (notably Safari/iOS)
  //      create the AudioContext in a "suspended" state even inside a
  //      real user gesture, so we explicitly resume() it — that's the
  //      #1 cause of "the page loads fine but I hear nothing."
  //
  //      Visibility uses an .is-active class (not the [hidden] attribute)
  //      so layout CSS always matches JS state — attribute selectors can
  //      lag or fail to match even after hidden=false. ----
  let started = false;

  function showStage() {
    stage.classList.add("is-active");
    stage.removeAttribute("hidden");
  }

  // The sound engine and its volume, made inside a tap.
  function makeAudio() {
    audioCtx = new (window.AudioContext || window.webkitAudioContext)();
    masterGain = audioCtx.createGain();
    masterGain.gain.value = muted ? 0 : MASTER_LEVEL;
    masterGain.connect(audioCtx.destination);
  }

  // A phone puts sound to sleep after the lock screen, a call or a long
  // break; on iPhone that sleep is "interrupted", not only "suspended".
  // Every tap wakes it from any sleep, and a sound that won't wake (or
  // whose clock has stopped) is replaced, inside the tap
  // (js/sound-wake.mjs, reached through the board).
  function unlockAudioContext() {
    if (!audioCtx || !masterGain) return;
    if (board && board.audioIsStuck(audioCtx)) {
      // Closing it stops its sounds; the phone's voice is left talking.
      board.retireAudio(audioCtx);
      makeAudio();
    }
    if (board) {
      board.wakeAudio(audioCtx);
      return;
    }
    // The board is still loading: wake it by hand, with the silent blip
    // iOS Safari needs inside the tap gesture.
    if (audioCtx.state !== "running" && audioCtx.state !== "closed") {
      try { audioCtx.resume().catch(function () {}); } catch (_) { /* next tap */ }
    }
    try {
      const tick = audioCtx.createBuffer(1, 1, 22050);
      const ping = audioCtx.createBufferSource();
      ping.buffer = tick;
      ping.connect(masterGain);
      ping.start(0);
    } catch (_) {
      /* ignore */
    }
  }

  // Every tap checks the sound first, even one that plays nothing itself.
  function wakeOnTap() {
    if (started) unlockAudioContext();
    if (board) board.wakeSpeech();
  }
  // On the finger going down, and again on it lifting and on the click:
  // iPhone only counts a lifted finger as a real tap for sound.
  ["pointerdown", "pointerup", "click", "keydown"].forEach(function (type) {
    document.addEventListener(type, wakeOnTap, { capture: true, passive: true });
  });

  // Swapping the home screen for the board is the biggest piece of drawing
  // the page does. From the A to Z tile it waits one frame, so the tile shows
  // its press at once even on a slow phone; a letter key or keyboard key
  // swaps straight away, since its letter plays on the board in the same tap.
  let boardShown = false;
  function showBoard() {
    if (boardShown) return;
    boardShown = true;
    splash.remove();
    showStage();
    document.body.focus({ preventScroll: true });
    if (!lastLetter) showIdleState();
  }

  function startExperience(fromTile) {
    if (started) return;
    started = true;

    // Sound is unlocked inside the tap itself (browsers only allow it there).
    makeAudio();
    unlockAudioContext();

    if (fromTile === true) {
      startBtn.classList.add("is-pressed");
      requestAnimationFrame(() => setTimeout(showBoard, 0));
    } else {
      showBoard();
    }
  }
  const startFromTile = () => startExperience(true);
  startBtn.addEventListener("pointerdown", startFromTile);
  startBtn.addEventListener("click", startFromTile);

  // Mute is a grown-up button, as in Meadow Day: it changes on a double
  // tap (set up below with the other grown-up buttons), so a toddler's
  // poke can't silence the board.
  function toggleMute() {
    muted = !muted;
    muteBtn.textContent = muted ? "🔇" : "🔊";
    muteBtn.setAttribute("aria-pressed", String(muted));
    if (masterGain) masterGain.gain.value = muted ? 0 : MASTER_LEVEL;
    if (muted && board) board.stop(); // the phone voice too
  }

  // ---- Physical keyboard support. Ignore keys while typing in forms/modals. ----
  function shouldIgnoreKeyboardPlay(e) {
    if (feedbackModal.classList.contains("is-open")) return true;
    if (storiesModal.classList.contains("is-open")) return true;
    if (voiceModal.classList.contains("is-open")) return true;
    const el = e.target;
    if (!el || !el.tagName) return false;
    const tag = el.tagName;
    if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT") return true;
    if (el.isContentEditable) return true;
    return false;
  }

  function handleKeydown(e) {
    if (e.repeat) return;
    if (shouldIgnoreKeyboardPlay(e)) return;
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    const letter = (e.key || "").toUpperCase();
    if (letter.length !== 1 || !LETTER_KEYS.includes(letter)) return;
    if (!started) startExperience();
    const btn = keyboard.querySelector('[data-letter="' + letter + '"]');
    playLetter(letter, btn);
  }
  window.addEventListener("keydown", handleKeydown);

  // ---- Core "press a letter" action ----
  // Restarts the CSS animations a tap sets off (the key's press, the falling
  // letter, the friend's hop, the speech bubble) with one layout of the page.
  // Reading offsetWidth after each one laid the whole page out four times per
  // tap, which made letters slow to react on a cheap phone.
  function replayAnimations(pairs) {
    if (!pairs.length) return;
    pairs.forEach(([el, cls]) => el.classList.remove(cls));
    void document.documentElement.offsetWidth;
    pairs.forEach(([el, cls]) => el.classList.add(cls));
  }

  function playLetter(letter, btnEl) {
    hideIdlePrompt();
    lastLetter = letter;
    const replay = [];
    dropLetter(letter, replay);

    if (lastPressedKey) lastPressedKey.classList.remove("last-pressed");
    if (btnEl) {
      btnEl.classList.add("last-pressed");
      lastPressedKey = btnEl;
      replay.push([btnEl, "pressed"]);
      setTimeout(() => btnEl.classList.remove("pressed"), 160);
    }

    if (board) {
      showAnimal(letter, false, replay);
    } else {
      // First tap on a slow phone: show and play as soon as the board arrives.
      boardReady.then(() => {
        if (board && lastLetter === letter) showAnimal(letter);
      });
    }
    replayAnimations(replay);
    scheduleIdlePrompt();
  }

  function showIdleState() {
    animalArt.innerHTML = board ? board.idleArt() : "";
    animalName.textContent = "";
    animalName.classList.remove("visible");
    animalCard.classList.remove("hop");
    animalCard.classList.add("idle");
    idlePrompt.classList.remove("hidden");
    scheduleIdlePrompt();
  }

  function hideIdlePrompt() {
    idlePrompt.classList.add("hidden");
    animalCard.classList.remove("idle");
    if (idleTimer) {
      clearTimeout(idleTimer);
      idleTimer = null;
    }
  }

  function scheduleIdlePrompt() {
    if (idleTimer) clearTimeout(idleTimer);
    idleTimer = setTimeout(() => {
      if (!animalCard.classList.contains("hop")) {
        idlePrompt.classList.remove("hidden");
        animalCard.classList.add("idle");
      }
    }, 4000);
  }

  // ---- Visuals: the friend hops onto the grass stage + speech bubble,
  //      then its sound and the phone voice ("C for Cow!" / "गाय!") ----
  // `replay` collects the animations to restart, for playLetter to run them
  // all with one layout; without it they restart here.
  function showAnimal(letter, quiet, replay) {
    if (!board) return;
    const item = board.letterFor(letter);
    if (!item) return;
    const own = !replay;
    const pairs = replay || [];
    animalArt.innerHTML = board.artFor(letter);
    animalName.innerHTML = board.nameHTML(item);
    animalName.classList.add("visible");
    animalCard.classList.remove("idle");
    pairs.push([animalCard, "hop"]);
    // A to Z comes alive: a new move every tap (hop, spin, wiggle, squish),
    // started in the same one layout as the rest of the tap.
    if (board.MOVE_CLASSES) {
      animalArt.classList.remove(...board.MOVE_CLASSES);
      pairs.push([animalArt, board.nextMove()]);
    }

    speechBubble.textContent = board.bubbleText(item);
    pairs.push([speechBubble, "pop"]);
    if (own) replayAnimations(pairs);

    if (quiet) return; // a story is talking
    unlockAudioContext();
    board.play(letter, { ctx: audioCtx, master: masterGain, muted, holder: animalArt });
  }

  function dropLetter(letter, replay) {
    fallingLetter.textContent = letter;
    if (replay) replay.push([fallingLetter, "streak"]);
    else replayAnimations([[fallingLetter, "streak"]]);
  }

  // ---- Grown-up buttons: a double tap. Two taps on the same button within
  //      DOUBLE_TAP_MS open it (the same rule as Meadow Day, meadow/js/gate.mjs).
  //      The first tap only lights the button; a tap anywhere else turns it
  //      off again. If no second tap comes, a small hint says to double tap,
  //      so a toddler's single tap stays on the board. ----
  const DOUBLE_TAP_MS = 600;
  // The opening tap's own click (sent when the finger lifts) would land on
  // the panel that just opened, on whatever sits under the finger, such as
  // the panel's dark edge that closes it. That one click is dropped: the
  // wait runs from when the finger lifts, and ends if the touch is
  // cancelled. Kept in step with meadow/js/gate.mjs dropFollowingClick.
  function dropFollowingClick() {
    let timer = 0;
    const off = () => {
      clearTimeout(timer);
      document.removeEventListener("click", drop, true);
      document.removeEventListener("pointerup", lifted, true);
      document.removeEventListener("pointercancel", off, true);
    };
    const drop = (e) => {
      e.preventDefault();
      e.stopPropagation();
      off();
    };
    const lifted = () => {
      clearTimeout(timer);
      timer = setTimeout(off, 400);
    };
    document.addEventListener("click", drop, true);
    document.addEventListener("pointerup", lifted, true);
    document.addEventListener("pointercancel", off, true);
    timer = setTimeout(off, 3000);
  }
  const DOUBLE_TAP_MIN_MS = 50; // closer than this is one bouncy touch
  const tapGates = [];
  function doubleTapButton(btn, onOpen, hint) {
    let armedAt = 0;
    let timer = 0;
    let hintTimer = 0;
    function disarm() {
      clearTimeout(timer);
      timer = 0;
      armedAt = 0;
      btn.classList.remove("armed");
    }
    function tap(e) {
      e.preventDefault();
      const now = Date.now();
      const gap = now - armedAt;
      if (armedAt && gap >= 0 && gap < DOUBLE_TAP_MIN_MS) return;
      if (armedAt && gap >= 0 && gap <= DOUBLE_TAP_MS) {
        disarm();
        if (hint) hint.hidden = true;
        if (e.type === "pointerdown") dropFollowingClick();
        onOpen();
        return;
      }
      tapGates.forEach((g) => g.btn !== btn && g.disarm());
      clearTimeout(timer);
      armedAt = now;
      btn.classList.add("armed");
      timer = setTimeout(() => {
        disarm();
        if (!hint) return;
        hint.hidden = false;
        clearTimeout(hintTimer);
        hintTimer = setTimeout(() => (hint.hidden = true), 1800);
      }, DOUBLE_TAP_MS);
    }
    btn.addEventListener("pointerdown", tap);
    btn.addEventListener("contextmenu", (e) => e.preventDefault());
    btn.addEventListener("keydown", (e) => {
      if ((e.key === "Enter" || e.key === " ") && !e.repeat) tap(e);
    });
    tapGates.push({ btn, disarm });
  }
  document.addEventListener(
    "pointerdown",
    (e) => tapGates.forEach((g) => !g.btn.contains(e.target) && g.disarm()),
    true
  );

  // ---- Home: grown-ups only, on a double tap. ----
  const homeBtn = document.getElementById("homeBtn");
  homeBtn.addEventListener("click", (e) => e.preventDefault()); // no one-tap way out
  doubleTapButton(homeBtn, () => {
    if (board) board.stop();
    window.location.href = homeBtn.getAttribute("href") || "./";
  }, document.getElementById("homeHint"));

  // ---- Mute: grown-ups only, on a double tap, like Meadow Day. ----
  doubleTapButton(muteBtn, toggleMute, document.getElementById("muteHint"));

  // ---- Feedback modal ----
  const feedbackBtn = document.getElementById("feedbackBtn");
  const feedbackModal = document.getElementById("feedbackModal");
  const feedbackClose = document.getElementById("feedbackClose");
  const feedbackForm = document.getElementById("feedbackForm");
  const feedbackThanks = document.getElementById("feedbackThanks");
  const ratingInput = document.getElementById("ratingInput");
  const stars = document.querySelectorAll(".star");

  function openFeedbackModal() {
    feedbackModal.classList.add("is-open");
    feedbackModal.removeAttribute("hidden");
  }

  function closeFeedbackModal() {
    feedbackModal.classList.remove("is-open");
    feedbackModal.setAttribute("hidden", "");
  }

  // Grown-ups only: the feedback form (with its email box) opens on a
  // double tap. A single tap only lights the button, then shows a hint.
  doubleTapButton(feedbackBtn, openFeedbackModal, document.getElementById("feedbackHint"));

  feedbackClose.addEventListener("click", closeFeedbackModal);

  // ---- Your voice for A to Z: grown-ups only, on a double tap. ----
  const voiceBtn = document.getElementById("voiceBtn");
  const voiceModal = document.getElementById("voiceModal");
  const voiceRecordList = document.getElementById("voiceRecordList");

  function openVoiceModal() {
    voiceModal.classList.add("is-open");
    voiceModal.removeAttribute("hidden");
    voiceRecordList.textContent = "Loading…";
    // The list draws 52 rows with a picture each: let the panel show first,
    // then fill it in, so the double tap reacts at once.
    const fill = () => voiceModal.classList.contains("is-open") && boardReady.then((b) => b && b.renderVoicePanel(voiceRecordList));
    requestAnimationFrame(() => setTimeout(fill, 0));
  }

  function closeVoiceModal() {
    if (board) board.closeVoicePanel();
    voiceModal.classList.remove("is-open");
    voiceModal.setAttribute("hidden", "");
  }

  doubleTapButton(voiceBtn, openVoiceModal, document.getElementById("voiceHint"));
  document.getElementById("voiceClose").addEventListener("click", closeVoiceModal);
  document.getElementById("voiceDone").addEventListener("click", closeVoiceModal);
  voiceModal.addEventListener("click", (e) => {
    if (e.target === voiceModal) closeVoiceModal();
  });

  feedbackModal.addEventListener("click", (e) => {
    if (e.target === feedbackModal) closeFeedbackModal();
  });

  stars.forEach((star) => {
    star.addEventListener("click", () => {
      const value = Number(star.dataset.value);
      ratingInput.value = String(value);
      stars.forEach((s) => {
        const filled = Number(s.dataset.value) <= value;
        s.classList.toggle("filled", filled);
        s.setAttribute("aria-checked", String(filled && Number(s.dataset.value) === value));
      });
    });
  });

  feedbackForm.addEventListener("submit", async (e) => {
    e.preventDefault();
    const submitBtn = feedbackForm.querySelector(".feedback-submit");
    submitBtn.disabled = true;
    submitBtn.textContent = "Sending...";

    try {
      const res = await fetch(feedbackForm.action, {
        method: "POST",
        body: new FormData(feedbackForm),
        headers: { Accept: "application/json" }
      });
      if (res.ok) {
        feedbackForm.hidden = true;
        feedbackThanks.hidden = false;
        setTimeout(() => {
          closeFeedbackModal();
          feedbackForm.hidden = false;
          feedbackThanks.hidden = true;
          feedbackForm.reset();
          stars.forEach((s) => s.classList.remove("filled"));
        }, 1800);
      } else {
        submitBtn.disabled = false;
        submitBtn.textContent = "Send feedback";
        alert("Something went wrong sending that — mind trying again?");
      }
    } catch (err) {
      submitBtn.disabled = false;
      submitBtn.textContent = "Send feedback";
      alert("Couldn't reach the server — check your connection and try again.");
    }
  });

  // ---- Stories: locale pack, family voices, name parade ----
  /** Family-voice recorder (device-local takes). AI clone still needs voice-api + XTTS. */
  const FAMILY_VOICE_ENABLED = true;
  /** Full bedtime stories (Sarvam TTS / story audio). Off until you run `npm run tts` — see docs/SARVAM_TTS.md. */
  const STORIES_ENABLED = false;

  const storiesBtn = document.getElementById("storiesBtn");
  const storiesBarBtn = document.getElementById("storiesBarBtn");
  const storiesModal = document.getElementById("storiesModal");
  const storiesClose = document.getElementById("storiesClose");
  const storiesLocale = document.getElementById("storiesLocale");
  const childNameInput = document.getElementById("childName");
  const voiceList = document.getElementById("voiceList");
  const addVoiceBtn = document.getElementById("addVoiceBtn");
  const storyListEl = document.getElementById("storyList");
  const storyCaption = document.getElementById("storyCaption");
  const storyPlayBtn = document.getElementById("storyPlayBtn");
  const storyRecordBtn = document.getElementById("storyRecordBtn");
  const storyStopBtn = document.getElementById("storyStopBtn");
  const storiesSplashBtn = document.getElementById("storiesSplashBtn");
  const voiceCloneStatus = document.getElementById("voiceCloneStatus");
  const voiceCloneTitle = document.getElementById("voiceCloneTitle");
  const voiceCloneDetail = document.getElementById("voiceCloneDetail");
  const voiceCloneBar = document.getElementById("voiceCloneBar");
  const voiceCloneBarFill = document.getElementById("voiceCloneBarFill");
  let storyBusy = false;
  const playLabelDefault = () => TapRoarLocale.t("play");

  function setStoryBusy(busy) {
    storyBusy = busy;
    storyPlayBtn.disabled = busy || !!rhymeRecordSession;
    if (storyRecordBtn) storyRecordBtn.disabled = busy && !rhymeRecordSession;
    storyPlayBtn.classList.toggle("is-busy", busy);
    storyPlayBtn.textContent = busy ? TapRoarLocale.t("voicePreparing") || "Preparing…" : playLabelDefault();
    syncStoryMiniPlayer();
  }

  function hideVoiceCloneStatus() {
    voiceCloneStatus.hidden = true;
    voiceCloneBar.classList.remove("is-indeterminate");
    voiceCloneBarFill.style.width = "0%";
  }

  function showVoiceCloneStatus(status) {
    if (!status) {
      hideVoiceCloneStatus();
      return;
    }
    voiceCloneStatus.hidden = false;
    voiceCloneTitle.textContent = status.title || "";
    voiceCloneDetail.textContent = status.detail || "";
    if (status.indeterminate) {
      voiceCloneBar.classList.add("is-indeterminate");
      voiceCloneBarFill.style.width = "";
      voiceCloneBar.setAttribute("aria-valuenow", "0");
    } else {
      voiceCloneBar.classList.remove("is-indeterminate");
      const pct = Math.max(0, Math.min(100, status.percent || 0));
      voiceCloneBarFill.style.width = pct + "%";
      voiceCloneBar.setAttribute("aria-valuenow", String(Math.round(pct)));
    }
    if (status.busy) setStoryBusy(true);
    else setStoryBusy(false);
  }

  function applyVoiceCloneProgress(status) {
    if (!status) return;
    if (typeof status === "string") {
      showVoiceCloneStatus({
        title: status,
        detail: "",
        busy: true,
        indeterminate: true
      });
      return;
    }
    showVoiceCloneStatus(status);
  }
  const voiceSetup = document.getElementById("voiceSetup");
  const voiceSection = document.getElementById("voiceSection");
  const storiesMain = document.getElementById("storiesMain");
  const newVoiceName = document.getElementById("newVoiceName");
  const voiceSampleRecordBtn = document.getElementById("voiceSampleRecordBtn");
  const voiceSampleStopBtn = document.getElementById("voiceSampleStopBtn");
  const voiceSamplePlayBtn = document.getElementById("voiceSamplePlayBtn");
  const voiceSampleCloneBtn = document.getElementById("voiceSampleCloneBtn");
  const voiceSampleSaveBtn = document.getElementById("voiceSampleSaveBtn");
  const voiceSampleCancelBtn = document.getElementById("voiceSampleCancelBtn");
  const voiceSampleFile = document.getElementById("voiceSampleFile");
  const voiceSampleUploadText = document.getElementById("voiceSampleUploadText");
  const voiceUploadHint = document.getElementById("voiceUploadHint");
  const voiceSetupHint = document.getElementById("voiceSetupHint");
  const voicePreviewExplain = document.getElementById("voicePreviewExplain");
  const recordHint = document.getElementById("recordHint");
  const storyEditor = document.getElementById("storyEditor");
  const customStoryTitle = document.getElementById("customStoryTitle");
  const customStoryBody = document.getElementById("customStoryBody");
  const customStorySaveBtn = document.getElementById("customStorySaveBtn");
  const customStoryDeleteBtn = document.getElementById("customStoryDeleteBtn");
  const customStoryCancelBtn = document.getElementById("customStoryCancelBtn");
  const writeStoryBtn = document.getElementById("writeStoryBtn");
  const storyEditBtn = document.getElementById("storyEditBtn");
  const storyMinimizeHint = document.getElementById("storyMinimizeHint");
  const storyMiniPlayer = document.getElementById("storyMiniPlayer");
  const storyMiniExpand = document.getElementById("storyMiniExpand");
  const storyMiniCaption = document.getElementById("storyMiniCaption");
  const storyMiniLabel = document.getElementById("storyMiniLabel");
  const storyMiniStop = document.getElementById("storyMiniStop");
  const storyMiniProgressFill = document.getElementById("storyMiniProgressFill");
  const rhymeStage = document.getElementById("rhymeStage");
  const stageCharacter = document.getElementById("stageCharacter");
  const stageLyric = document.getElementById("stageLyric");
  const stageProgress = document.getElementById("stageProgress");
  const stageProgressFill = document.getElementById("stageProgressFill");
  const stageTime = document.getElementById("stageTime");
  const stageTitle = document.getElementById("stageTitle");
  const stageStopBtn = document.getElementById("stageStopBtn");
  let editingStoryId = null;
  let mergedStories = [];
  let storiesModalMinimized = false;
  let playingStoryId = null;

  const RHYME_EMOJI = {
    "humpty-dumpty": "🥚",
    "twinkle-star": "⭐",
    "baa-baa-black-sheep": "🐑",
    "row-your-boat": "🚣",
    "itsy-bitsy-spider": "🕷️",
    "nani-teri-morni": "🦚",
    "chanda-mama": "🌙"
  };

  function rhymeEmojiFor(story) {
    if (!story) return "🎵";
    return RHYME_EMOJI[story.id] || "🎵";
  }

  function formatStageTime(seconds) {
    if (!isFinite(seconds) || seconds <= 0) return "";
    const s = Math.floor(seconds % 60);
    const m = Math.floor(seconds / 60);
    return m + ":" + String(s).padStart(2, "0");
  }

  function playbackPercent(progress) {
    if (!progress) return 0;
    if (progress.duration > 0 && isFinite(progress.duration)) {
      return Math.min(100, Math.max(0, (progress.currentTime / progress.duration) * 100));
    }
    if (progress.segmentCount > 0) {
      return Math.min(
        100,
        Math.max(0, (progress.segmentIndex / progress.segmentCount) * 100)
      );
    }
    return 0;
  }

  function applyPlaybackProgress(progress) {
    const pct = playbackPercent(progress);
    if (stageProgressFill) stageProgressFill.style.width = pct + "%";
    if (stageProgress) stageProgress.setAttribute("aria-valuenow", String(Math.round(pct)));
    if (storyMiniProgressFill) storyMiniProgressFill.style.width = pct + "%";
    if (stageTime && progress) {
      const hasClock =
        progress.duration > 0 &&
        isFinite(progress.duration) &&
        progress.duration > progress.segmentCount;
      stageTime.textContent = hasClock
        ? formatStageTime(progress.currentTime) + " / " + formatStageTime(progress.duration)
        : progress.segmentCount > 0
          ? progress.segmentIndex + 1 + " / " + progress.segmentCount
          : "";
    }
  }

  function enterStageMode(story) {
    if (!rhymeStage || !stage) return;
    playingStoryId = story ? story.id : null;
    renderStoryList();
    stage.classList.add("stage-is-live");
    document.body.classList.add("stage-is-live");
    rhymeStage.hidden = false;
    if (stageCharacter) {
      stageCharacter.textContent = rhymeEmojiFor(story);
      stageCharacter.classList.add("is-playing");
    }
    if (stageTitle && story) stageTitle.textContent = story.title || "";
    if (stageStopBtn) {
      stageStopBtn.hidden = false;
      stageStopBtn.textContent = TapRoarLocale.t("stageStop") || TapRoarLocale.t("stop");
    }
    const miniIcon = document.querySelector(".story-mini-icon");
    if (miniIcon && !STORIES_ENABLED) {
      miniIcon.textContent = rhymeEmojiFor(story);
    }
    if (stageLyric) stageLyric.textContent = "";
    if (stageProgress) {
      stageProgress.setAttribute(
        "aria-label",
        TapRoarLocale.t("stageProgress") || "Playback progress"
      );
    }
    applyPlaybackProgress({ currentTime: 0, duration: 0, segmentIndex: 0, segmentCount: 0 });
  }

  function exitStageMode() {
    playingStoryId = null;
    renderStoryList();
    if (stage) {
      stage.classList.remove("stage-is-live");
    }
    document.body.classList.remove("stage-is-live");
    if (rhymeStage) rhymeStage.hidden = true;
    if (stageCharacter) stageCharacter.classList.remove("is-playing");
    if (stageTitle) stageTitle.textContent = "";
    if (stageStopBtn) stageStopBtn.hidden = true;
    if (stageLyric) {
      stageLyric.textContent = "";
      stageLyric.classList.remove("is-changing");
    }
    if (stageProgressFill) stageProgressFill.style.width = "0%";
    if (stageTime) stageTime.textContent = "";
    if (storyMiniProgressFill) storyMiniProgressFill.style.width = "0%";
    const miniIcon = document.querySelector(".story-mini-icon");
    if (miniIcon) miniIcon.textContent = STORIES_ENABLED ? "📖" : "🎵";
  }

  function updateStageLyric(text) {
    if (!stageLyric || !text) return;
    stageLyric.textContent = text;
    stageLyric.classList.remove("is-changing");
    void stageLyric.offsetWidth;
    stageLyric.classList.add("is-changing");
  }

  function clearPlayingState() {
    storiesModalMinimized = false;
    exitStageMode();
    hideStoryMiniPlayer();
    showIdleState();
    updateStoryChrome();
  }

  function miniPlayerLabel() {
    return STORIES_ENABLED
      ? TapRoarLocale.t("storyMiniPlaying")
      : TapRoarLocale.t("rhymeMiniPlaying");
  }

  let selectedVoiceId = "default";
  let selectedStoryId = null;
  let pendingSampleBlob = null;
  let pendingApiVoiceId = null;
  let profileSession = null;
  let rhymeRecordSession = null;
  let profilePreviewAudio = null;
  const CHILD_NAME_KEY = "tapRoarChildName";

  function isStorySessionActive() {
    return TapRoarStories.isPlaying() || storyBusy;
  }

  function isStoriesRecording() {
    return !!profileSession || !!rhymeRecordSession;
  }

  function applyFamilyVoiceUi() {
    addVoiceBtn.hidden = !FAMILY_VOICE_ENABLED;
    recordHint.hidden = !FAMILY_VOICE_ENABLED;
    voiceList.hidden = !FAMILY_VOICE_ENABLED;
    if (!FAMILY_VOICE_ENABLED) {
      selectedVoiceId = "default";
      voiceSetup.hidden = true;
    }
  }

  function applyRhymesOnlyUi() {
    const nameField = childNameInput.closest(".stories-field");
    if (nameField) nameField.hidden = !STORIES_ENABLED;
    writeStoryBtn.hidden = !STORIES_ENABLED;
    if (storyListEl) {
      storyListEl.classList.toggle("story-list--tiles", !STORIES_ENABLED);
    }
    if (!STORIES_ENABLED) {
      storyEditBtn.hidden = true;
      const miniLabel = document.getElementById("storyMiniLabel");
      if (miniLabel) miniLabel.textContent = miniPlayerLabel();
    }
  }

  function effectiveVoiceId() {
    return FAMILY_VOICE_ENABLED ? selectedVoiceId : "default";
  }

  function updateStoryChrome() {
    const active = isStorySessionActive();
    storyMinimizeHint.hidden = !active || storiesModalMinimized;
    if (storyMinimizeHint.hidden === false) {
      storyMinimizeHint.textContent = TapRoarLocale.t("storyMinimizeHint");
    }
    storiesClose.setAttribute(
      "aria-label",
      active ? TapRoarLocale.t("storiesCloseHide") : TapRoarLocale.t("storiesClose")
    );
    storyMiniLabel.textContent = miniPlayerLabel();
    storyMiniExpand.setAttribute("aria-label", TapRoarLocale.t("storyMiniExpand"));
    storyMiniStop.textContent = TapRoarLocale.t("storyMiniStop");
    syncStoryMiniPlayer();
  }

  /** Mini bar only when modal is minimized AND audio is actually playing/preparing. */
  function syncStoryMiniPlayer() {
    const shouldShow = storiesModalMinimized && isStorySessionActive();
    storyMiniPlayer.hidden = !shouldShow;
    if (!shouldShow) {
      storyMiniCaption.textContent = "";
      if (storyMiniProgressFill) storyMiniProgressFill.style.width = "0%";
      if (!isStorySessionActive()) {
        storiesModalMinimized = false;
      }
    } else {
      storyMiniCaption.textContent = storyCaption.textContent || "";
      if (TapRoarStories.getPlaybackProgress) {
        applyPlaybackProgress(TapRoarStories.getPlaybackProgress());
      }
    }
  }

  function syncStoryCaption(text) {
    storyCaption.textContent = text;
    if (storiesModalMinimized && text) {
      storyMiniCaption.textContent = text.length > 72 ? text.slice(0, 69) + "…" : text;
    }
  }

  function showStoryMiniPlayer() {
    if (!isStorySessionActive()) return;
    storiesModalMinimized = true;
    syncStoryMiniPlayer();
  }

  function hideStoryMiniPlayer() {
    storiesModalMinimized = false;
    syncStoryMiniPlayer();
  }

  function hideStoriesModalShell() {
    storiesModal.classList.remove("is-open");
    storiesModal.setAttribute("hidden", "");
  }

  function showStoriesModalShell() {
    storiesModal.classList.add("is-open");
    storiesModal.removeAttribute("hidden");
    hideStoryMiniPlayer();
    updateStoryChrome();
  }

  function minimizeStoriesModal() {
    if (!isStorySessionActive()) return;
    hideStoriesModalShell();
    showStoryMiniPlayer();
  }

  function requestCloseStoriesModal() {
    if (isStoriesRecording()) {
      storiesModal.querySelector(".stories-card").classList.add("stories-card--nudge");
      setTimeout(() => {
        storiesModal.querySelector(".stories-card").classList.remove("stories-card--nudge");
      }, 400);
      return;
    }
    if (isStorySessionActive()) {
      minimizeStoriesModal();
      return;
    }
    closeStoriesModal();
  }

  function openStoriesModal() {
    showStoriesModalShell();
    refreshStoriesUI();
  }

  function closeStoriesModal() {
    TapRoarStories.stop();
    if (profileSession) {
      profileSession.cancel();
      profileSession = null;
    }
    if (rhymeRecordSession) {
      rhymeRecordSession.cancel();
      rhymeRecordSession = null;
    }
    if (window.TapRoarRecorder && window.TapRoarRecorder.isActive()) {
      window.TapRoarRecorder.stopTracks();
    }
    showVoiceSetup(false);
    showStoryEditor(false);
    hideStoryMiniPlayer();
    hideStoriesModalShell();
    storyStopBtn.hidden = true;
    hideVoiceCloneStatus();
    setStoryBusy(false);
    storyCaption.textContent = "";
    exitStageMode();
  }

  function applyUiStrings() {
    const t = TapRoarLocale.t;
    document.getElementById("storiesTitle").textContent = STORIES_ENABLED
      ? t("storiesTitle")
      : t("rhymesTitle");
    document.getElementById("storiesLangLabel").textContent = t("languageLabel");
    document.getElementById("storiesNameLabel").textContent = t("childName");
    childNameInput.placeholder = t("childNamePlaceholder");
    document.getElementById("storiesVoiceLabel").textContent = FAMILY_VOICE_ENABLED
      ? t("voiceLabel")
      : t("voiceDefault");
    if (FAMILY_VOICE_ENABLED) {
      addVoiceBtn.textContent = t("voiceAdd");
      recordHint.textContent = t("voiceRecordHint");
    }
    storyPlayBtn.textContent = STORIES_ENABLED ? t("play") : t("playRhyme");
    if (storyRecordBtn) {
      storyRecordBtn.textContent = STORIES_ENABLED ? t("recordStory") : t("recordRhyme");
    }
    storyStopBtn.textContent = t("stop");
    document.getElementById("voiceSetupTitle").textContent = t("voiceSetupTitle");
    document.getElementById("voiceSetupHint").textContent = t("voiceSetupHint");
    document.getElementById("voiceSetupNameLabel").textContent = t("voiceSetupName");
    voiceSampleRecordBtn.textContent = "🎙 " + t("voiceSampleRecord");
    voiceSampleStopBtn.textContent = t("voiceSampleStop");
    voiceSamplePlayBtn.textContent = "▶ " + t("voiceSamplePreview");
    voiceSampleCloneBtn.textContent = "✨ " + t("voiceSampleClone");
    voiceSampleSaveBtn.textContent = t("voiceSampleSave");
    voiceSampleCancelBtn.textContent = t("voiceSampleCancel");
    voiceSampleUploadText.textContent = "📁 " + t("voiceSampleUpload");
    voiceUploadHint.textContent = t("voiceUploadHint");
    if (voicePreviewExplain) voicePreviewExplain.textContent = t("voicePreviewExplain");
    document.getElementById("storyEditorTitle").textContent = t("storyEditorTitle");
    document.getElementById("storyEditorHint").textContent = t("storyEditorHint");
    document.getElementById("storyEditorNameLabel").textContent = t("storyTitleLabel");
    document.getElementById("storyEditorBodyLabel").textContent = t("storyBodyLabel");
    customStoryTitle.placeholder = t("storyTitlePlaceholder");
    customStoryBody.placeholder = t("storyBodyPlaceholder");
    customStorySaveBtn.textContent = t("storySave");
    customStoryDeleteBtn.textContent = t("storyDelete");
    customStoryCancelBtn.textContent = t("storyCancel");
    writeStoryBtn.textContent = t("writeStory");
    storyEditBtn.textContent = t("storyEdit");
    document.querySelectorAll(".stories-launch-text").forEach((el) => {
      // The green Meadow Day button shares this class for its look; keep its own label.
      if (el.closest(".meadow-day-launch")) return;
      const label = STORIES_ENABLED ? t("storiesLaunch") : t("rhymesLaunch");
      el.textContent =
        label === "storiesLaunch" || label === "rhymesLaunch"
          ? STORIES_ENABLED
            ? "Stories & voices"
            : "Rhymes & songs"
          : label;
    });
    const splashTagline = document.getElementById("splashTagline");
    if (splashTagline) splashTagline.textContent = t("splashTagline");
    const splashRhymesHint = document.getElementById("splashRhymesHint");
    if (splashRhymesHint) splashRhymesHint.textContent = t("splashRhymesHint");
    if (storiesBarBtn) {
      const barLabel = STORIES_ENABLED ? t("storiesLaunch") : t("rhymesLaunch");
      storiesBarBtn.setAttribute(
        "aria-label",
        barLabel === "storiesLaunch" || barLabel === "rhymesLaunch"
          ? STORIES_ENABLED
            ? "Stories & voices"
            : "Rhymes & songs"
          : barLabel
      );
    }
    updateStoryChrome();
    applyFamilyVoiceUi();
    applyRhymesOnlyUi();
  }

  function showVoiceSetup(show) {
    if (!FAMILY_VOICE_ENABLED) return;
    voiceSetup.hidden = !show;
    storiesMain.hidden = show;
    if (show) storyEditor.hidden = true;
    if (show) {
      newVoiceName.value = "";
      pendingSampleBlob = null;
      pendingApiVoiceId = null;
      voiceSampleSaveBtn.disabled = true;
      voiceSamplePlayBtn.hidden = true;
      voiceSampleCloneBtn.hidden = true;
      voiceSampleStopBtn.hidden = true;
      voiceSampleRecordBtn.hidden = false;
      voiceSetupHint.textContent = TapRoarLocale.t("voiceSetupHint");
      if (voicePreviewExplain) voicePreviewExplain.textContent = TapRoarLocale.t("voicePreviewExplain");
      newVoiceName.focus();
    }
  }

  async function startProfileRecording() {
    const blocked = TapRoarMic.checkMicSupport();
    if (blocked) {
      voiceSetupHint.textContent = blocked;
      return;
    }
    profileSession = await TapRoarMic.beginSession();
    voiceSampleRecordBtn.hidden = true;
    voiceSampleStopBtn.hidden = false;
    voiceSetupHint.textContent = TapRoarLocale.t("voiceRecording");
  }

  async function stopProfileRecording() {
    if (!profileSession) return null;
    try {
      pendingSampleBlob = await profileSession.stop();
    } catch (err) {
      voiceSetupHint.textContent = TapRoarMic.micErrorMessage(err);
      pendingSampleBlob = null;
    }
    profileSession = null;
    voiceSampleStopBtn.hidden = true;
    voiceSamplePlayBtn.hidden = !pendingSampleBlob;
    voiceSampleCloneBtn.hidden = !pendingSampleBlob || !TapRoarVoiceApi.enabled();
    voiceSampleRecordBtn.hidden = false;
    voiceSampleSaveBtn.disabled = !pendingSampleBlob;
    return pendingSampleBlob;
  }

  function playProfilePreview(blob) {
    if (profilePreviewAudio) {
      profilePreviewAudio.pause();
      profilePreviewAudio = null;
    }
    profilePreviewAudio = new Audio(URL.createObjectURL(blob));
    profilePreviewAudio.preservesPitch = true;
    profilePreviewAudio.playbackRate = 0.92;
    profilePreviewAudio.volume = 0.92;
    profilePreviewAudio.play();
  }

  function populateLocaleSelect() {
    const current = TapRoarLocale.activeLocale;
    storiesLocale.innerHTML = "";
    TapRoarLocale.listLocales().forEach(({ code, label }) => {
      const opt = document.createElement("option");
      opt.value = code;
      opt.textContent = label;
      if (code === current) opt.selected = true;
      storiesLocale.appendChild(opt);
    });
  }

  async function renderVoiceList() {
    if (!FAMILY_VOICE_ENABLED) return;
    voiceList.innerHTML = "";
    const defaultChip = document.createElement("button");
    defaultChip.type = "button";
    defaultChip.className = "voice-chip" + (selectedVoiceId === "default" ? " selected" : "");
    defaultChip.textContent = TapRoarLocale.t("voiceDefault");
    defaultChip.addEventListener("click", async () => {
      selectedVoiceId = "default";
      TapRoarStories.stop();
      await renderVoiceList();
      await updateRecordHint();
    });
    voiceList.appendChild(defaultChip);

    const voices = await TapRoarVoices.listVoices();
    for (const v of voices) {
      const hasSample = await TapRoarVoices.hasProfileSample(v.id);
      const chip = document.createElement("button");
      chip.type = "button";
      chip.className =
        "voice-chip" +
        (selectedVoiceId === v.id ? " selected" : "") +
        (hasSample ? " has-sample" : "");
      chip.textContent = v.label;
      chip.title = hasSample ? "Recorded voice" : "No sample yet — tap + Add family voice";
      chip.addEventListener("click", async () => {
        selectedVoiceId = v.id;
        await renderVoiceList();
        await updateRecordHint();
        await maybePrefetchSelectedStory();
      });
      voiceList.appendChild(chip);
    }
  }

  function getSegmentsForStory(story) {
    if (!story) return [];
    if (story.type === "name-parade") {
      const name = childNameInput.value.trim();
      if (!name) return [];
      return TapRoarStories.buildNameParadeSegments(name, TapRoarLocale.pack, animalByLetter);
    }
    return story.segments || [];
  }

  async function maybePrefetchSelectedStory() {
    if (!FAMILY_VOICE_ENABLED) return;
    if (selectedVoiceId === "default" || !TapRoarVoiceApi.enabled()) return;
    const story = mergedStories.find((s) => s.id === selectedStoryId);
    if (!story) return;
    const segments = getSegmentsForStory(story);
    if (!segments.length) return;
    let storyId = story.id;
    if (story.type === "name-parade") {
      storyId = "name-parade:" + childNameInput.value.trim().toUpperCase();
    }
    TapRoarStories.prefetchStory(selectedVoiceId, storyId, segments, {
      locale: TapRoarLocale.activeLocale
    });
  }

  function showStoryEditor(show, storyId) {
    storyEditor.hidden = !show;
    storiesMain.hidden = show;
    voiceSetup.hidden = true;
    if (show) {
      editingStoryId = storyId || null;
      customStoryDeleteBtn.hidden = !editingStoryId;
      if (editingStoryId) {
        TapRoarCustomStories.get(editingStoryId).then((rec) => {
          if (!rec) return;
          customStoryTitle.value = rec.title || "";
          customStoryBody.value = rec.body || "";
        });
      } else {
        customStoryTitle.value = "";
        customStoryBody.value = "";
      }
      customStoryTitle.focus();
    } else {
      editingStoryId = null;
    }
  }

  function rhymeHasPrerecordedAudio(rhyme) {
    if (!window.TapRoarStoryAudio) return false;
    const locale =
      (window.TapRoarLocale && window.TapRoarLocale.activeLocale) || "en";
    const src = window.TapRoarStoryAudio.resolveStoryAudio(rhyme, locale);
    return !!(src && window.TapRoarStoryAudio.isPrerecordedSrc(src));
  }

  async function buildStoryList() {
    const pack = TapRoarLocale.pack;
    if (!pack) return [];
    const rhymeLabel = TapRoarLocale.t("rhymeSource");
    let rhymes = (pack.rhymes || []).map((r) => ({
      ...r,
      type: "rhyme",
      source: r.source || rhymeLabel
    }));
    if (!STORIES_ENABLED) {
      rhymes = rhymes.filter(rhymeHasPrerecordedAudio);
    }
    if (!STORIES_ENABLED) return rhymes;

    if (!pack.stories) return rhymes;
    const stories = pack.stories.filter((s) => s.type !== "name-parade");
    const nameParade = pack.stories.find((s) => s.type === "name-parade");
    const custom = await TapRoarCustomStories.listAsStories();
    const all = [...stories, ...rhymes, ...custom];
    return nameParade ? [...all, nameParade] : all;
  }

  function updateStoryEditBtn() {
    if (!STORIES_ENABLED) {
      storyEditBtn.hidden = true;
      return;
    }
    const story = mergedStories.find((s) => s.id === selectedStoryId);
    storyEditBtn.hidden = !(story && story.custom);
  }

  function renderStoryList() {
    storyListEl.innerHTML = "";
    if (!mergedStories.length) return;
    const useTiles = !STORIES_ENABLED;
    mergedStories.forEach((story) => {
      const isPlaying = playingStoryId === story.id;
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className =
        "story-item" +
        (selectedStoryId === story.id ? " selected" : "") +
        (story.custom ? " story-item--custom" : "") +
        (story.type === "rhyme" ? " story-item--rhyme" : "") +
        (useTiles && story.type === "rhyme" ? " story-item--tile" : "") +
        (isPlaying ? " story-item--playing" : "");
      const hasAudio =
        story.audio &&
        (typeof story.audio === "string" ||
          Object.values(story.audio).some(Boolean));
      const eqMarkup = isPlaying
        ? '<span class="story-eq" aria-hidden="true"><span class="story-eq-bar"></span><span class="story-eq-bar"></span><span class="story-eq-bar"></span></span>'
        : "";
      if (useTiles && story.type === "rhyme") {
        btn.innerHTML =
          '<span class="story-item-emoji" aria-hidden="true">' +
          rhymeEmojiFor(story) +
          "</span>" +
          '<span class="story-item-body">' +
          '<span class="story-item-title">' +
          eqMarkup +
          story.title +
          "</span>" +
          '<span class="story-item-source">' +
          (story.source || "") +
          "</span></span>";
      } else {
        const titlePrefix = story.type === "rhyme" ? "🎵 " : hasAudio ? "🔊 " : "";
        btn.innerHTML =
          '<span class="story-item-title">' +
          eqMarkup +
          titlePrefix +
          story.title +
          '</span><span class="story-item-source">' +
          (story.source || "") +
          "</span>";
      }
      btn.addEventListener("click", async () => {
        selectedStoryId = story.id;
        renderStoryList();
        updateStoryEditBtn();
        await updateRecordHint();
        await maybePrefetchSelectedStory();
      });
      storyListEl.appendChild(btn);
    });
    if (!selectedStoryId && mergedStories.length) {
      selectedStoryId = mergedStories[0].id;
      renderStoryList();
      updateStoryEditBtn();
      return;
    }
    updateStoryEditBtn();
  }

  async function loadMergedStories() {
    mergedStories = await buildStoryList();
    if (selectedStoryId && !mergedStories.some((s) => s.id === selectedStoryId)) {
      selectedStoryId = mergedStories.length ? mergedStories[0].id : null;
    }
  }

  async function updateRecordHint() {
    if (!FAMILY_VOICE_ENABLED || effectiveVoiceId() === "default") {
      if (storyRecordBtn) storyRecordBtn.hidden = true;
      storyCaption.textContent = "";
      return;
    }
    if (storyRecordBtn) {
      storyRecordBtn.hidden = false;
      storyRecordBtn.textContent = rhymeRecordSession
        ? TapRoarLocale.t("stopRecord")
        : STORIES_ENABLED
          ? TapRoarLocale.t("recordStory")
          : TapRoarLocale.t("recordRhyme");
    }
    const hasSample = await TapRoarVoices.hasProfileSample(selectedVoiceId);
    if (!hasSample) {
      storyCaption.textContent = TapRoarLocale.t("voiceNeedsSetup");
      return;
    }
    const story = mergedStories.find((s) => s.id === selectedStoryId);
    if (story && story.type !== "name-parade") {
      const hasTake = await TapRoarVoices.hasFullStory(selectedVoiceId, story.id);
      if (hasTake) {
        storyCaption.textContent = TapRoarLocale.t(
          story.type === "rhyme" ? "rhymeRecorded" : "storyRecorded"
        );
        return;
      }
    }
    if (TapRoarVoiceApi.enabled()) {
      storyCaption.textContent = TapRoarLocale.t("voiceCloneReady");
      return;
    }
    storyCaption.textContent = TapRoarLocale.t(
      STORIES_ENABLED ? "recordStory" : "recordRhymeHint"
    );
  }

  async function refreshStoriesUI() {
    applyUiStrings();
    populateLocaleSelect();
    await renderVoiceList();
    await loadMergedStories();
    renderStoryList();
    await updateRecordHint();
    await maybePrefetchSelectedStory();
  }

  async function initStories() {
    const savedName = localStorage.getItem(CHILD_NAME_KEY);
    if (savedName) childNameInput.value = savedName;
    hideStoryMiniPlayer();
    try {
      if (window.TapRoarStories && TapRoarStories.preloadSpeechVoices) {
        TapRoarStories.preloadSpeechVoices();
      }
      await TapRoarLocale.init();
      await refreshStoriesUI();
    } catch (err) {
      storyCaption.textContent = "Could not load stories.";
    }
  }

  function openStoriesFromGesture() {
    // Rhymes & songs has its own page now (rhymes/), not a popup over the
    // sound board. The popup stays only for bedtime stories, when they're on.
    if (!STORIES_ENABLED) {
      window.location.href = "rhymes/";
      return;
    }
    if (!started) startExperience();
    else unlockAudioContext();
    openStoriesModal();
  }

  if (STORIES_ENABLED) {
    storiesBtn.addEventListener("pointerdown", openStoriesFromGesture);
    if (storiesBarBtn) storiesBarBtn.addEventListener("pointerdown", openStoriesFromGesture);
  } else {
    // Rhymes is its own page, so leaving the board takes a grown-up's
    // double tap, like 🏠. A toddler's single tap stays on the letters.
    doubleTapButton(storiesBtn, openStoriesFromGesture, document.getElementById("rhymesBarHint"));
    if (storiesBarBtn) {
      doubleTapButton(storiesBarBtn, openStoriesFromGesture, document.getElementById("rhymesHint"));
    }
  }
  if (storiesSplashBtn) storiesSplashBtn.addEventListener("pointerdown", openStoriesFromGesture);
  storiesClose.addEventListener("click", requestCloseStoriesModal);
  storiesModal.addEventListener("click", (e) => {
    if (e.target === storiesModal) requestCloseStoriesModal();
  });

  storyMiniExpand.addEventListener("click", openStoriesModal);
  storyMiniStop.addEventListener("click", () => {
    TapRoarStories.stop();
    storyStopBtn.hidden = true;
    storyCaption.textContent = "";
    hideVoiceCloneStatus();
    setStoryBusy(false);
    clearPlayingState();
    updateStoryChrome();
  });

  document.addEventListener("keydown", (e) => {
    if (e.key !== "Escape") return;
    if (!storiesModal.classList.contains("is-open")) return;
    e.preventDefault();
    requestCloseStoriesModal();
  });

  storiesLocale.addEventListener("change", async () => {
    await TapRoarLocale.setLocale(storiesLocale.value);
    selectedStoryId = null;
    await refreshStoriesUI();
  });

  addVoiceBtn.addEventListener("click", () => {
    showVoiceSetup(true);
  });

  voiceSampleRecordBtn.addEventListener("click", () => {
    startProfileRecording().catch((err) => {
      voiceSetupHint.textContent = TapRoarMic.micErrorMessage(err);
    });
  });

  voiceSampleStopBtn.addEventListener("click", async () => {
    await stopProfileRecording();
    voiceSetupHint.textContent = TapRoarLocale.t("voiceSamplePreview") + "?";
  });

  voiceSamplePlayBtn.addEventListener("click", () => {
    if (pendingSampleBlob) playProfilePreview(pendingSampleBlob);
  });

  voiceSampleCloneBtn.addEventListener("click", async () => {
    if (!pendingSampleBlob) return;
    if (!TapRoarVoiceApi.enabled()) {
      voiceSetupHint.textContent = TapRoarLocale.t("voiceApiRequired");
      return;
    }
    voiceSetupHint.textContent = TapRoarLocale.t("voiceCloneTesting");
    voiceSampleCloneBtn.disabled = true;
    try {
      const label = newVoiceName.value.trim() || "Preview";
      const reg = await TapRoarVoiceApi.registerVoice(label, pendingSampleBlob);
      pendingApiVoiceId = reg.voiceId;
      const preview = await TapRoarVoiceApi.previewVoice(reg.voiceId, {
        text: TapRoarLocale.t("voicePreviewPhrase"),
        locale: TapRoarLocale.activeLocale
      });
      const blob = await TapRoarVoiceApi.fetchAudioBlob(preview.audioUrl);
      playProfilePreview(blob);
      voiceSetupHint.textContent = TapRoarLocale.t("voicePreviewExplain");
    } catch (err) {
      voiceSetupHint.textContent = TapRoarMic.micErrorMessage(err);
    }
    voiceSampleCloneBtn.disabled = false;
  });

  voiceSampleSaveBtn.addEventListener("click", async () => {
    const label = newVoiceName.value.trim();
    if (!label) {
      voiceSetupHint.textContent = TapRoarLocale.t("voiceSetupName");
      return;
    }
    if (!pendingSampleBlob) {
      voiceSetupHint.textContent = TapRoarLocale.t("voiceRecordFirst");
      return;
    }
    voiceSampleSaveBtn.disabled = true;
    try {
      const voice = await TapRoarVoices.createVoice(label);
      await TapRoarVoices.saveProfileSample(voice.id, pendingSampleBlob);
      if (TapRoarVoiceApi.enabled()) {
        if (pendingApiVoiceId) {
          await TapRoarVoices.attachApiVoice(voice.id, pendingApiVoiceId);
        } else {
          await TapRoarVoices.ensureApiVoice(voice.id);
        }
      }
      pendingApiVoiceId = null;
      selectedVoiceId = voice.id;
      showVoiceSetup(false);
      await renderVoiceList();
      storyCaption.textContent = TapRoarLocale.t("voiceSampleSaved");
      await updateRecordHint();
    } catch (err) {
      voiceSetupHint.textContent = err.message || String(err);
    } finally {
      voiceSampleSaveBtn.disabled = false;
    }
  });

  function setPendingSample(blob) {
    pendingSampleBlob = blob;
    voiceSamplePlayBtn.hidden = !pendingSampleBlob;
    voiceSampleCloneBtn.hidden = !pendingSampleBlob || !TapRoarVoiceApi.enabled();
    voiceSampleSaveBtn.disabled = !pendingSampleBlob;
  }

  voiceSampleFile.addEventListener("change", async () => {
    const file = voiceSampleFile.files && voiceSampleFile.files[0];
    if (!file) return;
    try {
      const blob = await TapRoarMic.blobFromFile(file);
      setPendingSample(blob);
      voiceSetupHint.textContent = TapRoarLocale.t("voiceSamplePreview") + "?";
    } catch (err) {
      setPendingSample(null);
      voiceSetupHint.textContent = TapRoarMic.micErrorMessage(err);
    }
    voiceSampleFile.value = "";
  });

  voiceSampleCancelBtn.addEventListener("click", () => {
    if (profileSession) {
      profileSession.cancel();
      profileSession = null;
    }
    pendingSampleBlob = null;
    pendingApiVoiceId = null;
    voiceSampleFile.value = "";
    showVoiceSetup(false);
  });

  childNameInput.addEventListener("keydown", (e) => e.stopPropagation());
  newVoiceName.addEventListener("keydown", (e) => e.stopPropagation());
  customStoryTitle.addEventListener("keydown", (e) => e.stopPropagation());
  customStoryBody.addEventListener("keydown", (e) => e.stopPropagation());

  writeStoryBtn.addEventListener("click", () => showStoryEditor(true));

  storyEditBtn.addEventListener("click", () => {
    if (selectedStoryId) showStoryEditor(true, selectedStoryId);
  });

  customStoryCancelBtn.addEventListener("click", () => showStoryEditor(false));

  customStorySaveBtn.addEventListener("click", async () => {
    try {
      const record = await TapRoarCustomStories.save({
        id: editingStoryId || undefined,
        title: customStoryTitle.value,
        body: customStoryBody.value,
        source: TapRoarLocale.t("yourStory")
      });
      selectedStoryId = record.id;
      showStoryEditor(false);
      await loadMergedStories();
      renderStoryList();
      storyCaption.textContent = TapRoarLocale.t("storySaved");
    } catch (err) {
      if (err.message === "title_required") {
        storyCaption.textContent = TapRoarLocale.t("storyTitleRequired");
      } else if (err.message === "body_required") {
        storyCaption.textContent = TapRoarLocale.t("storyBodyRequired");
      } else {
        storyCaption.textContent = String(err.message || err);
      }
    }
  });

  customStoryDeleteBtn.addEventListener("click", async () => {
    if (!editingStoryId) return;
    if (!confirm(TapRoarLocale.t("storyDeleteConfirm"))) return;
    await TapRoarCustomStories.remove(editingStoryId);
    if (selectedStoryId === editingStoryId) selectedStoryId = null;
    showStoryEditor(false);
    await loadMergedStories();
    renderStoryList();
    storyCaption.textContent = TapRoarLocale.t("storyDeleted");
  });

  childNameInput.addEventListener("change", () => {
    localStorage.setItem(CHILD_NAME_KEY, childNameInput.value.trim());
    maybePrefetchSelectedStory();
  });

  storyPlayBtn.addEventListener("click", async () => {
    if (storyBusy) return;
    const story = mergedStories.find((s) => s.id === selectedStoryId);
    if (!story) return;

    localStorage.setItem(CHILD_NAME_KEY, childNameInput.value.trim());
    storyStopBtn.hidden = false;
    storyCaption.textContent = "";
    enterStageMode(story);
    hideStoriesModalShell();
    storiesModalMinimized = true;
    updateStoryChrome();

    if (effectiveVoiceId() !== "default") {
      const hasTake = await TapRoarVoices.hasFullStory(effectiveVoiceId(), story.id);
      if (!hasTake && TapRoarVoiceApi.enabled()) {
        showVoiceCloneStatus({
          title: TapRoarLocale.t("voiceSynthTitle"),
          detail: TapRoarLocale.t("voiceSynthOnce"),
          busy: true,
          indeterminate: true
        });
      }
    }

    await TapRoarStories.playStory(story, {
      childName: childNameInput.value.trim(),
      voiceId: effectiveVoiceId(),
      speechLang: TapRoarLocale.getSpeechLang(),
      animalByLetter,
      onLetter: (letter) => {
        if (animalByLetter[letter]) {
          showAnimal(letter, true);
          dropLetter(letter);
        }
      },
      onPlaybackStart: () => {
        hideVoiceCloneStatus();
        minimizeStoriesModal();
        if (storyMiniStop && storiesModalMinimized) {
          storyMiniStop.focus({ preventScroll: true });
        }
      },
      onSegment: (seg) => {
        syncStoryCaption(seg.text);
        updateStageLyric(seg.text);
      },
      onPlaybackProgress: (progress) => {
        applyPlaybackProgress(progress);
      },
      onProgress: applyVoiceCloneProgress,
      onDone: () => {
        storyStopBtn.hidden = true;
        hideVoiceCloneStatus();
        setStoryBusy(false);
        clearPlayingState();
        updateStoryChrome();
        updateRecordHint();
      },
      onError: (msg) => {
        hideVoiceCloneStatus();
        setStoryBusy(false);
        syncStoryCaption(msg);
        clearPlayingState();
        updateStoryChrome();
      }
    });
  });

  if (storyRecordBtn) {
    storyRecordBtn.addEventListener("click", async () => {
      if (storyBusy && !rhymeRecordSession) return;
      if (effectiveVoiceId() === "default") return;
      const hasSample = await TapRoarVoices.hasProfileSample(selectedVoiceId);
      if (!hasSample) {
        showVoiceSetup(true);
        return;
      }

      if (rhymeRecordSession) {
        try {
          const blob = await rhymeRecordSession.stop();
          const recStory = mergedStories.find((s) => s.id === selectedStoryId);
          const recId =
            recStory && recStory.type === "name-parade"
              ? "name-parade:" + childNameInput.value.trim().toUpperCase()
              : selectedStoryId;
          await TapRoarVoices.saveFullStoryRecording(selectedVoiceId, recId, blob);
          storyCaption.textContent = TapRoarLocale.t(
            recStory && recStory.type === "rhyme" ? "rhymeRecorded" : "storyRecorded"
          );
        } catch (err) {
          storyCaption.textContent = TapRoarMic.micErrorMessage(err);
        }
        rhymeRecordSession = null;
        exitStageMode();
        storyPlayBtn.disabled = false;
        await updateRecordHint();
        updateStoryChrome();
        return;
      }

      const recStory = mergedStories.find((s) => s.id === selectedStoryId);
      if (!recStory) return;
      TapRoarStories.stop();
      const blocked = TapRoarMic.checkMicSupport();
      if (blocked) {
        storyCaption.textContent = blocked;
        return;
      }
      try {
        rhymeRecordSession = await TapRoarMic.beginSession();
      } catch (err) {
        storyCaption.textContent = TapRoarMic.micErrorMessage(err);
        return;
      }
      enterStageMode(recStory);
      const segments = getSegmentsForStory(recStory);
      if (stageLyric) {
        stageLyric.textContent = segments.map((s) => s.text).join("  ");
      }
      storyCaption.textContent = TapRoarLocale.t("voiceRecording");
      storyPlayBtn.disabled = true;
      await updateRecordHint();
      updateStoryChrome();
    });
  }

  storyStopBtn.addEventListener("click", stopStoryPlayback);
  if (stageStopBtn) stageStopBtn.addEventListener("click", stopStoryPlayback);

  function stopStoryPlayback() {
    TapRoarStories.stop();
    storyStopBtn.hidden = true;
    storyCaption.textContent = "";
    hideVoiceCloneStatus();
    setStoryBusy(false);
    clearPlayingState();
    updateStoryChrome();
  }

  initStories();
})();
