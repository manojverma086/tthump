/**
 * Sarvam Bulbul TTS helpers (Node proxy + tests).
 * Auth header is api-subscription-key — never expose the key in the browser.
 */

export const SARVAM_TTS_URL = "https://api.sarvam.ai/text-to-speech";
export const MODEL = "bulbul:v3";
export const MAX_CHARS = 2500;
export const DEFAULT_PACE = 0.82;
export const DEFAULT_TEMPERATURE = 0.45;
export const SAMPLE_RATE = 24000;
export const AUDIO_CODEC = "mp3";

/** Female bedtime defaults — v3 speaker ids are lowercase. */
export const DEFAULT_SPEAKERS = {
  hi: "roopa",
  en: "ritu",
  default: "ritu"
};

export const LANGUAGE_CODES = {
  bn: "bn-IN",
  en: "en-IN",
  gu: "gu-IN",
  hi: "hi-IN",
  kn: "kn-IN",
  ml: "ml-IN",
  mr: "mr-IN",
  od: "od-IN",
  pa: "pa-IN",
  ta: "ta-IN",
  te: "te-IN"
};

const LANGUAGE_SET = new Set(Object.values(LANGUAGE_CODES));

export function resolveLanguageCode(localeOrLang) {
  const raw = String(localeOrLang || "").trim();
  if (!raw) return null;
  if (LANGUAGE_SET.has(raw)) return raw;
  const base = raw.split(/[-_]/)[0].toLowerCase();
  return LANGUAGE_CODES[base] || null;
}

export function supportsLanguage(localeOrLang) {
  return !!resolveLanguageCode(localeOrLang);
}

export function resolveSpeaker(languageCode, override) {
  const custom = String(override || "").trim().toLowerCase();
  if (custom) return custom;
  const base = String(languageCode || "")
    .split(/[-_]/)[0]
    .toLowerCase();
  return DEFAULT_SPEAKERS[base] || DEFAULT_SPEAKERS.default;
}

export function chunkText(text, max = MAX_CHARS) {
  const trimmed = String(text || "").trim();
  if (!trimmed) return [];
  if (trimmed.length <= max) return [trimmed];

  const parts = trimmed.split(/(?<=[.!?।])\s+/);
  const chunks = [];
  let current = "";

  function pushCurrent() {
    if (current) chunks.push(current);
    current = "";
  }

  for (const part of parts) {
    const piece = part.trim();
    if (!piece) continue;
    if (piece.length > max) {
      pushCurrent();
      for (let i = 0; i < piece.length; i += max) {
        chunks.push(piece.slice(i, i + max));
      }
      continue;
    }
    const next = current ? current + " " + piece : piece;
    if (next.length > max) {
      pushCurrent();
      current = piece;
    } else {
      current = next;
    }
  }
  pushCurrent();
  return chunks;
}

export function buildConvertBody({
  text,
  languageCode,
  speaker,
  pace = DEFAULT_PACE,
  temperature = DEFAULT_TEMPERATURE
}) {
  return {
    text,
    language_code: languageCode,
    model: MODEL,
    speaker,
    pace,
    temperature,
    speech_sample_rate: SAMPLE_RATE,
    output_audio_codec: AUDIO_CODEC
  };
}

export function cacheFingerprint({ text, languageCode, speaker, pace, temperature }) {
  return JSON.stringify({
    model: MODEL,
    codec: AUDIO_CODEC,
    text: String(text || "").trim(),
    languageCode,
    speaker,
    pace,
    temperature
  });
}

export function sniffAudioMime(buf) {
  if (!buf || buf.length < 4) return "audio/mpeg";
  if (buf[0] === 0x49 && buf[1] === 0x44 && buf[2] === 0x33) return "audio/mpeg";
  if (buf[0] === 0xff && (buf[1] & 0xe0) === 0xe0) return "audio/mpeg";
  if (buf[0] === 0x52 && buf[1] === 0x49 && buf[2] === 0x46 && buf[3] === 0x46) {
    return "audio/wav";
  }
  return "audio/mpeg";
}

/**
 * @param {{
 *   apiKey: string,
 *   text: string,
 *   languageCode: string,
 *   speaker: string,
 *   pace?: number,
 *   temperature?: number,
 *   fetchImpl?: typeof fetch
 * }} opts
 * @returns {Promise<Buffer>}
 */
export async function convertTextToSpeech(opts) {
  const text = String(opts.text || "").trim();
  if (!text) throw new Error("Missing text.");
  if (!opts.apiKey) throw new Error("SARVAM_API_KEY is not set.");
  if (!opts.languageCode) throw new Error("Unsupported language for Sarvam TTS.");

  const fetchImpl = opts.fetchImpl || globalThis.fetch;
  const chunks = chunkText(text);
  const buffers = [];

  for (const chunk of chunks) {
    const body = buildConvertBody({
      text: chunk,
      languageCode: opts.languageCode,
      speaker: opts.speaker,
      pace: opts.pace,
      temperature: opts.temperature
    });
    const res = await fetchImpl(SARVAM_TTS_URL, {
      method: "POST",
      headers: {
        "api-subscription-key": opts.apiKey,
        "Content-Type": "application/json"
      },
      body: JSON.stringify(body)
    });
    const raw = await res.text();
    let parsed = null;
    try {
      parsed = raw ? JSON.parse(raw) : null;
    } catch {
      parsed = null;
    }
    if (!res.ok) {
      const detail =
        (parsed && (parsed.error || parsed.message || parsed.detail)) ||
        raw.slice(0, 240) ||
        res.statusText;
      throw new Error("Sarvam TTS failed (" + res.status + "): " + detail);
    }
    const audios = parsed && parsed.audios;
    if (!Array.isArray(audios) || !audios[0]) {
      throw new Error("Sarvam TTS returned no audio.");
    }
    buffers.push(Buffer.from(audios.join(""), "base64"));
  }

  return Buffer.concat(buffers);
}
