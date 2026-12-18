/*
 * Your recorded voice in A to Z and Rhymes (Dec 18, 2026). Manoj asked
 * for his own voice to play in Rhymes and the A to Z letters too, not
 * only in Meadow Day.
 *
 *  1. the keys: one store with Meadow Day, no clash with Meadow's keys,
 *  2. A to Z plays a family take first, then the phone voice,
 *  3. Rhymes plays the family's take first, then the site's, then the phone,
 *  4. recording is only behind a grown-up double tap, and the microphone
 *     stops when the panel closes,
 *  5. nothing leaves the phone,
 *  6. phones get the new files.
 */
import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { LETTERS, letterFor, voiceLines, recordRows, spokenLines } from "../js/abc/letters.mjs";
import { abcClipKey, rhymeClipKey, meadowNameKey, LINE_MAX_MS, RHYME_MAX_MS } from "../js/family-voice.mjs";
import { rhymeClipKey as rhymeKeyFromLogic, rhymeSource, buildPlaylist } from "../rhymes/js/logic.mjs";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const read = (f) => readFile(path.join(root, f), "utf8");
const has = (...keys) => (k) => keys.includes(k);

describe("1. keys", () => {
  it("A to Z rows: an English line and a Hindi name for each of the 26 letters", () => {
    const rows = recordRows();
    assert.equal(rows.length, 52);
    assert.equal(new Set(rows.map((r) => r.key)).size, 52);
    for (const item of LETTERS) {
      const en = rows.find((r) => r.key === abcClipKey(item.id, "en"));
      const hi = rows.find((r) => r.key === abcClipKey(item.id, "hi"));
      assert.equal(en.label, `${item.letter} for ${item.en}!`);
      assert.equal(hi.label, item.hi);
      assert.equal(hi.lang, "hi");
    }
  });

  it("rhymes use one key per rhyme and language, the same on both sides", () => {
    const r = { id: "chanda-mama", lang: "hi" };
    assert.equal(rhymeClipKey(r), "rhyme:hi:chanda-mama");
    assert.equal(rhymeKeyFromLogic(r), rhymeClipKey(r));
  });

  it("never clashes with Meadow Day's own keys", async () => {
    const app = await read("meadow/js/app.mjs");
    const meadowPrefixes = new Set([...app.matchAll(/key: `(\w+):/g)].map((m) => m[1]));
    assert.ok(meadowPrefixes.has("animal"));
    assert.ok(!meadowPrefixes.has("abc"));
    assert.ok(!meadowPrefixes.has("rhyme"));
    assert.equal(meadowNameKey("cow", "hi"), "animal:cow:hi");
  });

  it("takes are short for a line and long enough for a whole rhyme", () => {
    assert.equal(LINE_MAX_MS, 5000);
    assert.ok(RHYME_MAX_MS >= 60000 && RHYME_MAX_MS <= 120000);
  });
});

describe("2. A to Z plays your voice first", () => {
  const cow = letterFor("C");
  const ant = letterFor("A");

  it("with nothing recorded, every line is the phone voice, as before", () => {
    for (const mode of ["en", "hi", "both"]) {
      for (const item of LETTERS) {
        const lines = voiceLines(item, mode);
        assert.deepEqual(lines.map(({ key, lang, text }) => ({ key, lang, text })), spokenLines(item, mode));
        assert.ok(lines.every((l) => l.clips.length === 0));
      }
    }
  });

  it("an English take stands in for “C for Cow!”", () => {
    const [en] = voiceLines(cow, "en", has("abc:cow:en"));
    assert.deepEqual(en.clips, ["abc:cow:en"]);
  });

  it("the Hindi name: the A to Z take first, else the Meadow Day name", () => {
    const both = voiceLines(cow, "both", has("abc:cow:hi", "animal:cow:hi"));
    assert.deepEqual(both[1].clips, ["abc:cow:hi", "animal:cow:hi"]);
    const meadowOnly = voiceLines(cow, "hi", has("animal:cow:hi"));
    assert.deepEqual(meadowOnly[0].clips, ["animal:cow:hi"]);
    // The kitten is Meadow Day's cat.
    assert.deepEqual(voiceLines(letterFor("K"), "hi", has("animal:cat:hi"))[0].clips, ["animal:cat:hi"]);
  });

  it("friends that aren't in the meadow only use their own A to Z take", () => {
    assert.deepEqual(voiceLines(ant, "hi", has("animal:ant:hi"))[0].clips, []);
    assert.deepEqual(voiceLines(ant, "hi", has("abc:ant:hi"))[0].clips, ["abc:ant:hi"]);
  });

  it("the board tries the family take before the phone voice", async () => {
    const board = await read("js/abc/board.mjs");
    const loop = board.slice(board.indexOf("for (const line of voiceLines("));
    assert.ok(loop.indexOf("sayFamily(") < loop.indexOf("await speak("));
  });
});

describe("3. Rhymes plays your voice first", () => {
  it("family take, then the site's recording, then the phone voice", () => {
    const withAudio = { id: "chanda-mama", lang: "hi", audio: "audio/rhymes/hi/chanda-mama.mp3" };
    const noAudio = { id: "aloo-kachaloo", lang: "hi" };
    assert.equal(rhymeSource(withAudio, has("rhyme:hi:chanda-mama")), "family");
    assert.equal(rhymeSource(withAudio), "site");
    assert.equal(rhymeSource(noAudio, has("rhyme:hi:aloo-kachaloo")), "family");
    assert.equal(rhymeSource(noAudio), "voice");
    // An English take doesn't stand in for the Hindi rhyme of the same name.
    assert.equal(rhymeSource(noAudio, has("rhyme:en:aloo-kachaloo")), "voice");
  });

  it("every rhyme on the page can be recorded", async () => {
    const [hi, en] = await Promise.all([read("stories/hi.json"), read("stories/en.json")]);
    const list = buildPlaylist(JSON.parse(hi).rhymes, JSON.parse(en).rhymes, "both");
    assert.equal(list.length, 10);
    assert.equal(new Set(list.map(rhymeClipKey)).size, 10);
  });

  it("the page tries the family take before the site's recording", async () => {
    const app = await read("rhymes/js/app.mjs");
    const play = app.slice(app.indexOf("async function play(r)"));
    assert.ok(play.indexOf("playFamily(") < play.indexOf("playRecording(r, lines, my)"));
  });
});

describe("4. only grown-ups can record", () => {
  it("A to Z: the 🎙 button opens on a double tap, and closing stops a take", async () => {
    const [html, script] = await Promise.all([read("index.html"), read("script.js")]);
    assert.match(html, /id="voiceBtn"[^>]*Grown-ups: double tap/);
    assert.match(html, /id="voiceModal"[\s\S]*id="voiceRecordList"/);
    assert.match(script, /doubleTapButton\(voiceBtn, openVoiceModal/);
    assert.doesNotMatch(script, /voiceBtn\.addEventListener\("(click|pointerdown)"/);
    assert.match(script, /closeVoiceModal[\s\S]*board\.closeVoicePanel\(\)/);
    // Letter keys on a keyboard don't play while the panel is open.
    assert.match(script, /voiceModal\.classList\.contains\("is-open"\)\) return true/);
  });

  it("Rhymes: the list is inside the grown-ups panel (⚙ double tap)", async () => {
    const [html, app] = await Promise.all([read("rhymes/index.html"), read("rhymes/js/app.mjs")]);
    const panel = html.slice(html.indexOf('id="grownPanel"'));
    assert.match(panel, /id="rhymeRecordList"/);
    assert.equal((html.match(/rhymeRecordList/g) || []).length, 1);
    assert.match(app, /doubleTapGate\(\$\("grownGate"\), openGrownUps/);
    assert.match(app, /grownClose[\s\S]{0,120}recorder\.stop\(\)/);
    assert.match(app, /visibilitychange[\s\S]{0,160}recorder\.stop\(\)/);
  });
});

describe("4b. one place to record rhymes", () => {
  it("A to Z's 🎵 opens the Rhymes page, so the old popup recorder can't be reached", async () => {
    const script = await read("script.js");
    assert.match(script, /const STORIES_ENABLED = false;/);
    const open = script.slice(script.indexOf("function openStoriesFromGesture()"));
    const toRhymes = open.indexOf('window.location.href = "rhymes/"');
    assert.ok(toRhymes > 0 && toRhymes < open.indexOf("openStoriesModal()"));
    for (const btn of ["storiesBtn", "storiesBarBtn", "storiesSplashBtn"]) {
      assert.match(script, new RegExp(`${btn}\\.addEventListener\\("pointerdown", openStoriesFromGesture\\)`));
    }
    // The popup's other way in (the mini player) shows only while a story plays.
    assert.match(script, /storyMiniExpand\.addEventListener\("click", openStoriesModal\)/);
    assert.match(script, /const shouldShow = storiesModalMinimized && isStorySessionActive\(\);/);
  });
});

describe("5. nothing leaves the phone", () => {
  it("the shared voice code makes no network request", async () => {
    const src = await read("js/family-voice.mjs");
    assert.doesNotMatch(src, /\bfetch\(|XMLHttpRequest|sendBeacon|WebSocket|https?:\/\//);
    assert.match(src, /from "\.\.\/meadow\/js\/voice-store\.mjs"/);
  });

  it("Rhymes keeps its no-outside-requests policy and allows playing a take from the phone", async () => {
    const html = await read("rhymes/index.html");
    assert.match(html, /connect-src 'self';/);
    assert.match(html, /media-src 'self' data: blob:/);
  });
});

describe("6. phones get the new files", () => {
  it("bumps the versions of what changed", async () => {
    const [home, script, board, rhymes, app] = await Promise.all([
      read("index.html"), read("script.js"), read("js/abc/board.mjs"), read("rhymes/index.html"), read("rhymes/js/app.mjs")
    ]);
    assert.ok(+home.match(/script\.js\?v=(\d+)/)[1] >= 15);
    assert.match(home, /family-voice\.css\?v=\d+/);
    assert.ok(+script.match(/board\.mjs\?v=(\d+)/)[1] >= 3);
    assert.ok(+board.match(/letters\.mjs\?v=(\d+)/)[1] >= 2);
    assert.ok(+rhymes.match(/js\/app\.mjs\?v=(\d+)/)[1] >= 3);
    assert.ok(+rhymes.match(/rhymes\.css\?v=(\d+)/)[1] >= 3);
    assert.match(rhymes, /family-voice\.css\?v=\d+/);
    assert.ok(+app.match(/logic\.mjs\?v=(\d+)"/)[1] >= 2);
  });
});
