/*
 * Fixes from the Dec 16, 2026 parent review of toddlerclicks.com:
 *  1. the grown-up gets a line to say, in the sky, and a "play together" card on the first visit,
 *  2. family voices: a 2-minute "Record your voice" run of the 6 lines a child hears most,
 *  3. A to Z and rhymes: feedback behind a hold, a Home button, Hindi and English only,
 *     and no calls to other companies (Google Fonts, the country lookup),
 *  4. no real child's name as the example in the name box,
 *  5. the language is picked on the first visit,
 *  6. "Good night" only in the evening, minutes left for the grown-up, clock waits while locked,
 *  7. the home page promises only what is true,
 *  8. a shorter grown-ups panel, with family voices on their own screen,
 *  9. the trust line and a way to the other games on the Meadow Day start screen.
 */
import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { readFile, readdir, access } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { ANIMALS, PHRASES, HINDI_SPEECH, recordableKeys } from "../meadow/js/data.mjs";
import {
  coplayPrompt,
  tipLanguages,
  starterVoiceKeys,
  STARTER_ANIMALS,
  recordLanguage,
  minutesLeft,
  pausedSession,
  createSession,
  endingFor,
  endingCaption,
  normalizeSettings
} from "../meadow/js/logic.mjs";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const read = (f) => readFile(path.join(root, f), "utf8");
const between = (src, from, to) => src.slice(src.indexOf(from), src.indexOf(to, src.indexOf(from)));

