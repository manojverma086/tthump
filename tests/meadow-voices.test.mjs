import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { execFile } from "node:child_process";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { promisify } from "node:util";
import { ANIMALS, recordableKeys } from "../meadow/js/data.mjs";
import { narratorClipUrl } from "../meadow/js/logic.mjs";
import { meadowVoiceLines, clipFileName } from "../scripts/meadow-voice-lines.mjs";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const run = promisify(execFile);

describe("Meadow Day narrator lines for Sarvam Bulbul", () => {
  const lines = meadowVoiceLines();

  it("covers every game line except the animals' own calls, which are sounds, not narration", () => {
    const expected = recordableKeys().filter((k) => !k.startsWith("call:")).sort();
    assert.deepEqual(lines.map((l) => l.key).sort(), expected);
  });

  it("records each animal's narrator line in both languages", () => {
    for (const a of ANIMALS) {
      const hi = lines.find((l) => l.key === `says:${a.id}:hi`);
      const en = lines.find((l) => l.key === `says:${a.id}:en`);
      assert.ok(hi && en, a.id);
      assert.ok(/कहत/.test(hi.text), `${a.id}: "${hi.text}"`);
      assert.match(en.text, / says /);
    }
  });

  it("never includes a child's name or a name placeholder", () => {
    for (const l of lines) assert.ok(!/\{name\}/.test(l.text), l.key);
  });

  it("writes Hindi lines in Devanagari and English lines in Latin script", () => {
    for (const l of lines) {
      if (l.lang === "hi") assert.ok(/[ऀ-ॿ]/.test(l.text), l.key);
      else assert.ok(!/[ऀ-ॿ]/.test(l.text), l.key);
    }
  });

  it("uses file names the game will accept", () => {
    const manifest = Object.fromEntries(lines.map((l) => [l.key, l.file]));
    for (const l of lines) {
      assert.equal(l.file, clipFileName(l.key));
      assert.equal(narratorClipUrl(manifest, l.key), "audio/narrator/" + l.file);
    }
    assert.equal(new Set(lines.map((l) => l.file)).size, lines.length);
  });

  it("dry run lists the lines without a key or network", async () => {
    const env = { ...process.env, SARVAM_API_KEY: "" };
    const { stdout } = await run(process.execPath, [path.join(root, "scripts/make-meadow-voices.mjs"), "--dry-run"], { env });
    assert.match(stdout, new RegExp(`^Meadow Day: ${lines.length} lines`));
    assert.match(stdout, /^A to Z: 74 lines/m);
    assert.match(stdout, /^Rhymes: 15 lines/m);
    assert.match(stdout, /animal-cow-hi\.mp3\s+गाय/);
  });

  it("keeps the API key out of the shipped game", async () => {
    for (const f of ["meadow/js/app.mjs", "meadow/js/logic.mjs", "meadow/index.html", "meadow/sw.js"]) {
      const src = await readFile(path.join(root, f), "utf8");
      assert.ok(!/sarvam|api-subscription-key/i.test(src), f);
    }
  });
});
