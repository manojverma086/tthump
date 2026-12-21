// Manoj said "Build all three" (Dec 20) to the team's top ideas; the
// second is hide and seek in Meadow Day. Now and then a Peekaboo round
// names the friend who is hiding ("गाय कहाँ छुपी है?") and its tail peeks
// out beside its hiding place. A tap there pops it out giggling, "धप्पा!".
// The first round of every visit is one, with a different friend in a
// different place from last visit's, so Meadow Day starts a little
// differently each time. Other taps only rustle, as always.
import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

import {
  HIDE_SEEK_KEY,
  HIDE_SEEK_EVERY,
  parseHideSeek,
  hideSeekDue,
  firstSeek,
  whereLines,
  dhappaLines,
  hideSeekPrompt
} from "../meadow/js/hideseek.mjs";
import { ANIMALS, HIDING_SPOTS } from "../meadow/js/data.mjs";
import { coplayPrompt } from "../meadow/js/logic.mjs";

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");
const read = (f) => readFile(path.join(root, f), "utf8");
const between = (s, a, b) => s.slice(s.indexOf(a), s.indexOf(b, s.indexOf(a)));

function seeded(seed) {
  return () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
}

describe("hide and seek: when", () => {
  it("is the first round of every visit, then every third round", () => {
    assert.equal(HIDE_SEEK_EVERY, 3);
    const due = Array.from({ length: 10 }, (_, i) => hideSeekDue(i + 1));
    assert.deepEqual(due, [true, false, false, true, false, false, true, false, false, true]);
    assert.equal(hideSeekDue(0), false);
    assert.equal(hideSeekDue("x"), false);
  });

  it("starts each visit with a different friend in a different place from last visit", () => {
    const rng = seeded(11);
    let saved = null;
    for (let visit = 0; visit < 200; visit++) {
      const pick = firstSeek(saved, HIDING_SPOTS.length, [], rng);
      assert.ok(ANIMALS.some((a) => a.id === pick.animal));
      assert.ok(pick.spot >= 0 && pick.spot < HIDING_SPOTS.length);
      const last = parseHideSeek(saved);
      if (last) {
        assert.notEqual(pick.animal, last.animal, `visit ${visit}: a different friend`);
        assert.notEqual(pick.spot, last.spot, `visit ${visit}: a different place`);
      }
      saved = JSON.stringify(pick);
    }
  });

  it("avoids friends met lately too, and copes with anything stored", () => {
    const pick = firstSeek(null, 5, ["cow", "dog", "cat"], seeded(3));
    assert.ok(!["cow", "dog", "cat"].includes(pick.animal));
    for (const junk of [null, "", "{", "[]", "42", '{"animal":"dragon","spot":99}', '{"spot":-1}']) {
      assert.equal(parseHideSeek(junk), null, String(junk));
      const p = firstSeek(junk, 5, [], seeded(5));
      assert.ok(ANIMALS.some((a) => a.id === p.animal));
    }
    assert.deepEqual(parseHideSeek('{"animal":"hen","spot":2}'), { animal: "hen", spot: 2 });
    assert.equal(firstSeek(null, 1, [], seeded(1)).spot, 0);
    assert.equal(HIDE_SEEK_KEY, "meadowDay.hideSeek");
  });
});

