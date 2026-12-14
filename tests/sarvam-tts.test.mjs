import { describe, it } from "node:test";
import assert from "node:assert/strict";
import {
  MAX_CHARS,
  MODEL,
  resolveLanguageCode,
  supportsLanguage,
  resolveSpeaker,
  chunkText,
  buildConvertBody,
  cacheFingerprint,
  sniffAudioMime,
  convertTextToSpeech
} from "../lib/sarvam-tts.mjs";

describe("resolveLanguageCode", () => {
  it("maps locale and BCP-47 tags to Sarvam codes", () => {
    assert.equal(resolveLanguageCode("hi"), "hi-IN");
    assert.equal(resolveLanguageCode("hi-IN"), "hi-IN");
    assert.equal(resolveLanguageCode("en-US"), "en-IN");
    assert.equal(resolveLanguageCode("en"), "en-IN");
  });

  it("returns null for unsupported languages", () => {
    assert.equal(resolveLanguageCode("es"), null);
    assert.equal(resolveLanguageCode(""), null);
  });
});

describe("supportsLanguage", () => {
  it("accepts Hindi and English", () => {
    assert.equal(supportsLanguage("hi-IN"), true);
    assert.equal(supportsLanguage("en"), true);
    assert.equal(supportsLanguage("ja"), false);
  });
});

describe("resolveSpeaker", () => {
  it("uses bedtime defaults", () => {
    assert.equal(resolveSpeaker("hi-IN"), "roopa");
    assert.equal(resolveSpeaker("en-IN"), "ritu");
  });

  it("lowercases overrides", () => {
    assert.equal(resolveSpeaker("hi-IN", "Tanya"), "tanya");
  });
});

describe("chunkText", () => {
  it("keeps short lines intact", () => {
    assert.deepEqual(chunkText("Hello little one."), ["Hello little one."]);
    assert.deepEqual(chunkText("  "), []);
  });

  it("splits long text on sentence boundaries", () => {
    const sentence = "Once upon a time there was a sleepy cat. ";
    const text = sentence.repeat(80);
    assert.ok(text.length > MAX_CHARS);
    const chunks = chunkText(text);
    assert.ok(chunks.length > 1);
    for (const chunk of chunks) {
      assert.ok(chunk.length <= MAX_CHARS);
    }
    assert.equal(chunks.join(" ").replace(/\s+/g, " ").trim(), text.trim());
  });
});

describe("buildConvertBody", () => {
  it("uses bulbul v3 fields (no pitch/loudness)", () => {
    const body = buildConvertBody({
      text: "Namaste",
      languageCode: "hi-IN",
      speaker: "roopa"
    });
    assert.equal(body.model, MODEL);
    assert.equal(body.language_code, "hi-IN");
    assert.equal(body.speaker, "roopa");
    assert.equal(body.output_audio_codec, "mp3");
    assert.equal("pitch" in body, false);
    assert.equal("loudness" in body, false);
  });
});

describe("cacheFingerprint", () => {
  it("changes when text or speaker changes", () => {
    const a = cacheFingerprint({
      text: "hi",
      languageCode: "hi-IN",
      speaker: "roopa",
      pace: 0.82,
      temperature: 0.45
    });
    const b = cacheFingerprint({
      text: "hello",
      languageCode: "hi-IN",
      speaker: "roopa",
      pace: 0.82,
      temperature: 0.45
    });
    assert.notEqual(a, b);
  });
});

describe("sniffAudioMime", () => {
  it("detects mp3 and wav headers", () => {
    assert.equal(sniffAudioMime(Buffer.from([0x49, 0x44, 0x33, 0x04])), "audio/mpeg");
    assert.equal(sniffAudioMime(Buffer.from("RIFF----")), "audio/wav");
  });
});

describe("convertTextToSpeech", () => {
  it("posts language_code and decodes audios", async () => {
    let captured = null;
    const wav = Buffer.from("RIFFTEST");
    const audio = await convertTextToSpeech({
      apiKey: "test-key",
      text: "Namaste",
      languageCode: "hi-IN",
      speaker: "roopa",
      fetchImpl: async (url, options) => {
        captured = { url, options };
        return {
          ok: true,
          status: 200,
          statusText: "OK",
          text: async () =>
            JSON.stringify({ audios: [wav.toString("base64")] })
        };
      }
    });
    assert.equal(captured.url, "https://api.sarvam.ai/text-to-speech");
    assert.equal(captured.options.headers["api-subscription-key"], "test-key");
    const body = JSON.parse(captured.options.body);
    assert.equal(body.language_code, "hi-IN");
    assert.equal(body.model, "bulbul:v3");
    assert.equal(audio.equals(wav), true);
  });

  it("surfaces API errors", async () => {
    await assert.rejects(
      () =>
        convertTextToSpeech({
          apiKey: "test-key",
          text: "Namaste",
          languageCode: "hi-IN",
          speaker: "roopa",
          fetchImpl: async () => ({
            ok: false,
            status: 401,
            statusText: "Unauthorized",
            text: async () => JSON.stringify({ error: "invalid key" })
          })
        }),
      /invalid key/
    );
  });
});