describe("1. a line for the grown-up during play", () => {
  it("has a hiding, found and hungry line for every animal, in Hindi and English", () => {
    for (const a of ANIMALS) {
      for (const moment of ["hiding", "found", "hungry"]) {
        const lines = coplayPrompt(moment, a.id, "both");
        assert.deepEqual(lines.map((l) => l.lang), ["hi", "en"], `${a.id} ${moment}`);
        for (const l of lines) {
          assert.ok(l.text.length > 5 && l.text.length <= 44, `${a.id} ${moment} ${l.lang}: "${l.text}"`);
        }
      }
    }
  });

  it("asks where the hiding animal is, by name", () => {
    assert.deepEqual(coplayPrompt("hiding", "cow", "en"), [{ lang: "en", text: 'Ask: "Where\'s the cow?"' }]);
    assert.equal(coplayPrompt("hiding", "cow", "hi")[0].text, 'Poochho: "Gaay kahan chhupi hai?"');
    assert.equal(coplayPrompt("hiding", "dog", "hi")[0].text, 'Poochho: "Kutta kahan chhupa hai?"');
    assert.match(coplayPrompt("hungry", "monkey", "en")[0].text, /banana/);
    assert.match(coplayPrompt("found", "cow", "en")[0].text, /Moo moo!/);
  });

  it("follows the grown-up's language and has a sunset line", () => {
    assert.deepEqual(tipLanguages("hi"), ["hi"]);
    assert.deepEqual(tipLanguages("en"), ["en"]);
    assert.deepEqual(tipLanguages("both"), ["hi", "en"]);
    assert.equal(coplayPrompt("night", null, "en").length, 1);
    assert.deepEqual(coplayPrompt("hiding", "unicorn", "en"), []);
  });

  it("is on unless a grown-up turns it off", () => {
    assert.equal(normalizeSettings({}).tips, true);
    assert.equal(normalizeSettings({ tips: false }).tips, false);
    assert.equal(normalizeSettings({ tips: "no" }).tips, true);
  });

  it("shows the line in the sky at each moment, where it can't catch a tap", async () => {
    const [html, css, app] = await Promise.all([read("meadow/index.html"), read("meadow/meadow.css"), read("meadow/js/app.mjs")]);
    assert.match(between(html, '<main id="meadow"', "</main>"), /<p id="coplay" class="coplay"/);
    assert.match(between(css, ".coplay {", "}"), /pointer-events: none/);
    assert.match(between(app, "function hideNextAnimal(", "function replay("), /setCoplay\("hiding"/);
    assert.match(between(app, "async function tapSpot(", "function flutter("), /setCoplay\("found"/);
    assert.match(between(app, "function newDiner(", "function foodButton("), /setCoplay\("hungry"/);
    assert.match(between(app, "function goNight(", "function snore("), /setCoplay\("night"/);
    assert.match(between(app, "function setCoplay(", "function setPhase("), /settings\.tips/);
  });

  it("shows the play-together card and language choice on every start, in the chosen language", async () => {
    const [html, app] = await Promise.all([read("meadow/index.html"), read("meadow/js/app.mjs")]);
    const intro = between(html, '<div id="intro"', '<div id="startFriends"');
    assert.doesNotMatch(intro, /hidden/);
    assert.match(intro, /data-lang=/);
    const steps = intro.match(/<li>[\s\S]*?<\/li>/g) || [];
    assert.equal(steps.length, 3);
    for (const li of steps) {
      assert.match(li, /class="i-en"/);
      assert.match(li, /class="i-hi" lang="hi">[^<]*[\u0900-\u097F]/);
    }
    assert.match(intro, /class="lang-pick"/);
    assert.doesNotMatch(app, /introSeen|markIntroSeen/);
    // The card follows the language the grown-up picks.
    assert.match(between(app, "function markLangButtons(", "}\n"), /\$\("intro"\)\.dataset\.lang = settings\.lang/);
  });
});

describe("2. family voices in about 2 minutes", () => {
  it("starts with the 6 lines a child hears most, all recordable and all played", async () => {
    const all = new Set(recordableKeys());
    for (const lang of ["hi", "en"]) {
      const keys = starterVoiceKeys(lang);
      assert.equal(keys.length, 6);
      for (const k of keys) {
        assert.ok(all.has(k), k);
        assert.ok(k.endsWith(":" + lang), k);
      }
    }
    assert.deepEqual(STARTER_ANIMALS, ["cow", "dog", "cat", "monkey"]);
    // Those lines are really spoken in the game.
    const app = await read("meadow/js/app.mjs");
    assert.match(app, /phraseLines\("who"/);
    assert.match(app, /phraseLines\("hungry"/);
    assert.match(app, /rec: `animal:\$\{a\.id\}:\$\{l\}`/);
  });

  it("records in Hindi unless play is English only", () => {
    assert.equal(recordLanguage("en"), "en");
    assert.equal(recordLanguage("hi"), "hi");
    assert.equal(recordLanguage("both"), "hi");
  });

  it("opens from the start screen behind the same 3-second hold", async () => {
    const [html, app] = await Promise.all([read("meadow/index.html"), read("meadow/js/app.mjs")]);
    const start = between(html, '<section id="start"', "</section>");
    assert.match(start, /<button id="voiceGate" class="gate-btn"/);
    assert.match(app, /holdGate\(\$\("voiceGate"\), \(\) => openGuided\(\)\)/);
    // A tap on the gate never starts play by accident.
    assert.match(app, /e\.target\.closest\("\.gate-btn,/);
  });

  it("moves on by itself after each line and plays them back at the end", async () => {
    const app = await read("meadow/js/app.mjs");
    const rec = between(app, "async function guidedRecord(", "async function hearClip(");
    assert.match(rec, /clips\.saveClip\(r\.key, blob\)/);
    assert.match(rec, /guided\.index\+\+/);
    assert.match(app, /\$\("guidedPlayAll"\)\.addEventListener/);
    assert.match(app, /\$\("guidedMore"\)\.addEventListener/);
  });

  it("warns that clearing the browser's data deletes recordings", async () => {
    const html = await read("meadow/index.html");
    assert.match(between(html, '<div id="guided"', "</footer>"), /Clearing this browser's data deletes/);
    assert.match(between(html, '<section id="panelVoices"', "</section>"), /Clearing this browser's data deletes/);
  });
});

// The pages and scripts a visitor's phone loads.
async function servedFiles() {
  const files = ["index.html", "script.js", "about/index.html", "meadow/index.html", "meadow/sw.js", "style.css", "meadow/meadow.css"];
  for (const dir of ["js", "meadow/js", "stories"]) {
    for (const f of await readdir(path.join(root, dir))) {
      if (/\.(m?js|json)$/.test(f)) files.push(`${dir}/${f}`);
    }
  }
  return files;
}

describe("3. nothing leaves the phone", () => {
  it("calls no outside font or country lookup anywhere on the site", async () => {
    for (const f of await servedFiles()) {
      const src = await read(f);
      assert.ok(!/fonts\.googleapis|fonts\.gstatic|ipapi\.co|geolocation/i.test(src), f);
    }
  });

  it("lets the browser refuse requests to other sites", async () => {
    for (const f of ["index.html", "meadow/index.html", "about/index.html"]) {
      const html = await read(f);
      const csp = html.match(/http-equiv="Content-Security-Policy" content="([^"]+)"/);
      assert.ok(csp, `${f} has a content security policy`);
      assert.match(csp[1], /default-src 'self'/);
      const connect = (csp[1].match(/connect-src ([^;]+)/) || [, "'self'"])[1];
      // Only the grown-ups' feedback form may reach another company.
      for (const src of connect.trim().split(/\s+/)) {
        assert.ok(["'self'", "https://formspree.io", "http://127.0.0.1:8787", "http://127.0.0.1:8788"].includes(src), `${f}: ${src}`);
      }
    }
    const meadow = await read("meadow/index.html");
    assert.match(meadow, /connect-src 'self';/);
  });

  it("offers Hindi and English only, and every listed story file exists", async () => {
    const catalog = JSON.parse(await read("stories/catalog.json"));
    assert.deepEqual(Object.keys(catalog.locales).sort(), ["en", "hi"]);
    for (const meta of Object.values(catalog.locales)) await access(path.join(root, meta.file));
    for (const code of Object.values(catalog.languageToLocale)) assert.ok(catalog.locales[code], code);
    assert.equal(catalog.regionToLocale, undefined);
    assert.equal(catalog.languageToLocale.ta, "hi");
  });
});

describe("3. A to Z and rhymes are safe for small fingers", () => {
  it("opens the feedback form only after a 3-second hold", async () => {
    const [html, src] = await Promise.all([read("index.html"), read("script.js")]);
    assert.match(html, /<button id="feedbackBtn"[^>]*aria-label="Grown-ups: press and hold for 3 seconds/);
    assert.ok(!/feedbackBtn\.addEventListener\("click"/.test(src), "no one-tap open");
    assert.match(src, /const FEEDBACK_HOLD_MS = 3000;/);
    assert.match(src, /feedbackBtn\.addEventListener\("pointerdown", beginFeedbackHold\)/);
  });

  it("says the feedback goes through Formspree", async () => {
    const html = await read("index.html");
    assert.match(between(html, '<form id="feedbackForm"', "</form>"), /through Formspree, an outside service/);
  });

  it("has a Home button on the A to Z page", async () => {
    const html = await read("index.html");
    assert.match(between(html, '<nav class="parent-bar"', "</nav>"), /<a id="homeBtn" class="parent-pill[^"]*" href="\.\/" aria-label="Home[^"]*">/);
  });

  it("tells a phone the truth about who reads the story", async () => {
    const en = await read("stories/en.json");
    assert.ok(!/Your computer reads/.test(en));
  });
});

describe("4. no real child's name on the page", () => {
  it("uses no name as the example in any served file", async () => {
    for (const f of await servedFiles()) assert.ok(!/Kashvi/i.test(await read(f)), f);
    const html = await read("meadow/index.html");
    assert.match(html, /<input id="childName"[^>]*placeholder="Your child's first name"/);
  });
});

describe("5. the language, picked on the first visit", () => {
  it("offers three big buttons that save the choice and never start play by themselves", async () => {
    const [html, app] = await Promise.all([read("meadow/index.html"), read("meadow/js/app.mjs")]);
    const pick = between(html, '<div class="lang-pick"', "</div>");
    for (const l of ["hi", "en", "both"]) assert.match(pick, new RegExp(`data-lang="${l}"`));
    assert.match(app, /settings\.lang = b\.dataset\.lang;\s*saveSettings\(\);/);
    assert.match(app, /\.intro-card, \.start-more"\)\) return;/);
  });
});

describe("6. the ending fits the time of day", () => {
  it("says good night only in the evening", () => {
    assert.equal(endingFor(11), "bye");
    assert.equal(endingFor(17), "bye");
    assert.equal(endingFor(18), "night");
    assert.equal(endingFor(23), "night");
    assert.equal(endingFor(3), "night");
    assert.equal(endingFor(5), "bye");
  });

  it("words the ending in the grown-up's language, with the name", () => {
    assert.equal(endingCaption("bye", "", "both"), "Phir milenge · See you soon");
    assert.equal(endingCaption("night", "Munna", "both"), "Shubh ratri, Munna · Good night");
    assert.equal(endingCaption("night", "", "en"), "Good night");
    assert.equal(endingCaption("bye", "Munna", "hi"), "Phir milenge, Munna");
  });

  it("has a daytime bye bye line for the narrator and for family recordings", async () => {
    assert.ok(PHRASES.byebye.hi && PHRASES.byebye.en);
    assert.ok(HINDI_SPEECH.phrase.byebye);
    assert.ok(recordableKeys().includes("phrase:byebye:hi"));
    const app = await read("meadow/js/app.mjs");
    const night = between(app, "function goNight(", "function snore(");
    assert.match(night, /endingFor\(new Date\(\)\.getHours\(\)\)/);
    assert.match(night, /phraseLines\("byebye"/);
  });

  it("counts minutes left, and a pause doesn't use up play time", () => {
    const s = createSession(10, 0);
    assert.equal(minutesLeft(s, 0), 10);
    assert.equal(minutesLeft(s, 60_000 * 2 + 1), 8);
    assert.equal(minutesLeft(s, 60_000 * 20), 0);
    assert.equal(minutesLeft(null, 0), 0);
    assert.equal(pausedSession(s, 5 * 60_000).endsAt, s.endsAt + 5 * 60_000);
    assert.equal(pausedSession(s, 0), s);
  });

  it("pauses the clock while the phone is locked and shows the time left to grown-ups", async () => {
    const [html, app] = await Promise.all([read("meadow/index.html"), read("meadow/js/app.mjs")]);
    const vis = between(app, 'document.addEventListener("visibilitychange"', "});");
    assert.match(vis, /pauseClock\("hidden"\)/);
    assert.match(vis, /resumeClock\("hidden"\)/);
    assert.match(between(app, "function tick(", "function endIfNight("), /document\.hidden/);
    assert.match(between(html, '<div id="parent"', "</fieldset>"), /<p id="timeLeft"/);
    assert.match(between(app, "function openParent(", "function showPanelVoices("), /minutesLeft\(session/);
  });
});

describe("7. the home page promises only what is true", () => {
  it("names the age, says Meadow Day works offline, and shows the parents' page as a button", async () => {
    const [html, css] = await Promise.all([read("index.html"), read("style.css")]);
    const promise = between(html, '<p class="home-promise">', "</p>");
    assert.match(promise, /ages 2 to 3, played together/);
    assert.match(promise, /Meadow Day works offline/);
    assert.ok(!/No ads, no sign-up, works offline/.test(promise));
    assert.match(html, /<a class="splash-about" href="about\/">/);
    const about = between(css, ".splash-about {", "}");
    assert.ok(!/position: absolute/.test(about));
    assert.ok(!/\.splash-about \{ display: none; \}/.test(css));
  });

  it("points parents to a button that exists", async () => {
    const about = await read("about/index.html");
    assert.ok(!/Use the 💬 button in the game/.test(about));
    assert.match(about, /hold the 💬 button for 3 seconds/);
    assert.match(about, /Formspree/);
  });
});

describe("8. a shorter grown-ups panel", () => {
  it("puts language, play time and name first, and family voices on their own screen", async () => {
    const html = await read("meadow/index.html");
    const main = between(html, '<div id="panelMain">', '<section id="panelVoices"');
    const order = ['name="lang"', 'id="minutes"', 'id="childName"', 'id="openVoices"'].map((m) => main.indexOf(m));
    for (const i of order) assert.ok(i > 0);
    assert.deepEqual([...order].sort((a, b) => a - b), order);
    assert.ok(!main.includes('id="voiceList"'), "the 72 lines are not in the short panel");
    assert.match(between(html, '<section id="panelVoices"', "</section>"), /id="voiceList"/);
    assert.match(main, /<details class="field narrator">/);
  });

  it("explains adding to the home screen and keeps Android's prompt behind the hold", async () => {
    const [html, app] = await Promise.all([read("meadow/index.html"), read("meadow/js/app.mjs")]);
    assert.match(between(html, '<section class="field install">', "</section>"), /Add to Home/);
    assert.match(app, /addEventListener\("beforeinstallprompt"/);
    assert.match(between(html, '<div id="parent"', '<div id="guided"'), /id="installBtn"/);
  });
});

describe("9. the Meadow Day start screen says what it is", () => {
  it("shows the trust line and a way to the other games", async () => {
    const html = await read("meadow/index.html");
    const start = between(html, '<section id="start"', "</section>");
    assert.match(start, /No ads, no sign-up\. Recordings stay on this phone\./);
    assert.match(start, /<a id="moreGames" class="start-more" href="\.\.\/">More games<\/a>/);
  });
});