describe("hide and seek: words", () => {
  it("asks for the friend by name, in Hindi with the right ending, and in English", () => {
    assert.deepEqual(whereLines("cow", ["hi", "en"]), [
      { lang: "hi", text: "गाय कहाँ छुपी है?" },
      { lang: "en", text: "Where is the cow hiding?" }
    ]);
    assert.deepEqual(whereLines("dog", ["hi"]), [{ lang: "hi", text: "कुत्ता कहाँ छुपा है?" }]);
    assert.deepEqual(whereLines("hen", ["en"]), [{ lang: "en", text: "Where is the hen hiding?" }]);
    for (const a of ANIMALS) {
      const [hi] = whereLines(a.id, ["hi"]);
      assert.match(hi.text, /^[\u0900-\u097F ]+ कहाँ (छुपी|छुपा) है\?$/, a.id);
    }
    assert.deepEqual(whereLines("dragon", ["hi"]), []);
  });

  it("says धप्पा when the friend is found, never anything about missing", () => {
    assert.deepEqual(dhappaLines(["hi", "en"]), [
      { lang: "hi", text: "धप्पा!" },
      { lang: "en", text: "Peekaboo, found you!" }
    ]);
    for (const l of [...dhappaLines(["hi", "en"]), ...whereLines("cow", ["hi", "en"])]) {
      assert.doesNotMatch(l.text, /wrong|no!|oops|try again|galat|नहीं/i);
    }
  });

  it("gives the grown-up a line about the tail, in Devanagari with the Roman under it, like every tip", () => {
    const both = hideSeekPrompt("cow", "both");
    assert.equal(both.length, 2);
    assert.equal(both[0].lang, "hi");
    assert.equal(both[0].deva, 'पूँछ दिख रही है! पूछो: "गाय कहाँ छुपी है?"');
    assert.equal(both[0].text, 'Poonchh dikh rahi hai! Poochho: "Gaay kahan chhupi hai?"');
    assert.equal(both[1].text, `A tail is peeking out! Ask: "Where's the cow?"`);
    assert.deepEqual(hideSeekPrompt("dog", "en"), [{ lang: "en", text: `A tail is peeking out! Ask: "Where's the dog?"` }]);
    assert.equal(hideSeekPrompt("dog", "hi").length, 1);
    assert.deepEqual(hideSeekPrompt("dragon", "both"), []);
    // The same shape as the other tips.
    assert.deepEqual(Object.keys(coplayPrompt("hiding", "cow", "both")[0]).sort(), Object.keys(both[0]).sort());
  });
});

