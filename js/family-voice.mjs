/* =========================================================
   Family voice for A to Z and Rhymes.
   The same recordings store as Meadow Day (meadow/js/voice-store.mjs):
   clips live in this browser's IndexedDB, on this phone only. Nothing
   here makes a network request; there is no upload, sync or cloning.

   Keys (Meadow Day's own keys are untouched):
     abc:<id>:en       "C for Cow!" in English
     abc:<id>:hi       the Hindi name, "गाय"
     rhyme:<lang>:<id> a whole rhyme, sung in one take

   The record list is drawn only inside a grown-ups panel, which opens
   on a double tap, so a toddler's tap can't start the microphone.
   ========================================================= */

import * as clips from "../meadow/js/voice-store.mjs";

/** One A to Z line: up to 5 seconds, like Meadow Day's lines. */
export const LINE_MAX_MS = 5000;
/** One whole rhyme: up to 90 seconds. */
export const RHYME_MAX_MS = 90000;

export function abcClipKey(id, lang) {
  return `abc:${id}:${lang}`;
}

export function rhymeClipKey(rhyme) {
  return `rhyme:${rhyme.lang}:${rhyme.id}`;
}

/** The Meadow Day recording of an animal's name, for the A to Z friends that live there. */
export function meadowNameKey(chId, lang) {
  return `animal:${chId}:${lang}`;
}

/** Every recorded key on this phone (empty if the store can't open). */
export async function loadFamilyKeys() {
  try {
    return new Set(await clips.listClipKeys());
  } catch {
    return new Set();
  }
}

export function getFamilyClip(key) {
  return clips.getClip(key);
}

export function recordingSupported() {
  return clips.recordingSupported();
}

/**
 * Draws a record list into `container`.
 *   rows       [{ key, icon, label, lang, words? }]  words: lines shown while recording
 *   maxMs      longest take
 *   keys       Set of recorded keys (kept up to date here)
 *   onBusy     (busy) => void: stop other sound before recording or playing
 *   onChange   (key) => void: a take was saved or deleted
 * Returns { render(), stop() }: stop() ends a take that is still recording.
 */
export function recordList(container, { rows, maxMs = LINE_MAX_MS, keys, onBusy = () => {}, onChange = () => {} }) {
  let recording = null; // { key, handle }
  let preview = null;
  let warning = "";

  function stopPreview() {
    if (preview) {
      preview.audio.pause();
      URL.revokeObjectURL(preview.url);
      preview = null;
    }
  }

  async function play(key) {
    stopPreview();
    onBusy(true);
    try {
      const blob = await clips.getClip(key);
      if (!blob) return;
      const url = URL.createObjectURL(blob);
      const audio = new Audio(url);
      preview = { audio, url };
      audio.onended = stopPreview;
      await audio.play();
    } catch {
      stopPreview();
    }
  }

  async function record(key) {
    stopPreview();
    onBusy(true);
    warning = "";
    try {
      const handle = await clips.recordClip(maxMs);
      recording = { key, handle };
      render();
      const blob = await handle.done;
      if (blob && blob.size > 0) {
        await clips.saveClip(key, blob);
        keys.add(key);
        onChange(key);
      }
    } catch (err) {
      console.warn("Recording failed:", err);
      warning = "The microphone isn't available. Allow microphone access for this site and try again.";
    } finally {
      recording = null;
      render();
    }
  }

  async function remove(key) {
    stopPreview();
    await clips.deleteClip(key).catch(() => {});
    keys.delete(key);
    onChange(key);
    render();
  }

  function render() {
    const can = clips.recordingSupported();
    container.innerHTML = "";
    const note = document.createElement("p");
    note.className = "fv-warn";
    note.hidden = can && !warning;
    note.textContent = warning || "This browser can't record. Try Chrome on Android or Safari on iPhone.";
    container.appendChild(note);
    const done = rows.filter((r) => keys.has(r.key)).length;
    const count = document.createElement("p");
    count.className = "fv-count";
    count.textContent = `${done} of ${rows.length} recorded`;
    container.appendChild(count);

    for (const r of rows) {
      const has = keys.has(r.key);
      const isRec = Boolean(recording && recording.key === r.key);
      const row = document.createElement("div");
      row.className = "fv-row" + (isRec ? " is-recording" : "");
      row.innerHTML = `
        <span class="fv-icon" aria-hidden="true"></span>
        <span class="fv-label"></span>
        <button type="button" class="fv-btn fv-rec"></button>
        <button type="button" class="fv-btn fv-play" aria-label="Play">▶</button>
        <button type="button" class="fv-btn fv-del" aria-label="Delete">✕</button>`;
      const icon = row.querySelector(".fv-icon");
      if (r.iconHTML) icon.innerHTML = r.iconHTML;
      else icon.textContent = r.icon || "";
      const label = row.querySelector(".fv-label");
      label.textContent = r.label;
      if (r.lang) label.lang = r.lang;

      const rec = row.querySelector(".fv-rec");
      rec.textContent = isRec ? "■ Stop" : has ? "● Redo" : "● Record";
      rec.setAttribute("aria-label", isRec ? "Stop recording" : `Record ${r.label}`);
      rec.disabled = !can || Boolean(recording && !isRec);
      rec.addEventListener("click", () => (isRec ? stop() : record(r.key)));

      const playBtn = row.querySelector(".fv-play");
      playBtn.disabled = !has || Boolean(recording);
      playBtn.addEventListener("click", () => play(r.key));

      const del = row.querySelector(".fv-del");
      del.disabled = !has || Boolean(recording);
      del.setAttribute("aria-label", `Delete ${r.label}`);
      del.addEventListener("click", () => remove(r.key));

      // While a rhyme records, its words show under it to sing from.
      if (isRec && r.words && r.words.length) {
        const words = document.createElement("div");
        words.className = "fv-words";
        if (r.lang) words.lang = r.lang;
        for (const w of r.words) {
          const p = document.createElement("p");
          p.textContent = w;
          words.appendChild(p);
        }
        row.appendChild(words);
      }
      container.appendChild(row);
    }
  }

  function stop() {
    if (recording) recording.handle.stop();
    stopPreview();
  }

  return { render, stop };
}
