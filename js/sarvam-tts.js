/* Tap & Roar ↔ local Sarvam Bulbul TTS proxy (Friendly Voice). */
(function (global) {
  "use strict";

  const STORAGE_KEY = "tapRoarSarvamTts";
  const DEFAULT_LOCAL = "http://127.0.0.1:8788";
  const SUPPORTED = /^(hi|en|bn|gu|kn|ml|mr|od|pa|ta|te)([-_]|$)/i;

  let readyCache = { at: 0, ok: false, url: "" };

  function inferDefaultUrl() {
    const host = location.hostname;
    if (host === "localhost" || host === "127.0.0.1") return DEFAULT_LOCAL;
    return "";
  }

  function configuredUrl() {
    const stored = localStorage.getItem(STORAGE_KEY);
    if (stored != null) return stored.replace(/\/$/, "");
    return inferDefaultUrl();
  }

  function supportsLocale(localeOrLang) {
    return SUPPORTED.test(String(localeOrLang || "").trim());
  }

  async function ping(url) {
    if (!url) return false;
    try {
      const res = await fetch(url + "/api/health", {
        signal: AbortSignal.timeout(800)
      });
      if (!res.ok) return false;
      const body = await res.json();
      return !!(body && body.ok);
    } catch {
      return false;
    }
  }

  async function ready() {
    const url = configuredUrl();
    const ttl = readyCache.ok ? 60000 : 2500;
    if (readyCache.url === url && Date.now() - readyCache.at < ttl) {
      return readyCache.ok;
    }
    const ok = url ? await ping(url) : false;
    readyCache = { at: Date.now(), ok, url };
    return ok;
  }

  function enabled() {
    return !!configuredUrl();
  }

  function setBaseUrl(url) {
    readyCache = { at: 0, ok: false, url: "" };
    if (!url) localStorage.removeItem(STORAGE_KEY);
    else localStorage.setItem(STORAGE_KEY, url.replace(/\/$/, ""));
  }

  async function synthesize({ text, locale }) {
    const url = configuredUrl();
    if (!url) throw new Error("Sarvam TTS proxy is not configured.");
    const line = String(text || "").trim();
    if (!line) return null;
    const res = await fetch(url + "/api/tts", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ text: line, locale: locale || "en" })
    });
    if (!res.ok) {
      let message = "Sarvam TTS failed.";
      try {
        const body = await res.json();
        if (body && body.error) message = body.error;
      } catch {
        // keep default
      }
      throw new Error(message);
    }
    return res.blob();
  }

  global.TapRoarSarvamTts = {
    enabled,
    ready,
    supportsLocale,
    setBaseUrl,
    synthesize
  };
})(window);
