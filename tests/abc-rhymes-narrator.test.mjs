import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { readFile, stat } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { abcVoiceLines, rhymeVoiceLines, loadRhymePacks } from "../scripts/abc-rhyme-voice-lines.mjs";
import { LETTERS, spokenLines, abcClipUrl } from "../js/abc/letters.mjs";
import { LEFT_OUT, rhymeLineKey, rhymeClipUrl } from "../rhymes/js/logic.mjs";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const read = (f) => readFile(path.join(root, f), "utf8");

describe("A to Z: Bulbul narrator lines", () => {
  const lines = abcVoiceLines();

  it("records every line the board can say, once", () => {
    assert.equal(lines.length, 74);
    assert.equal(lines.filter((l) => l.lang === "en").length, 26);
    assert.equal(lines.filter((l) => l.lang === "hi").length, 48);
    assert.equal(new Set(lines.map((l) => l.key)).size, lines.length);
    const keys = new Set(lines.map((l) => l.key));
    for (const item of LETTERS) {
      for (const mode of ["en", "hi", "both"]) {
        for (const l of spokenLines(item, mode)) assert.ok(keys.has(l.key), `${l.key} (${mode})`);
      }
    }
  });

  it("gives each spoken line a clip key and a plain file name", () => {
    const cow = LETTERS.find((x) => x.id === "cow");
    assert.deepEqual(spokenLines(cow, "both").map((l) => l.key), ["abc:cow:en", "abc:cow:hiname"]);
    assert.deepEqual(spokenLines(cow, "hi").map((l) => l.key), ["abc:cow:hi"]);
    for (const l of lines) assert.match(l.file, /^abc-[a-z]+-(en|hi|hiname)\.mp3$/);
  });

  it("only plays clips from its own folder", () => {
    assert.equal(abcClipUrl({ "abc:cow:en": "abc-cow-en.mp3" }, "abc:cow:en"), "audio/narrator/abc/abc-cow-en.mp3");
    assert.equal(abcClipUrl({}, "abc:cow:en"), null);
    assert.equal(abcClipUrl(null, "abc:cow:en"), null);
    for (const bad of ["../x.mp3", "a/b.mp3", "https://x.test/a.mp3", "x.js", ""]) {
      assert.equal(abcClipUrl({ k: bad }, "k"), null, bad);
    }
  });
});

describe("Rhymes: Bulbul narrator lines", () => {
  const lines = rhymeVoiceLines();
  const packs = loadRhymePacks();

  it("records only the rhymes that have no recording", () => {
    assert.equal(lines.length, 15);
    const ids = new Set(lines.map((l) => l.key.split(":")[1]));
    assert.deepEqual([...ids].sort(), ["aloo-kachaloo", "ek-kauwa-pyasa", "machli-jal-ki-rani"]);
    for (const id of ids) assert.ok(!LEFT_OUT.has(id));
    const recorded = [...packs.hi, ...packs.en].filter((r) => r.audio).map((r) => r.id);
    for (const id of recorded) assert.ok(!ids.has(id), `${id} has its own recording`);
    assert.ok(lines.every((l) => l.lang === "hi"));
  });

  it("never records a rhyme the page leaves out", () => {
    const fake = { hi: [{ id: "lakdi-ki-kathi", segments: [{ text: "x" }] }], en: [] };
    assert.deepEqual(rhymeVoiceLines(fake), []);
  });

  it("keys each line by rhyme, line number and language", () => {
    assert.equal(lines[0].key, rhymeLineKey("machli-jal-ki-rani", 0, "hi"));
    assert.equal(lines[0].file, "rhyme-machli-jal-ki-rani-0-hi.mp3");
    assert.equal(new Set(lines.map((l) => l.key)).size, lines.length);
  });

  it("only plays clips from its own folder", () => {
    assert.equal(rhymeClipUrl({ k: "rhyme-a-0-hi.mp3" }, "k"), "../audio/narrator/rhymes/rhyme-a-0-hi.mp3");
    for (const bad of ["../x.mp3", "a/b.mp3", "https://x.test/a.mp3", 5]) assert.equal(rhymeClipUrl({ k: bad }, "k"), null);
  });
});

