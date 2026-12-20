// Livelier Dhol party (Dec 20, 2026, CEO's build-run ticket): each Dhol friend
// says a short, friendly line in Hindi or English when tapped, using the
// phone's own voice, and every few of the child's taps the beat changes to a
// new groove with new lights, a new dance move and a small burst of confetti.
// No score, timer or failure sound; no new clips; nothing new talks to the
// internet; taps stay fast.
import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

import {
  DANCERS, CHING_EVERY, DEFAULT_BEAT_MS, MIN_BEAT_MS, MAX_BEAT_MS, DHOL_MAX_GAIN, MIN_ATTACK, SOFT_WAVES, FILTERS, QUIET_SCALE,
  MAX_CONFETTI, beatHasChing, dhumSound, takSound, chingSound,
  FRIEND_LINES, MAX_LINE_CHARS, LINE_GAP_MS, FRIEND_VOICE_RATE, FRIEND_VOICE_PITCH, FRIEND_VOICE_VOLUME, FRIEND_VOICE_QUIET,
  friendLine, hasHindiVoice, onPhoneVoices, lineLanguage, pickFriendVoice, canSayLine, lineTimeoutMs,
  GROOVES, GROOVE_EVERY, ECHO_SCALE, MAX_ECHO_MS, BURST_CONFETTI, MAX_GROOVE_SECONDS,
  grooveFor, grooveChanged, grooveHasChing, grooveEcho
} from "../dhol/js/logic.mjs";

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");
const read = (f) => readFile(path.join(root, f), "utf8");
const between = (src, from, to) => {
  const a = src.indexOf(from);
  assert.ok(a >= 0, from);
  const b = src.indexOf(to, a + from.length);
  return src.slice(a, b < 0 ? undefined : b);
};

const DEVANAGARI = /[\u0900-\u097F]/;

describe("Dhol friends talk", () => {
  it("every dancer has three lines, each in Hindi and English", () => {
    assert.deepEqual(Object.keys(FRIEND_LINES).sort(), [...DANCERS].sort());
    for (const id of DANCERS) {
      assert.equal(FRIEND_LINES[id].length, 3, id);
      for (const l of FRIEND_LINES[id]) {
        assert.match(l.hi, DEVANAGARI, `${id} Hindi is in Devanagari`);
        assert.doesNotMatch(l.en, DEVANAGARI, `${id} English is in English`);
        assert.ok(l.hi.length <= MAX_LINE_CHARS && l.en.length <= MAX_LINE_CHARS, `${id}: ${l.en}`);
      }
    }
    assert.ok(MAX_LINE_CHARS <= 32);
  });

  it("lines are friendly: no names, no failure words, no asks to leave the game", () => {
    const all = Object.values(FRIEND_LINES).flat().flatMap((l) => [l.hi, l.en]).join(" | ");
    assert.doesNotMatch(all, /wrong|try again|no!|bad|sorry|score|hurry|quick|buy|download|youtube|kashvi/i);
    assert.doesNotMatch(all, /गलत|फिर से कोशिश|जल्दी|बुरा/);
  });

  it("each friend goes round its own lines, tap after tap", () => {
    assert.equal(friendLine("cow", 0), FRIEND_LINES.cow[0]);
    assert.equal(friendLine("cow", 1), FRIEND_LINES.cow[1]);
    assert.equal(friendLine("cow", 3), FRIEND_LINES.cow[0]);
    assert.equal(friendLine("cow", -2), FRIEND_LINES.cow[0]);
    assert.equal(friendLine("dragon", 0), null);
  });

  it("takes turns: Hindi, then English", () => {
    assert.deepEqual([0, 1, 2, 3].map((t) => lineLanguage(t)), ["hi", "en", "hi", "en"]);
  });

  it("a phone with no Hindi voice says every line in English", () => {
    const enOnly = [{ lang: "en-US", name: "A" }, { lang: "en-GB", name: "B" }, { lang: "hi-IN", name: "Google online", localService: false }];
    assert.equal(hasHindiVoice(enOnly), false);
    assert.deepEqual([0, 1, 2].map((t) => lineLanguage(t, hasHindiVoice(enOnly))), ["en", "en", "en"]);
    assert.equal(hasHindiVoice([{ lang: "hi_IN" }]), true);
    assert.equal(hasHindiVoice([]), false, "no voices yet: no Hindi line");
  });

  it("picks a Hindi voice for Hindi and Indian English first for English, on-phone voices first", () => {
    const voices = [
      { lang: "en-US", name: "US", localService: true },
      { lang: "en-IN", name: "IN online", localService: false },
      { lang: "en-IN", name: "IN", localService: true },
      { lang: "hi-IN", name: "Hindi online", localService: false },
      { lang: "hi-IN", name: "Hindi", localService: true }
    ];
    assert.equal(pickFriendVoice(voices, "hi").name, "Hindi");
    assert.equal(pickFriendVoice(voices, "en").name, "IN");
    assert.equal(pickFriendVoice([{ lang: "en-GB", name: "GB" }], "en").name, "GB");
    assert.equal(pickFriendVoice([{ lang: "en-US", name: "US" }], "hi"), null);
    assert.equal(pickFriendVoice([], "en"), null);
  });

  it("never uses an online voice, so the words stay on the phone", () => {
    const online = [
      { lang: "hi-IN", name: "Google हिन्दी", localService: false },
      { lang: "en-IN", name: "Online (Natural)", localService: false }
    ];
    assert.equal(pickFriendVoice(online, "hi"), null);
    assert.equal(pickFriendVoice(online, "en"), null);
    assert.equal(hasHindiVoice(online), false);
    assert.deepEqual(onPhoneVoices([...online, { lang: "en-US", name: "Local" }]).map((v) => v.name), ["Local"]);
  });

  it("one friend at a time, with a short breath between lines", () => {
    assert.equal(canSayLine(true, 0, 5000), false);
    assert.equal(canSayLine(false, 0, 5000), true);
    assert.equal(canSayLine(false, 1000, 1000 + LINE_GAP_MS - 1), false);
    assert.equal(canSayLine(false, 1000, 1000 + LINE_GAP_MS), true);
    assert.ok(LINE_GAP_MS >= 500 && LINE_GAP_MS <= 2000);
  });

  it("never waits forever on a phone that doesn't say a line ended", () => {
    assert.ok(lineTimeoutMs("Moo! Let's dance!") < 4000);
    assert.ok(lineTimeoutMs("") >= 1000);
  });

  it("talks gently, and more softly when 'Quieter dhol' is on", () => {
    assert.ok(FRIEND_VOICE_RATE >= 0.8 && FRIEND_VOICE_RATE <= 1);
    assert.ok(FRIEND_VOICE_PITCH >= 1 && FRIEND_VOICE_PITCH <= 1.3);
    assert.ok(FRIEND_VOICE_VOLUME <= 1);
    assert.equal(FRIEND_VOICE_QUIET, FRIEND_VOICE_VOLUME * QUIET_SCALE);
  });
});

