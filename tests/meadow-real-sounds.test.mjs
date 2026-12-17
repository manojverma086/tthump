/* Real recorded calls for the cow, crow, parrot and hen.
   The 100 simulated testers said these four code-made calls sounded fake,
   so each now has a short, public-domain (CC0) recording. These tests keep
   them bundled, offline, documented with source and licence, short, and
   gentle: no click at the start or end, never near full scale. */
import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { execFile } from "node:child_process";
import { access, readFile, stat } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { promisify } from "node:util";
import { ANIMALS } from "../meadow/js/data.mjs";
import { CLIP_MOODS, CLIP_TARGET_LEVEL, soundingLevel } from "../meadow/js/sounds.mjs";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const run = promisify(execFile);
const db = (x) => 20 * Math.log10(x);
const ffmpeg = await run("ffmpeg", ["-version"]).then(() => true, () => false);
const REAL = ["cow", "crow", "parrot", "hen"];
const byId = Object.fromEntries(ANIMALS.map((a) => [a.id, a]));

async function decode(file) {
  const { stdout } = await run("ffmpeg", ["-v", "error", "-i", file, "-ac", "1", "-ar", "48000", "-f", "f32le", "-"], {
    encoding: "buffer",
    maxBuffer: 32 * 1024 * 1024
  });
  return new Float32Array(stdout.buffer, stdout.byteOffset, Math.floor(stdout.length / 4));
}

describe("real cow, crow, parrot and hen calls", () => {
  it("gives every animal a bundled recorded call", () => {
    for (const a of ANIMALS) assert.ok(a.sound, `${a.id} has a clip`);
    for (const id of REAL) assert.equal(byId[id].sound, `audio/animals/${id}.mp3`);
  });

  it("ships the four clips small, inside the meadow folder", async () => {
    for (const id of REAL) {
      const file = path.join(root, "meadow", byId[id].sound);
      await access(file);
      assert.ok((await stat(file)).size < 40 * 1024, `${id} stays small for a phone`);
    }
  });

  it("caches them for offline play, in a new cache version", async () => {
    const sw = await readFile(path.join(root, "meadow/sw.js"), "utf8");
    for (const id of REAL) assert.ok(sw.includes(`"./audio/animals/${id}.mp3"`), id);
    assert.ok(Number(sw.match(/meadow-day-v(\d+)/)[1]) >= 20);
  });

  it("records each clip's source page and CC0 licence", async () => {
    const doc = await readFile(path.join(root, "docs/MEADOW_DAY.md"), "utf8");
    for (const id of REAL) {
      const row = doc.split("\n").find((l) => l.startsWith(`| \`meadow/audio/animals/${id}.mp3\``));
      assert.ok(row, `${id} has a row in the licence table`);
      assert.match(row, /https:\/\/bigsoundbank\.com\/[a-z0-9-]+\.html/);
      assert.match(row, /CC0 \(public domain\)/);
    }
  });

  for (const id of REAL) {
    it(`keeps the ${id} short, soft-edged and evenly loud`, { skip: !ffmpeg && "ffmpeg not installed" }, async () => {
      const s = await decode(path.join(root, "meadow", byId[id].sound));
      const sec = s.length / 48000;
      assert.ok(sec >= 0.8 && sec <= CLIP_MOODS.hello.maxSec, `${id} lasts ${sec.toFixed(2)} s`);
      const { level, peak } = soundingLevel(s, 48000);
      assert.ok(peak < 0.9, `${id} peak ${peak.toFixed(2)} stays under -1 dBFS`);
      assert.ok(Math.abs(db(level) - db(CLIP_TARGET_LEVEL)) < 1.5, `${id} level ${db(level).toFixed(1)} dB`);
      // Faded at both ends, so no click when it starts or is cut short.
      const edge = (from, to) => Math.max(...Array.from(s.subarray(from, to), Math.abs));
      assert.ok(edge(0, 48) < 0.02, `${id} starts quietly`);
      assert.ok(edge(s.length - 960, s.length) < 0.05, `${id} ends quietly`);
    });
  }
});