describe("shipped A to Z and rhyme clips", () => {
  for (const [dir, lines] of [["audio/narrator/abc", abcVoiceLines()], ["audio/narrator/rhymes", rhymeVoiceLines()]]) {
    it(`${dir}: has a Bulbul clip for every line`, async () => {
      const manifest = JSON.parse(await read(`${dir}/manifest.json`));
      assert.equal(Object.keys(manifest).length, lines.length);
      for (const l of lines) assert.equal(manifest[l.key], l.file, `${l.key} is missing`);
    });
  }

  for (const [dir, lines] of [["audio/narrator/abc", abcVoiceLines()], ["audio/narrator/rhymes", rhymeVoiceLines()]]) {
    it(`${dir}: the manifest only lists clips that exist`, async () => {
      const manifest = JSON.parse(await read(`${dir}/manifest.json`));
      assert.equal(typeof manifest, "object");
      const byKey = new Map(lines.map((l) => [l.key, l.file]));
      for (const [key, file] of Object.entries(manifest)) {
        assert.equal(byKey.get(key), file, `${key} is not a known line`);
        const buf = await readFile(path.join(root, dir, file));
        const mp3 = (buf[0] === 0x49 && buf[1] === 0x44 && buf[2] === 0x33) || (buf[0] === 0xff && (buf[1] & 0xe0) === 0xe0);
        assert.ok(mp3, `${file} is not an MP3`);
        assert.ok(buf.length > 1000 && buf.length < 60000, `${file} is ${buf.length} bytes`);
        await stat(path.join(root, dir, file));
      }
    });
  }
});

describe("the pages use the clips, with the phone's voice as fallback", () => {
  it("A to Z tries the Bulbul clip, then speaks", async () => {
    const board = await read("js/abc/board.mjs");
    assert.match(board, /fetch\("audio\/narrator\/abc\/manifest\.json"\)/);
    assert.match(board, /abcClipUrl\(abcClips, key\)/);
    // Best first: the family's own take, then the Bulbul clip, then the phone's voice.
    const family = board.indexOf("await sayFamily(ctx, master, line.clips, mine)");
    const bulbul = board.indexOf("await sayBulbul(ctx, master, line.key, holder, mine)");
    const phone = board.indexOf("await speak(line.text, line.lang, settings)");
    assert.ok(family > 0 && bulbul > family && phone > bulbul, "family, then Bulbul, then phone");
    assert.ok(+(await read("script.js")).match(/import\("\.\/js\/abc\/board\.mjs\?v=(\d+)"\)/)[1] >= 4);
  });

  it("Rhymes tries the Bulbul clip, then speaks", async () => {
    const app = await read("rhymes/js/app.mjs");
    assert.match(app, /fetch\("\.\.\/audio\/narrator\/rhymes\/manifest\.json"\)/);
    assert.match(app, /rhymeClipUrl\(rhymeClips, rhymeLineKey\(r\.id, i, r\.lang\)\)/);
    assert.match(app, /if \(!sung\) await speakLine\(/);
    // The family's take and the site's recording come before the line-by-line voice.
    const family = app.indexOf("sung = await playFamily(r, lines, my)");
    const site = app.indexOf("sung = await playRecording(r, lines, my)");
    const voice = app.indexOf("await playVoice(r, lines, my)");
    assert.ok(family > 0 && site > family && voice > site);
    assert.ok(+(await read("rhymes/index.html")).match(/js\/app\.mjs\?v=(\d+)/)[1] >= 4);
  });

  it("the clip maker and its workflow cover both new folders", async () => {
    const [maker, level, flow] = await Promise.all([
      read("scripts/make-meadow-voices.mjs"),
      read("scripts/level-narrator-clips.mjs"),
      read(".github/workflows/narrator-clips.yml")
    ]);
    for (const dir of ["audio/narrator/abc", "audio/narrator/rhymes"]) {
      assert.ok(maker.includes(`"${dir}"`), `maker: ${dir}`);
      assert.ok(level.includes(`"${dir}"`), `level: ${dir}`);
    }
    assert.match(flow, /git add meadow\/audio\/narrator audio\/narrator/);
    assert.match(flow, /environment: github-pages/);
  });
});