describe("the beat keeps changing", () => {
  it("changes groove every few of the child's taps, and comes back round", () => {
    assert.ok(GROOVE_EVERY >= 4 && GROOVE_EVERY <= 12);
    assert.ok(GROOVES.length >= 3);
    assert.equal(new Set(GROOVES.map((g) => g.id)).size, GROOVES.length);
    assert.equal(grooveFor(0), 0);
    assert.equal(grooveFor(GROOVE_EVERY - 1), 0);
    assert.equal(grooveFor(GROOVE_EVERY), 1);
    assert.equal(grooveFor(GROOVE_EVERY * 2), 2);
    assert.equal(grooveFor(GROOVE_EVERY * GROOVES.length), 0);
    const changes = Array.from({ length: GROOVE_EVERY * 3 + 1 }, (_, i) => i).filter(grooveChanged);
    assert.deepEqual(changes, [GROOVE_EVERY, GROOVE_EVERY * 2, GROOVE_EVERY * 3]);
    assert.equal(grooveChanged(0), false);
  });

  it("the first groove is the party as it was before", () => {
    assert.equal(GROOVES[0].echo, null);
    assert.deepEqual(grooveEcho(0, "dhum"), []);
    for (let n = 0; n <= 16; n++) assert.equal(grooveHasChing(0, n), beatHasChing(n), `beat ${n}`);
    assert.equal(GROOVES[0].ching, CHING_EVERY);
  });

  it("each later groove sounds different", () => {
    const sounds = GROOVES.slice(1).map((_, i) => JSON.stringify([grooveEcho(i + 1, "dhum"), [1, 2, 3, 4].map((n) => grooveHasChing(i + 1, n))]));
    assert.equal(new Set(sounds).size, sounds.length);
    for (let g = 1; g < GROOVES.length; g++) assert.ok(grooveEcho(g, "dhum").length > 0, GROOVES[g].id);
  });

  it("an echo hit is softer than the child's own beat, and lands between taps", () => {
    const peak = (parts) => Math.max(...parts.map((p) => p.gain));
    for (let g = 1; g < GROOVES.length; g++) {
      for (const side of ["dhum", "tak", "ching"]) {
        for (const tempo of [MIN_BEAT_MS, DEFAULT_BEAT_MS, MAX_BEAT_MS]) {
          const echo = grooveEcho(g, side, tempo);
          // Never louder than a little over half of the dhol's own beat.
          assert.ok(peak(echo) <= peak(dhumSound()) * ECHO_SCALE + 0.002, `${GROOVES[g].id} ${side}`);
          if (side === "dhum" && GROOVES[g].echo === "same") assert.ok(peak(echo) < peak(dhumSound()));
          if (side === "tak" && GROOVES[g].echo !== "ching") assert.ok(peak(echo) < peak(takSound()));
          for (const p of echo) {
            assert.ok(p.start * 1000 >= Math.min(tempo / 2, MAX_ECHO_MS) - 1, "after the beat");
            assert.ok(p.start * 1000 <= MAX_ECHO_MS + 6, "before a fast next tap would be long gone");
            assert.ok(p.start + p.dur <= MAX_GROOVE_SECONDS, "short");
            assert.ok(p.gain > 0 && p.gain <= DHOL_MAX_GAIN && p.attack >= MIN_ATTACK);
            if (p.kind === "tone") assert.ok(SOFT_WAVES.includes(p.wave));
            else assert.ok(FILTERS.includes(p.filter));
          }
        }
      }
    }
  });

  it("'Quieter dhol' makes the echo quieter too", () => {
    const loud = grooveEcho(1, "dhum", 600);
    const soft = grooveEcho(1, "dhum", 600, true);
    loud.forEach((p, i) => assert.ok(Math.abs(soft[i].gain - p.gain * QUIET_SCALE) < 0.003));
  });

  it("the burst is small: fewer pieces than the drum-roll confetti", () => {
    assert.ok(BURST_CONFETTI > 0 && BURST_CONFETTI < MAX_CONFETTI);
  });

  it("each groove has its own light colour", () => {
    assert.equal(new Set(GROOVES.map((g) => g.hue)).size, GROOVES.length);
  });
});