describe("hide and seek: in the game", () => {
  it("makes each round's choice in hideNextAnimal and keeps the first one on the phone only", async () => {
    const app = await read("meadow/js/app.mjs");
    assert.match(app, /import \{ HIDE_SEEK_KEY, hideSeekDue, firstSeek, whereLines, dhappaLines, hideSeekPrompt \} from "\.\/hideseek\.mjs\?v=1";/);
    const hide = between(app, "function hideNextAnimal(", "function replay(");
    assert.match(hide, /peek\.rounds\+\+;\n    peek\.seek = hideSeekDue\(peek\.rounds\);/);
    assert.match(hide, /if \(peek\.seek\) showTail\(\);/);
    // A friend nobody found yet is still hiding when the child comes back from feeding.
    assert.match(hide, /const carry = peek\.seek && !peek\.revealed && peek\.animal;\n  if \(!carry\) \{/);
    // Every play from the start screen is a new visit.
    assert.match(between(app, "function startPlay(", "show(\"meadow\")"), /peek\.rounds = 0;\n  peek\.seek = false;/);
    // The quiet-time nudge names the friend too.
    assert.match(between(app, "function nudge(", "} else {"), /say\(peek\.seek \? whereLines\(peek\.animal\.id, turnLangs\(\)\) : phraseLines\("who", turnLangs\(\)\)\);/);
    assert.match(hide, /say\(peek\.seek \? whereLines\(peek\.animal\.id, turnLangs\(\)\) : phraseLines\("who", turnLangs\(\)\)\)/);
    const first = between(app, "function firstSeekOfVisit(", "function hideNextAnimal(");
    assert.match(first, /localStorage\.getItem\(HIDE_SEEK_KEY\)/);
    assert.match(first, /localStorage\.setItem\(HIDE_SEEK_KEY, JSON\.stringify\(pick\)\)/);
    assert.doesNotMatch(await read("meadow/js/hideseek.mjs"), /fetch\(|XMLHttpRequest|sendBeacon|https?:\/\//);
  });

  it("pops the friend out giggling with धप्पा, then its usual hello", async () => {
    const app = await read("meadow/js/app.mjs");
    const tap = between(app, "async function tapSpot(", "function liftPlanFor(");
    assert.match(tap, /el\.classList\.remove\("hint", "peeking"\);/);
    assert.match(tap, /const giggle = giggleNotes\(a\.id\);\n    playNotes\(giggle, tapFader\(\)\);\n    lines\.unshift\(\{ pause: Math\.ceil\(notesLength\(giggle\) \* 1000\) \+ 15 \}, \.\.\.dhappaLines\(ls\)\);/, "the giggle, then धप्पा, never on top of each other");
    // A wrong place only rustles, in hide and seek as in every round.
    assert.match(tap, /if \(i !== peek\.spot\) \{\n    replay\(el, "rustle"\);/);
  });

  it("keeps the tail line in the sky after a visitor's or a happening's line", async () => {
    const app = await read("meadow/js/app.mjs");
    assert.match(between(app, "function refreshCoplay(", "$(\"parentClose\")"), /hidingCoplay\(\);/);
    assert.match(between(app, "function hidingCoplay(", "function replay("), /else if \(peek\.seek\) showCoplay\(hideSeekPrompt\(peek\.animal\.id, settings\.lang\)\);/);
    // A visitor walking in doesn't cover the tail line while the friend is still hiding.
    assert.match(between(app, "function visitorArrives(", "visitorEl.addEventListener"), /if \(activeScene === "peek" && peek\.seek && !peek\.revealed\) return;\n  const line = \$\("coplay"\);\n  showCoplay\(visitorPrompt/);
  });

  it("shows only the tail end of the friend, its head hidden, on top of its neighbours and on screen", async () => {
    const css = await read("meadow/meadow.css");
    const peeking = between(css, ".spot.peeking .peeker {", "}");
    assert.match(peeking, /opacity: 1;/);
    assert.match(peeking, /clip-path: inset\(48% 2% 0 56%\);/, "only the bottom right, where every tail is");
    assert.match(peeking, /animation: tail-peek 2\.4s ease-in-out infinite;/);
    assert.match(css, /\.spot\.peeking \{ z-index: 3; \}/, "a tap on the tail is a tap on its own place");
    assert.match(css, /\.spot\.peeking \.peeker \.head \{ visibility: hidden; \}/, "no half a face");
    assert.match(css, /\.spot\.peeking\.peek-left \.peeker \{\n  transform: translate\(-84%, 16%\) scale\(-0\.86, 0\.86\);/, "turned round on the left");
    // The two-miss hint never pulls a peeking tail back behind its hiding place.
    assert.match(css, /\.spot\.hint:not\(\.peeking\) \.peeker \{ opacity: 1;/);
    for (const name of ["tail-peek", "tail-peek-left"]) {
      const kf = between(css, `@keyframes ${name} {`, "\n}");
      assert.ok(kf.length > 20, name);
      assert.doesNotMatch(kf.replace(/transform:/g, ""), /\b(left|top|width|height|margin)\s*:/);
    }
    const app = await read("meadow/js/app.mjs");
    assert.match(between(app, "function showTail(", "function replay("), /if \(r\.width && r\.right \+ r\.width \* TAIL_REACH > window\.innerWidth - 4\) el\.classList\.add\("peek-left"\);/);
    // Every friend's tail is in that corner of its picture (viewBox 0 0 200 200), the hen's round one too.
    const chars = await read("meadow/js/characters.mjs");
    const tails = [...chars.matchAll(/tail: `<(?:path d="M|ellipse cx=")(\d+)(?:" cy=")? ?(\d+)/g)];
    assert.equal(tails.length, 8, "all eight friends");
    for (const m of tails) assert.ok(Number(m[1]) >= 112 && Number(m[2]) >= 96, `a tail starts at ${m[1]},${m[2]}`);
    // The page-wide less-motion rule stops the wag.
    assert.match(css, /@media \(prefers-reduced-motion: reduce\) \{\n  \*, \*::before, \*::after \{ animation-duration: 0\.01ms !important; animation-iteration-count: 1 !important;/);
  });

  it("ships to phones: new file cached, versions bumped together, and the browser check plays it", async () => {
    const [sw, html] = await Promise.all([read("meadow/sw.js"), read("meadow/index.html")]);
    assert.match(sw, /"\.\/js\/hideseek\.mjs\?v=1",/);
    assert.ok(sw.includes('"./meadow.css?v=19"') && html.includes('href="meadow.css?v=19"'));
    assert.ok(sw.includes('"./js/app.mjs?v=30"') && html.includes("js/app.mjs?v=30"));
    const check = await read("tests/browser/page-check.mjs");
    assert.match(check, /the first round should be hide and seek with one tail peeking out/);
    assert.match(check, /async function checkTails/);
    assert.match(check, /a tap on the tail lands on/);
    assert.match(check, /a tap on the tail did not find the friend/);
    assert.match(check, /name: "Meadow small phone", width: 360, height: 640/);
    assert.match(check, /name: "Meadow on its side", width: 640, height: 360/);
  });
});
