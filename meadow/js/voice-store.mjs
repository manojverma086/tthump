/* =========================================================
   Meadow Day — family voice clips, stored on this device only.
   Clips live in IndexedDB in the browser. Nothing here makes a
   network request; there is no upload, sync or cloning.
   ========================================================= */

const DB_NAME = "meadow-day";
const STORE = "clips";
const MAX_RECORD_MS = 5000;

let dbPromise = null;

function openDb() {
  if (dbPromise) return dbPromise;
  dbPromise = new Promise((resolve, reject) => {
    if (!("indexedDB" in window)) {
      reject(new Error("IndexedDB not available"));
      return;
    }
    const req = indexedDB.open(DB_NAME, 1);
    req.onupgradeneeded = () => req.result.createObjectStore(STORE);
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
  return dbPromise;
}

function tx(mode, fn) {
  return openDb().then(
    (db) =>
      new Promise((resolve, reject) => {
        const t = db.transaction(STORE, mode);
        const store = t.objectStore(STORE);
        const result = fn(store);
        t.oncomplete = () => resolve(result && "result" in result ? result.result : undefined);
        t.onerror = () => reject(t.error);
        t.onabort = () => reject(t.error);
      })
  );
}

export function saveClip(key, blob) {
  return tx("readwrite", (s) => s.put(blob, key));
}

export function getClip(key) {
  return tx("readonly", (s) => s.get(key));
}

export function deleteClip(key) {
  return tx("readwrite", (s) => s.delete(key));
}

export function listClipKeys() {
  return tx("readonly", (s) => s.getAllKeys()).then((keys) => keys || []);
}

export function recordingSupported() {
  return Boolean(
    navigator.mediaDevices &&
      navigator.mediaDevices.getUserMedia &&
      typeof window.MediaRecorder === "function"
  );
}

/**
 * Record one short clip. The microphone is opened only for this clip and
 * released as soon as it stops, so it is never on during play.
 * Returns { stop(), done: Promise<Blob> }.
 */
export async function recordClip(maxMs = MAX_RECORD_MS) {
  const stream = await navigator.mediaDevices.getUserMedia({
    audio: { echoCancellation: true, noiseSuppression: true }
  });
  const recorder = new MediaRecorder(stream);
  const chunks = [];
  let timer = null;

  const done = new Promise((resolve, reject) => {
    recorder.ondataavailable = (e) => {
      if (e.data && e.data.size) chunks.push(e.data);
    };
    recorder.onstop = () => {
      clearTimeout(timer);
      stream.getTracks().forEach((t) => t.stop());
      resolve(new Blob(chunks, { type: recorder.mimeType || "audio/webm" }));
    };
    recorder.onerror = (e) => {
      clearTimeout(timer);
      stream.getTracks().forEach((t) => t.stop());
      reject(e.error || new Error("Recording failed"));
    };
  });

  recorder.start();
  timer = setTimeout(() => {
    if (recorder.state !== "inactive") recorder.stop();
  }, maxMs);

  return {
    stop() {
      if (recorder.state !== "inactive") recorder.stop();
    },
    done
  };
}