describe("the Dhol page wires it up", () => {
  it("a friend's tap does its move and boop first, then says its line", async () => {
    const app = await read("dhol/js/app.mjs");
    const tap = between(app, 'd.addEventListener("pointerdown"', "});");
    const order = ["tapMove(d)", "playParts(notesToParts(tapNotes(id)))", "sayLine(id)"].map((s) => tap.indexOf(s));
    assert.ok(order.every((i) => i >= 0), "move, boop, line");
    assert.deepEqual([...order].sort((a, b) => a - b), order);
  });

  it("uses only the phone's own voice: no clips, no fetches, no outside addresses", async () => {
    const app = await read("dhol/js/app.mjs");
    assert.match(app, /new SpeechSynthesisUtterance\(text\)/);
    assert.ok(!/fetch\(|new Audio\(|\.mp3|https?:\/\/|XMLHttpRequest|sendBeacon|WebSocket/.test(app));
    const html = await read("dhol/index.html");
    assert.match(html, /connect-src 'self';/);
  });

  it("never talks over itself, and goes quiet when the grown-ups panel opens or the phone is put away", async () => {
    const app = await read("dhol/js/app.mjs");
    const say = between(app, "function sayLine(", "\n}\n");
    assert.match(say, /canSayLine\(talking \|\| synth\.speaking \|\| synth\.pending, lastLineEndedAt, Date\.now\(\)\)/);
    assert.match(say, /setTimeout\(end, lineTimeoutMs\(text\)\)/);
    assert.match(say, /if \(currentLine === u\) lineDone\(\)/, "a late 'ended' can't end the next line");
    assert.match(between(app, "function stopAll(", "\n}\n"), /hush\(\)/);
    assert.match(between(app, 'document.addEventListener("visibilitychange"', "});"), /stopAll\(\)/);
    assert.match(between(app, "function sayLine(", "\n}\n"), /settings\.quiet \? FRIEND_VOICE_QUIET : FRIEND_VOICE_VOLUME/);
  });

  it("speaks only with a voice on the phone, never letting the browser pick one", async () => {
    const app = await read("dhol/js/app.mjs");
    const say = between(app, "function sayLine(", "\n}\n");
    assert.match(say, /const v = pickFriendVoice\(voices, lang\);\s*if \(!v\) return;/);
    assert.match(say, /u\.voice = v;\s*u\.lang = v\.lang;/);
    assert.doesNotMatch(say, /"hi-IN"|"en-IN"/);
    const unlock = between(app, "function unlockSpeech(", "\n}\n");
    assert.match(unlock, /onPhoneVoices\(voices\)\[0\]/);
    assert.match(unlock, /u\.volume = 0;/);
  });

  it("the grown-up's Play tap lets an iPhone talk", async () => {
    const app = await read("dhol/js/app.mjs");
    assert.match(between(app, '$("playBtn").addEventListener("click"', "});"), /unlockSpeech\(\)/);
  });

  it("only the child's own taps change the groove, not the welcome tune", async () => {
    const app = await read("dhol/js/app.mjs");
    assert.match(between(app, "function welcome(", "\n}\n"), /child: false/);
    const beat = between(app, "function beat(", "\n}\n");
    assert.match(beat, /if \(child\) \{\s*childBeats\+\+;\s*if \(grooveChanged\(childBeats\)\)/);
    assert.match(beat, /if \(child\) playParts\(grooveEcho\(groove, side, beatTempo\(beats\), settings\.quiet\)\)/);
    assert.match(beat, /if \(burst\) requestAnimationFrame\(\(\) => setTimeout\(grooveBurst, 0\)\)/, "burst after the tap's frame");
  });

  it("the burst is skipped for phones set to less motion, and nothing flashes", async () => {
    const app = await read("dhol/js/app.mjs");
    const burst = between(app, "function grooveBurst(", "\n}\n");
    assert.match(burst, /if \(lessMotion\(\)\) return;/);
    assert.ok(burst.indexOf("lessMotion()") < burst.indexOf("confetti(BURST_CONFETTI)"));
    assert.match(app, /matchMedia\?\.\("\(prefers-reduced-motion: reduce\)"\)/);
    const css = await read("dhol/dhol.css");
    const reduced = between(css, "@media (prefers-reduced-motion: reduce)", "\n}");
    assert.match(reduced, /\.lights \{ transition: none; \}/);
    assert.match(reduced, /\.party \.dancer \.ch/);
    // Groove lights change colour slowly, never in steps or blinks.
    for (let g = 1; g < GROOVES.length; g++) {
      assert.match(css, new RegExp(`\\.party\\.groove-${g} \\.lights \\{ filter: hue-rotate\\(${GROOVES[g].hue}deg\\); \\}`));
    }
    assert.match(css, /\.lights \{ transition: filter 0\.6s ease; \}/);
  });

  it("each groove has its own dance move", async () => {
    const css = await read("dhol/dhol.css");
    for (const [g, move] of [[1, "hop-l"], [2, "bhangra-l"], [3, "bounce"]]) {
      assert.match(css, new RegExp(`\\.party\\.groove-${g}\\.is-dancing\\.step-l \\.dancer:nth-child\\(n\\) \\.ch[^{]*\\{ animation-name: ${move}; \\}`));
    }
    for (const k of ["bhangra-l", "bhangra-r", "bounce", "bounce-b"]) assert.match(css, new RegExp(`@keyframes ${k} \\{`));
  });

  it("tells grown-ups about the talking friends and the changing beat, in English and Hindi", async () => {
    const html = await read("dhol/index.html");
    assert.match(html, /Every few taps the beat changes/);
    assert.match(html, /says a little line in Hindi or English/);
    assert.match(html, /only in the phone's own built-in voice/);
    assert.match(html, /ताल बदलती है/);
    assert.ok(!/score|timer|countdown|wrong|try again/i.test(html));
  });

  it("loads the new files, not old cached copies", async () => {
    const html = await read("dhol/index.html");
    assert.match(html, /dhol\.css\?v=6/);
    assert.match(html, /js\/app\.mjs\?v=5/);
    assert.match(await read("dhol/js/app.mjs"), /from "\.\/logic\.mjs\?v=2"/);
  });

  it("keeps out of the home page and Meadow files", async () => {
    const app = await read("dhol/js/app.mjs");
    // Dhol still only borrows these Meadow modules, as before.
    const imports = [...app.matchAll(/from "(\.\.\/\.\.\/meadow\/[^"]+)"/g)].map((m) => m[1].replace(/\?v=\d+/, ""));
    assert.deepEqual(imports.sort(), ["../../meadow/js/characters.mjs", "../../meadow/js/gate.mjs", "../../meadow/js/sounds.mjs"]);
  });
});

describe("taps stay fast", () => {
  it("the browser check taps past two groove changes and every friend", async () => {
    const src = await read("tests/browser/page-check.mjs");
    const dhol = between(src, 'name: "Dhol"', "\n  }\n");
    const taps = [...dhol.matchAll(/tapAll\(page, "#(dhol|manjira)", (\d+)/g)].reduce((n, m) => n + +m[2], 0);
    assert.ok(taps >= GROOVE_EVERY * 2, `${taps} dhol and manjira taps`);
    assert.match(dhol, /tapAll\(page, "#dancers \.dancer", 8,/);
  });

  it("a groove change does no layout work in the tap itself", async () => {
    const app = await read("dhol/js/app.mjs");
    // The burst (happy faces and confetti) runs after the frame; only these run in the tap.
    assert.doesNotMatch(between(app, "function beat(", "\n}\n"), /grooveBurst\(\)|confetti\(/);
    for (const name of ["function setGroove(", "function sayLine("]) {
      assert.doesNotMatch(between(app, name, "\n}\n"), /offsetWidth|getBoundingClientRect|innerHTML\s*=/, name);
    }
  });
});
