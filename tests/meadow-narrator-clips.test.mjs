import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { readFile, stat } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { meadowVoiceLines } from "../scripts/meadow-voice-lines.mjs";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const dir = path.join(root, "meadow/audio/narrator");

describe("shipped Bulbul narrator clips", () => {
  it("has a clip for every narrator line, in both languages", async () => {
    const manifest = JSON.parse(await readFile(path.join(dir, "manifest.json"), "utf8"));
    for (const l of meadowVoiceLines()) {
      assert.equal(manifest[l.key], l.file, `${l.key} is missing from the manifest`);
      const { size } = await stat(path.join(dir, l.file));
      assert.ok(size > 1000, `${l.file} looks empty`);
    }
  });

  it("ships small MP3s, so the meadow stays quick to load", async () => {
    for (const l of meadowVoiceLines()) {
      const buf = await readFile(path.join(dir, l.file));
      const mp3 = (buf[0] === 0x49 && buf[1] === 0x44 && buf[2] === 0x33) || (buf[0] === 0xff && (buf[1] & 0xe0) === 0xe0);
      assert.ok(mp3, `${l.file} is not an MP3`);
      // 64 kbit/s mono: the longest line (about 5 s) is near 40 KB.
      assert.ok(buf.length < 60000, `${l.file} is ${buf.length} bytes`);
    }
  });
});
