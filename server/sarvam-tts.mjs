#!/usr/bin/env node
/**
 * Local Sarvam Bulbul TTS proxy.
 * Keeps SARVAM_API_KEY on the server and caches MP3s for story segments.
 *
 *   cp .env.example .env   # SARVAM_API_KEY=...
 *   npm run tts
 */
import { createHash } from "node:crypto";
import { createServer } from "node:http";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import {
  DEFAULT_PACE,
  DEFAULT_TEMPERATURE,
  MODEL,
  cacheFingerprint,
  convertTextToSpeech,
  resolveLanguageCode,
  resolveSpeaker,
  sniffAudioMime
} from "../lib/sarvam-tts.mjs";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const cacheDir = path.join(root, ".cache", "sarvam-tts");
const MAX_BODY = 32 * 1024;

async function loadEnvFile() {
  try {
    const raw = await readFile(path.join(root, ".env"), "utf8");
    for (const line of raw.split(/\r?\n/)) {
      const trimmed = line.trim();
      if (!trimmed || trimmed.startsWith("#")) continue;
      const eq = trimmed.indexOf("=");
      if (eq <= 0) continue;
      const key = trimmed.slice(0, eq).trim();
      let value = trimmed.slice(eq + 1).trim();
      if (
        (value.startsWith('"') && value.endsWith('"')) ||
        (value.startsWith("'") && value.endsWith("'"))
      ) {
        value = value.slice(1, -1);
      }
      if (process.env[key] == null || process.env[key] === "") {
        process.env[key] = value;
      }
    }
  } catch {
    // .env is optional when the key is already in the environment
  }
}

function cors(res) {
  res.setHeader("Access-Control-Allow-Origin", "*");
  res.setHeader("Access-Control-Allow-Methods", "GET, POST, OPTIONS");
  res.setHeader("Access-Control-Allow-Headers", "Content-Type");
}

function sendJson(res, status, body) {
  cors(res);
  const payload = JSON.stringify(body);
  res.writeHead(status, {
    "Content-Type": "application/json; charset=utf-8",
    "Content-Length": Buffer.byteLength(payload)
  });
  res.end(payload);
}

function sendAudio(res, buf, mime) {
  cors(res);
  res.writeHead(200, {
    "Content-Type": mime,
    "Content-Length": buf.length,
    "Cache-Control": "private, max-age=31536000"
  });
  res.end(buf);
}

async function readBody(req) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    let size = 0;
    req.on("data", (chunk) => {
      size += chunk.length;
      if (size > MAX_BODY) {
        reject(new Error("Request too large."));
        req.destroy();
        return;
      }
      chunks.push(chunk);
    });
    req.on("end", () => resolve(Buffer.concat(chunks)));
    req.on("error", reject);
  });
}

function cacheFile(fingerprint) {
  const hash = createHash("sha256").update(fingerprint).digest("hex");
  return path.join(cacheDir, hash + ".bin");
}

function speakerFor(languageCode) {
  const base = languageCode.split("-")[0].toLowerCase();
  const envKey = "SARVAM_SPEAKER_" + base.toUpperCase();
  return resolveSpeaker(languageCode, process.env[envKey]);
}

function paceValue() {
  const n = Number(process.env.SARVAM_PACE);
  return Number.isFinite(n) && n >= 0.5 && n <= 2 ? n : DEFAULT_PACE;
}

async function handleTts(req, res) {
  const apiKey = process.env.SARVAM_API_KEY || "";
  if (!apiKey) {
    sendJson(res, 503, {
      error: "SARVAM_API_KEY is not set. Add it to .env and restart npm run tts."
    });
    return;
  }

  let payload;
  try {
    payload = JSON.parse((await readBody(req)).toString("utf8") || "{}");
  } catch {
    sendJson(res, 400, { error: "Expected JSON body." });
    return;
  }

  const text = String(payload.text || "").trim();
  if (!text) {
    sendJson(res, 400, { error: "Missing text." });
    return;
  }

  const languageCode = resolveLanguageCode(payload.locale || payload.language);
  if (!languageCode) {
    sendJson(res, 400, {
      error: "Sarvam TTS does not support this language. Use Hindi or Indian English."
    });
    return;
  }

  const speaker = speakerFor(languageCode);
  const pace = paceValue();
  const temperature = DEFAULT_TEMPERATURE;
  const fingerprint = cacheFingerprint({
    text,
    languageCode,
    speaker,
    pace,
    temperature
  });
  const dest = cacheFile(fingerprint);

  try {
    const cached = await readFile(dest);
    if (cached.length > 64) {
      sendAudio(res, cached, sniffAudioMime(cached));
      return;
    }
  } catch {
    // generate
  }

  const audio = await convertTextToSpeech({
    apiKey,
    text,
    languageCode,
    speaker,
    pace,
    temperature
  });
  await mkdir(cacheDir, { recursive: true });
  await writeFile(dest, audio);
  sendAudio(res, audio, sniffAudioMime(audio));
}

await loadEnvFile();

const port = Number(process.env.SARVAM_TTS_PORT) || 8788;
const server = createServer(async (req, res) => {
  const url = new URL(req.url || "/", "http://127.0.0.1");
  try {
    if (req.method === "OPTIONS") {
      cors(res);
      res.writeHead(204);
      res.end();
      return;
    }
    if (req.method === "GET" && url.pathname === "/api/health") {
      const keyConfigured = Boolean(process.env.SARVAM_API_KEY);
      sendJson(res, 200, {
        ok: keyConfigured,
        provider: "sarvam",
        model: MODEL,
        keyConfigured,
        speakers: {
          hi: speakerFor("hi-IN"),
          en: speakerFor("en-IN")
        },
        pace: paceValue()
      });
      return;
    }
    if (req.method === "POST" && url.pathname === "/api/tts") {
      await handleTts(req, res);
      return;
    }
    sendJson(res, 404, { error: "Not found." });
  } catch (err) {
    sendJson(res, 500, { error: err.message || String(err) });
  }
});

server.on("error", (err) => {
  if (err && err.code === "EADDRINUSE") {
    console.error(
      "Port " +
        port +
        " is already in use — a TTS proxy is probably already running."
    );
    console.error("Leave that terminal open, or free the port:");
    console.error("  lsof -nP -iTCP:" + port + " -sTCP:LISTEN");
    console.error("  kill <PID>");
    process.exit(1);
  }
  throw err;
});

server.listen(port, "127.0.0.1", () => {
  const hasKey = Boolean(process.env.SARVAM_API_KEY);
  console.log("Sarvam TTS proxy on http://127.0.0.1:" + port);
  console.log("Model " + MODEL + (hasKey ? "" : " — SARVAM_API_KEY missing"));
});
