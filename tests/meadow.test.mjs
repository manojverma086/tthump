import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { access, readFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import {
  ANIMALS,
  ANIMAL_SAYS,
  FOODS,
  HIDING_SPOTS,
  PHRASES,
  HINDI_SPEECH,
  foodById,
  recordableKeys
} from "../meadow/js/data.mjs";
import {
  normalizeSettings,
  languageSequence,
  turnLanguages,
  speechText,
  fillName,
  phraseText,
  pickSpot,
  pickAnimal,
  foodChoices,
  isRightFood,
  isNearTarget,
  createSession,
  sessionPhase,
  doubleTapStep,
  DOUBLE_TAP_MS,
  shuffle,
  voiceScore,
  rankVoices,
  chooseVoice,
  narratorClipUrl,
  settleWithin,
  stillBusy,
  cheerThenNext,
  CHEER_MIN_MS,
  CHEER_MAX_MS,
  FED_CHEER_MS,
  TURN_MAX_MS,
  NARRATOR_RATE,
  NARRATOR_PITCH
} from "../meadow/js/logic.mjs";
import { CHARACTER_IDS, characterSVG, TAP_MOVES, TAP_MOVE_MS, tapMoveFor } from "../meadow/js/characters.mjs";
import {
  ANIMAL_VOICES,
  MAX_GAIN,
  MIN_ATTACK,
  SOFT_WAVES,
  MIN_FREQ,
  MAX_FREQ,
  tapNotes,
  giggleNotes,
  notesLength,
  ANIMAL_CALLS,
  CALL_MOODS,
  CALL_MIN_FREQ,
  CALL_MAX_FREQ,
  MAX_CUTOFF,
  MAX_CALL_SECONDS,
  CALL_LEVEL,
  CLIP_MOODS,
  callNotes,
  callLength
} from "../meadow/js/sounds.mjs";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

/** Deterministic pseudo-random numbers for repeatable tests. */
function seeded(seed = 1) {
  let s = seed;
  return () => {
    s = (s * 1103515245 + 12345) % 2147483648;
    return s / 2147483648;
  };
}

describe("meadow content", () => {
  it("has the 8 everyday animals from the plan", () => {
    assert.deepEqual(
      ANIMALS.map((a) => a.id),
      ["cow", "dog", "cat", "crow", "parrot", "monkey", "elephant", "hen"]
    );
  });

  it("gives every animal a Hindi name, English name, call and a real food", () => {
    for (const a of ANIMALS) {
      assert.ok(a.hi && a.en && a.call && a.emoji, a.id);
      assert.ok(foodById[a.food], `${a.id} eats unknown food ${a.food}`);
    }
  });

  it("uses each food for exactly one animal", () => {
    const eaten = ANIMALS.map((a) => a.food).sort();
    assert.deepEqual(eaten, FOODS.map((f) => f.id).sort());
  });

  it("has 5 hiding spots", () => {
    assert.equal(HIDING_SPOTS.length, 5);
  });

  it("only points at bundled animal sounds that exist", async () => {
    for (const a of ANIMALS.filter((x) => x.sound)) {
      await access(path.join(root, "meadow", a.sound));
    }
  });

  it("has every phrase in Hindi and English", () => {
    for (const [key, p] of Object.entries(PHRASES)) {
      assert.ok(p.hi && p.en, key);
    }
  });

  it("gives every animal a short narrator line in Hindi and English", () => {
    for (const a of ANIMALS) {
      const line = ANIMAL_SAYS[a.id];
      assert.ok(line && line.hi && line.en, a.id);
      assert.ok(line.hi.toLowerCase().includes(a.hi.toLowerCase()), `${a.id} Hindi line names the animal`);
      assert.ok(line.en.toLowerCase().includes(a.en.toLowerCase()), `${a.id} English line names the animal`);
      for (const text of [line.hi, line.en]) {
        assert.ok(text.split(/\s+/).length <= 7, `${a.id}: "${text}" is short enough for a 2-year-old`);
        assert.ok(!/\{name\}/.test(text), a.id);
      }
    }
    assert.deepEqual(Object.keys(ANIMAL_SAYS).sort(), ANIMALS.map((a) => a.id).sort());
  });

  it("lists unique recordable keys", () => {
    const keys = recordableKeys();
    assert.equal(new Set(keys).size, keys.length);
    assert.ok(keys.includes("animal:cow:hi"));
    assert.ok(keys.includes("call:cow"));
    assert.ok(keys.includes("says:cow:hi") && keys.includes("says:hen:en"));
    assert.ok(keys.includes("phrase:praise:en"));
  });
});

describe("settings", () => {
  it("defaults to both languages and 10 minutes", () => {
    assert.deepEqual(normalizeSettings(null), { childName: "", lang: "both", minutes: 10, voiceHi: "", voiceEn: "", tips: true });
  });

  it("rejects unknown values and trims the name", () => {
    assert.deepEqual(
      normalizeSettings({ childName: "  Munna <b> ", lang: "fr", minutes: 999 }),
      { childName: "Munna b", lang: "both", minutes: 10, voiceHi: "", voiceEn: "", tips: true }
    );
  });

  it("caps the name length", () => {
    assert.equal(normalizeSettings({ childName: "x".repeat(50) }).childName.length, 24);
  });

  it("keeps valid choices", () => {
    assert.deepEqual(normalizeSettings({ childName: "Munna", lang: "hi", minutes: "20" }), {
      childName: "Munna",
      lang: "hi",
      minutes: 20,
      voiceHi: "",
      voiceEn: "",
      tips: true
    });
  });

  it("keeps a chosen narrator voice, capped and cleaned", () => {
    const s = normalizeSettings({ voiceHi: "com.apple.voice.Lekha", voiceEn: 42 });
    assert.equal(s.voiceHi, "com.apple.voice.Lekha");
    assert.equal(s.voiceEn, "");
    assert.equal(normalizeSettings({ voiceEn: "x".repeat(500) }).voiceEn.length, 200);
  });
});

describe("narrator voice", () => {
  const voices = [
    { name: "Rishi", lang: "en-IN", voiceURI: "rishi" },
    { name: "Zarvox", lang: "en-US", voiceURI: "zarvox" },
    { name: "Lekha", lang: "hi-IN", voiceURI: "lekha" },
    { name: "Google हिन्दी", lang: "hi-IN", voiceURI: "google-hi" },
    { name: "Samantha", lang: "en-US", voiceURI: "samantha" },
    { name: "Thomas", lang: "fr-FR", voiceURI: "thomas" }
  ];

  it("puts real Hindi voices first, with Indian English as a fallback", () => {
    const ranked = rankVoices(voices, "hi").map((v) => v.voiceURI);
    assert.deepEqual(ranked, ["google-hi", "lekha", "rishi"]);
  });

  it("prefers a warm English voice and drops novelty or other-language voices", () => {
    const ranked = rankVoices(voices, "en").map((v) => v.voiceURI);
    // Rishi (iPhone's Indian English) is a deep voice: still offered, not the default.
    assert.equal(ranked[0], "samantha");
    assert.ok(ranked.includes("rishi"));
    assert.ok(!ranked.includes("zarvox"));
    assert.ok(!ranked.includes("thomas"));
    assert.equal(voiceScore({ name: "Bubbles", lang: "en-US" }, "en"), -1);
  });

  it("uses the grown-up's pick when the phone still has it", () => {
    assert.equal(chooseVoice(voices, "en", "samantha").name, "Samantha");
    assert.equal(chooseVoice(voices, "en", "rishi").name, "Rishi");
    assert.equal(chooseVoice(voices, "en", "gone-voice").name, "Samantha");
    assert.equal(chooseVoice([], "hi", ""), null);
  });

  it("picks a warm Indian English voice first when the phone has one", () => {
    const android = [...voices, { name: "Google English (India)", lang: "en-IN", voiceURI: "google-en-in" }];
    assert.equal(rankVoices(android, "en")[0].voiceURI, "google-en-in");
  });

  it("prefers a phone's better-quality download of the same voice", () => {
    const iphone = [...voices, { name: "Lekha (Enhanced)", lang: "hi-IN", voiceURI: "lekha-enhanced" }];
    assert.equal(rankVoices(iphone.filter((v) => v.voiceURI !== "google-hi"), "hi")[0].voiceURI, "lekha-enhanced");
  });

  it("speaks at the voice's own pitch, a little slower than normal", () => {
    // A raised pitch makes phone voices sound thin and robotic.
    assert.equal(NARRATOR_PITCH, 1);
    assert.ok(NARRATOR_RATE >= 0.8 && NARRATOR_RATE < 1);
  });

  it("only plays shipped narrator clips from its own folder", () => {
    const manifest = {
      "animal:cow:hi": "cow-hi.mp3",
      "animal:cow:en": "../../secret.mp3",
      "phrase:who:en": "https://example.com/x.mp3",
      "phrase:who:hi": 5
    };
    assert.equal(narratorClipUrl(manifest, "animal:cow:hi"), "audio/narrator/cow-hi.mp3");
    assert.equal(narratorClipUrl(manifest, "animal:cow:en"), null);
    assert.equal(narratorClipUrl(manifest, "phrase:who:en"), null);
    assert.equal(narratorClipUrl(manifest, "phrase:who:hi"), null);
    assert.equal(narratorClipUrl(null, "animal:cow:hi"), null);
  });

  it("ships a valid narrator manifest", async () => {
    const raw = await readFile(path.join(root, "meadow/audio/narrator/manifest.json"), "utf8");
    const manifest = JSON.parse(raw);
    for (const [key, file] of Object.entries(manifest)) {
      const url = narratorClipUrl(manifest, key);
      assert.ok(url, `bad file name for ${key}`);
      await access(path.join(root, "meadow", url));
      assert.ok(file);
    }
  });
});

describe("animated characters", () => {
  it("draws every animal in the game", () => {
    for (const a of ANIMALS) assert.ok(CHARACTER_IDS.includes(a.id), a.id);
    assert.equal(characterSVG("dragon"), "");
  });

  it("gives each character the parts its moves need", () => {
    for (const id of CHARACTER_IDS) {
      const svg = characterSVG(id);
      for (const part of ["bob", "tail", "body", "head", "eyes", "eyes-happy", "eyes-sleep", "m-closed", "m-open"]) {
        assert.ok(new RegExp(`class="${part}[ "]`).test(svg), `${id} is missing ${part}`);
      }
      assert.ok(svg.startsWith("<svg") && svg.trim().endsWith("</svg>"), id);
      assert.ok(!/<script|<foreignObject|href=|url\(/i.test(svg), `${id} must be plain shapes`);
    }
    assert.ok(/class="trunk /.test(characterSVG("elephant")));
  });
});

describe("animal moves", () => {
  const cssFile = () => readFile(path.join(root, "meadow/characters.css"), "utf8");

  it("takes turns: first, second, third and fourth tap, then round again", () => {
    assert.deepEqual([1, 2, 3, 4, 5].map(tapMoveFor), ["is-tap1", "is-tap2", "is-tap3", "is-tap4", "is-tap1"]);
    assert.equal(tapMoveFor(0), "is-tap1");
    assert.equal(tapMoveFor("x"), "is-tap1");
  });

  it("gives every animal its own blink, first-tap and second-tap move", async () => {
    const css = await cssFile();
    for (const id of CHARACTER_IDS) {
      assert.ok(new RegExp(`\\.ch-${id} \\.eyes\\s*\\{[^}]*animation:`).test(css), `${id} blink`);
      for (const move of TAP_MOVES) {
        assert.ok(css.includes(`.${move} .ch-${id} `), `${id} ${move}`);
      }
    }
  });

  it("finishes every tap move in under a second", async () => {
    const css = await cssFile();
    const rules = css.match(/\.is-tap[1-4][^{]*\{[^}]*\}/g) || [];
    assert.ok(rules.length >= CHARACTER_IDS.length * TAP_MOVES.length);
    for (const rule of rules) {
      const anim = rule.match(/animation:\s*([^;}]+)/);
      assert.ok(anim, rule);
      if (/^none\b/.test(anim[1].trim())) continue; // the reduced-motion block keeps a move still
      const [, secs] = anim[1].match(/([\d.]+)s/);
      const parts = anim[1].trim().split(/\s+/);
      const count = Number(parts.find((p) => /^\d+$/.test(p)) || 1);
      assert.ok(Number(secs) * count * 1000 <= TAP_MOVE_MS, `${rule.split("{")[0].trim()} lasts ${Number(secs) * count}s`);
    }
  });

  it("starts a move on the touch itself, not after a sound loads", async () => {
    const app = await readFile(path.join(root, "meadow/js/app.mjs"), "utf8");
    assert.match(app, /tapMove\(peeker, \{ first: true \}\)/);
    assert.match(app, /dinerEl\.addEventListener\("pointerdown"[\s\S]{0,200}tapMove\(dinerEl\)/);
  });
});

describe("soft animal sounds", () => {
  const all = () => ANIMALS.flatMap((a) => [...tapNotes(a.id), ...giggleNotes(a.id)].map((n) => ({ id: a.id, ...n })));

  it("gives every animal its own tap sound and giggle", () => {
    assert.deepEqual(Object.keys(ANIMAL_VOICES).sort(), ANIMALS.map((a) => a.id).sort());
    const taps = new Set(ANIMALS.map((a) => tapNotes(a.id)[0].freq));
    assert.equal(taps.size, ANIMALS.length, "each animal sounds a little different");
    for (const a of ANIMALS) {
      assert.ok(tapNotes(a.id).length >= 1, a.id);
      assert.ok(giggleNotes(a.id).length >= 3, a.id);
    }
  });

  it("keeps every note quiet, soft-edged and in a friendly pitch range", () => {
    for (const n of all()) {
      assert.ok(n.gain > 0 && n.gain <= MAX_GAIN, `${n.id} gain ${n.gain}`);
      assert.ok(n.attack >= MIN_ATTACK, `${n.id} fades in, no click`);
      assert.ok(SOFT_WAVES.includes(n.wave), `${n.id} uses a soft wave`);
      for (const f of [n.freq, n.to]) assert.ok(f >= MIN_FREQ && f <= MAX_FREQ, `${n.id} pitch ${f}`);
      assert.ok(n.dur > n.attack && n.start >= 0, n.id);
    }
  });

  it("keeps sounds short: a tap under a quarter second, a giggle under half a second", () => {
    for (const a of ANIMALS) {
      assert.ok(notesLength(tapNotes(a.id)) <= 0.25, a.id);
      assert.ok(notesLength(giggleNotes(a.id)) <= 0.5, a.id);
    }
  });

  it("makes every sound in code, with no files or network", async () => {
    const src = await readFile(path.join(root, "meadow/js/sounds.mjs"), "utf8");
    assert.ok(!/fetch\(|XMLHttpRequest|sendBeacon|WebSocket|https?:|\.mp3|\.wav/.test(src));
    const app = await readFile(path.join(root, "meadow/js/app.mjs"), "utf8");
    assert.match(app, /tapSound\(feed\.animal\.id, tapMove\(dinerEl\)\)/);
  });
});

describe("each animal's own voice and moods", () => {
  const every = () =>
    ANIMALS.flatMap((a) => CALL_MOODS.flatMap((mood) => callNotes(a.id, mood).map((s) => ({ id: a.id, mood, ...s }))));

  it("gives every animal a call in every mood", () => {
    assert.deepEqual(Object.keys(ANIMAL_CALLS).sort(), ANIMALS.map((a) => a.id).sort());
    for (const a of ANIMALS) {
      for (const mood of CALL_MOODS) assert.ok(callNotes(a.id, mood).length >= 1, `${a.id} ${mood}`);
    }
  });

  it("makes each animal sound different from the others", () => {
    const shapes = new Set(ANIMALS.map((a) => JSON.stringify(callNotes(a.id).map((s) => [s.start, s.dur, s.wave, s.pitch]))));
    assert.equal(shapes.size, ANIMALS.length);
  });

  it("keeps calls quiet, click-free, rounded off and in a friendly range", () => {
    for (const s of every()) {
      const tag = `${s.id} ${s.mood}`;
      assert.ok(s.gain > 0 && s.gain <= MAX_GAIN, `${tag} gain ${s.gain}`);
      assert.ok(s.attack >= MIN_ATTACK && s.attack < s.dur, `${tag} fades in`);
      assert.ok(s.start >= 0, tag);
      if (s.noise) {
        assert.ok(s.cutoff && s.gain <= 0.06, `${tag} breath stays soft and filtered`);
      } else {
        assert.ok([...SOFT_WAVES, "sawtooth"].includes(s.wave), `${tag} wave ${s.wave}`);
        if (!SOFT_WAVES.includes(s.wave)) assert.ok(s.cutoff, `${tag}: a sawtooth must be filtered`);
        for (const [t, f] of s.pitch) {
          assert.ok(t >= 0 && t <= 1, tag);
          assert.ok(f >= CALL_MIN_FREQ && f <= CALL_MAX_FREQ, `${tag} pitch ${f}`);
        }
      }
      for (const [, c] of s.cutoff || []) assert.ok(c <= MAX_CUTOFF, `${tag} cutoff ${c}`);
      if (s.q) assert.ok(s.q <= 6, `${tag} resonance stays gentle`);
      if (s.wobble) assert.ok(s.wobble.depth <= 0.05, `${tag} wobble is small`);
    }
  });

  it("plays calls about as loud as a voice, never louder", () => {
    assert.ok(CALL_LEVEL >= 1 && MAX_GAIN * CALL_LEVEL <= 0.36);
  });

  it("keeps every call short", () => {
    for (const a of ANIMALS) {
      for (const mood of CALL_MOODS) assert.ok(callLength(callNotes(a.id, mood)) <= MAX_CALL_SECONDS, `${a.id} ${mood}`);
    }
  });

  it("sounds brighter when happy", () => {
    for (const a of ANIMALS) {
      const hello = callNotes(a.id, "hello").find((s) => s.pitch);
      const happy = callNotes(a.id, "happy").find((s) => s.pitch);
      assert.ok(happy.pitch[0][1] > hello.pitch[0][1], a.id);
    }
  });

  it("says 'not this one' softly: shorter, lower, quieter, ending on a little lift, never a falling cry", () => {
    for (const a of ANIMALS) {
      const hello = callNotes(a.id, "hello");
      const no = callNotes(a.id, "notThis");
      assert.ok(no.length <= hello.length, a.id);
      assert.ok(Math.max(...no.map((s) => s.gain)) < Math.max(...hello.map((s) => s.gain)), `${a.id} quieter`);
      for (const s of no.filter((x) => x.pitch)) {
        const first = s.pitch[0][1];
        const last = s.pitch[s.pitch.length - 1][1];
        assert.ok(last > first, `${a.id}: ends on a lift (${first} -> ${last}), not a sad fall`);
      }
      const h = hello.find((s) => s.pitch);
      const n = no.find((s) => s.pitch);
      assert.ok(n.pitch[0][1] < h.pitch[0][1], `${a.id} a little lower`);
    }
  });

  it("plays recorded clips gently in each mood", () => {
    assert.deepEqual(Object.keys(CLIP_MOODS).sort(), [...CALL_MOODS].sort());
    assert.ok(CLIP_MOODS.happy.rate > 1 && CLIP_MOODS.notThis.rate < 1);
    assert.ok(CLIP_MOODS.notThis.gain < 1 && CLIP_MOODS.notThis.maxSec <= 1.2);
    for (const m of Object.values(CLIP_MOODS)) {
      assert.ok(m.rate >= 0.85 && m.rate <= 1.15, "never a chipmunk or a growl");
      assert.ok(m.gain <= 1 && m.maxSec <= 2.5);
    }
  });

  it("the fed friend makes its happy sound, and a wrong food gets a soft 'not this one'", async () => {
    const app = await readFile(path.join(root, "meadow/js/app.mjs"), "utf8");
    const offer = app.slice(app.indexOf("async function offer("), app.indexOf("/* ---------------- scene switch"));
    const [right, wrong] = offer.split("} else {");
    assert.match(right, /playCall\(a, "happy"\)/);
    assert.match(wrong, /callLine\(a, "notThis"\)/);
  });

  it("never lets the narrator or the phone's voice say an animal's call", async () => {
    const app = await readFile(path.join(root, "meadow/js/app.mjs"), "utf8");
    const fn = app.slice(app.indexOf("async function playCall("), app.indexOf("function playClipInMood("));
    assert.doesNotMatch(fn, /speak\(|narratorClip/);
    assert.match(app, /if \(line\.call\) return playCall\(/);
  });
});

describe("offline cache", () => {
  it("lists only files that exist", async () => {
    const sw = await readFile(path.join(root, "meadow/sw.js"), "utf8");
    const list = sw.match(/const FILES = \[([\s\S]*?)\];/)[1].match(/"([^"]+)"/g).map((s) => s.slice(1, -1));
    for (const f of list) {
      if (f === "./") continue;
      await access(path.join(root, "meadow", f.replace(/\?.*$/, "")));
    }
  });

  it("matches the versions the page asks for", async () => {
    const sw = await readFile(path.join(root, "meadow/sw.js"), "utf8");
    const html = await readFile(path.join(root, "meadow/index.html"), "utf8");
    const app = await readFile(path.join(root, "meadow/js/app.mjs"), "utf8");
    for (const ref of html.match(/(?:href|src)="([^"]+\?v=\d+)"/g).map((m) => m.split('"')[1])) {
      assert.ok(sw.includes(`"./${ref}"`), `sw.js should precache ${ref}`);
    }
    for (const ref of app.match(/from "\.\/([^"]+\?v=\d+)"/g).map((m) => m.split('"')[1].slice(2))) {
      assert.ok(sw.includes(`"./js/${ref}"`), `sw.js should precache js/${ref}`);
    }
  });
});

describe("languages and names", () => {
  it("speaks Hindi first, then English, in both mode", () => {
    assert.deepEqual(languageSequence("both"), ["hi", "en"]);
    assert.deepEqual(languageSequence("hi"), ["hi"]);
    assert.deepEqual(languageSequence("en"), ["en"]);
  });

  it("takes turns between Hindi and English in both mode, one language a moment", () => {
    assert.deepEqual([0, 1, 2, 3].map((t) => turnLanguages("both", t)), [["hi"], ["en"], ["hi"], ["en"]]);
    assert.deepEqual(turnLanguages("hi", 1), ["hi"]);
    assert.deepEqual(turnLanguages("en", 0), ["en"]);
    assert.deepEqual(turnLanguages("both", NaN), ["hi"]);
  });

  it("gives the phone's voice Hindi in Devanagari, never the Roman spelling", () => {
    const deva = /[\u0900-\u097f]/;
    for (const a of ANIMALS) {
      assert.match(speechText("animal", a.id, "hi"), deva, a.id);
      assert.match(speechText("says", a.id, "hi"), deva, a.id);
      assert.equal(speechText("animal", a.id, "en"), a.en);
      assert.equal(speechText("says", a.id, "en"), ANIMAL_SAYS[a.id].en);
    }
    for (const f of FOODS) {
      assert.match(speechText("food", f.id, "hi"), deva, f.id);
      assert.equal(speechText("food", f.id, "en"), f.en);
    }
    for (const k of Object.keys(PHRASES)) assert.match(speechText("phrase", k, "hi", ""), deva, k);
    assert.equal(speechText("food", "apple", "hi"), "सेब");
  });

  it("puts the child's name into spoken phrases, or drops it", () => {
    assert.equal(speechText("phrase", "praise", "hi", "Munna"), "शाबाश Munna!");
    assert.equal(speechText("phrase", "praise", "hi", ""), "शाबाश!");
    assert.equal(speechText("phrase", "goodnight", "en", "Munna"), "Good night Munna!");
    assert.equal(speechText("phrase", "nope", "en", ""), "");
  });

  it("has a Devanagari line for every phrase that may hold a name", () => {
    for (const [k, p] of Object.entries(PHRASES)) {
      assert.ok(HINDI_SPEECH.phrase[k], k);
      assert.equal(/\{name\}/.test(HINDI_SPEECH.phrase[k]), /\{name\}/.test(p.hi), k);
    }
  });

  it("never says the same line in two languages back to back", async () => {
    const app = await readFile(path.join(root, "meadow/js/app.mjs"), "utf8");
    // Every narrator line is built for one moment's language(s) from turnLanguages.
    const calls = app.match(/\b(nameLines|foodLines|saysLines|phraseLines)\([^()]*(\([^()]*\)[^()]*)*\)/g) || [];
    assert.ok(calls.length >= 6, "found the narrator calls");
    for (const c of calls) assert.match(c, /,\s*(ls|turnLangs\(\))\)$/, c);
    assert.ok(!/languageSequence\(settings\.lang\)/.test(app), "no line uses both languages at once");
  });

  it("fills the child's name or drops it neatly", () => {
    assert.equal(fillName("Shabaash {name}!", "Munna"), "Shabaash Munna!");
    assert.equal(fillName("Shabaash {name}!", ""), "Shabaash!");
    assert.equal(fillName("Good night {name}!", "   "), "Good night!");
  });

  it("builds phrase text per language", () => {
    assert.equal(phraseText("praise", "hi", "Munna"), "Shabaash Munna!");
    assert.equal(phraseText("praise", "en", ""), "Well done!");
    assert.equal(phraseText("nope", "en", ""), "");
  });
});

describe("peekaboo", () => {
  it("never hides in the same spot twice in a row", () => {
    const rng = seeded(7);
    let prev = 0;
    for (let i = 0; i < 200; i++) {
      const next = pickSpot(5, prev, rng);
      assert.notEqual(next, prev);
      assert.ok(next >= 0 && next < 5);
      prev = next;
    }
  });

  it("avoids the last three animals so the child meets them all", () => {
    const rng = seeded(3);
    const recent = [];
    for (let i = 0; i < 100; i++) {
      const a = pickAnimal(recent, rng);
      assert.ok(!recent.slice(-3).includes(a.id), `repeated ${a.id}`);
      recent.push(a.id);
    }
  });
});

describe("feed the friends", () => {
  it("always offers the right food among 3 different choices", () => {
    const rng = seeded(11);
    for (const a of ANIMALS) {
      for (let i = 0; i < 20; i++) {
        const tray = foodChoices(a, 3, rng);
        assert.equal(tray.length, 3);
        assert.equal(new Set(tray.map((f) => f.id)).size, 3);
        assert.ok(tray.some((f) => f.id === a.food));
      }
    }
  });

  it("matches food to animal", () => {
    const cow = ANIMALS.find((a) => a.id === "cow");
    assert.equal(isRightFood(cow, "grass"), true);
    assert.equal(isRightFood(cow, "banana"), false);
    assert.equal(isRightFood(null, "grass"), false);
  });

  it("forgives near misses when dropping", () => {
    const rect = { left: 100, top: 100, right: 200, bottom: 200 };
    assert.equal(isNearTarget({ x: 150, y: 150 }, rect, 80), true);
    assert.equal(isNearTarget({ x: 270, y: 150 }, rect, 80), true);
    assert.equal(isNearTarget({ x: 300, y: 150 }, rect, 80), false);
  });

  it("shuffle keeps every item", () => {
    const out = shuffle([1, 2, 3, 4, 5], seeded(5));
    assert.deepEqual(out.slice().sort(), [1, 2, 3, 4, 5]);
  });
});

describe("session and sunset", () => {
  it("runs day, then a golden last minute, then night", () => {
    const s = createSession(15, 0);
    assert.equal(sessionPhase(s, 0), "day");
    assert.equal(sessionPhase(s, 14 * 60 * 1000 - 1), "day");
    assert.equal(sessionPhase(s, 14 * 60 * 1000 + 1), "evening");
    assert.equal(sessionPhase(s, 15 * 60 * 1000), "night");
  });

  it("falls back to 10 minutes for an unknown length", () => {
    assert.equal(createSession(7, 0).endsAt, 10 * 60 * 1000);
  });

  it("opens a grown-up button only on a quick second tap", () => {
    assert.equal(doubleTapStep(0, 5000), "arm"); // first tap
    assert.equal(doubleTapStep(5000, 5020), "wait"); // one bouncy touch
    assert.equal(doubleTapStep(5000, 5250), "open"); // a real double tap
    assert.equal(doubleTapStep(5000, 5000 + DOUBLE_TAP_MS), "open");
    assert.equal(doubleTapStep(5000, 5001 + DOUBLE_TAP_MS), "arm"); // too slow: starts again
    assert.equal(doubleTapStep(5000, 4000), "arm"); // clock went back
    assert.equal(doubleTapStep(5000, NaN), "arm");
    assert.ok(DOUBLE_TAP_MS >= 400 && DOUBLE_TAP_MS <= 800);
  });
});

describe("privacy and content rules", () => {
  it("keeps the meadow page free of trackers and outside requests", async () => {
    const html = await readFile(path.join(root, "meadow/index.html"), "utf8");
    assert.ok(!/cloudflareinsights|googletagmanager|google-analytics|fonts\.googleapis/i.test(html));
    assert.ok(!/<script[^>]+src="https?:/i.test(html));
  });

  it("never sends recordings over the network", async () => {
    const store = await readFile(path.join(root, "meadow/js/voice-store.mjs"), "utf8");
    assert.ok(!/fetch\(|XMLHttpRequest|sendBeacon|WebSocket/.test(store));
    const characters = await readFile(path.join(root, "meadow/js/characters.mjs"), "utf8");
    assert.ok(!/fetch\(|XMLHttpRequest|sendBeacon|WebSocket/.test(characters));
  });

  it("does not use film-song rhymes", async () => {
    const files = ["data.mjs", "app.mjs", "characters.mjs"].map((f) => path.join(root, "meadow/js", f));
    for (const f of files) {
      const src = await readFile(f, "utf8");
      assert.ok(!/chanda-mama|nani-teri-morni/i.test(src), f);
    }
  });
});

describe("Feed the Friends never gets stuck after a right food", () => {
  const parrot = ANIMALS.find((a) => a.id === "parrot");
  // Real timers, scaled down: MIN and MAX stand in for the game's seconds.
  const MIN = 30;
  const MAX = 80;
  const timed = async (opts) => {
    const t0 = Date.now();
    let at = null;
    let calls = 0;
    const finished = await cheerThenNext({ minMs: MIN, maxMs: MAX, ...opts, next: () => { calls++; at = Date.now() - t0; } });
    return { finished, at, calls };
  };

  it("the parrot wants the apple, and the apple is on its tray", () => {
    assert.equal(isRightFood(parrot, "apple"), true);
    for (let i = 0; i < 20; i++) {
      assert.ok(foodChoices(parrot).some((f) => f.id === "apple"));
    }
  });

  it("after the apple, the next friend comes even if the phone never finishes speaking", async () => {
    const r = await timed({ cheer: () => new Promise(() => {}) }); // an iPhone that never says speech ended
    assert.equal(r.finished, false);
    assert.equal(r.calls, 1);
    assert.ok(r.at >= MAX - 5 && r.at < MAX + 200, `next came after ${r.at} ms`);
  });

  it("the next friend still comes if the voice fails outright", async () => {
    const a = await timed({ cheer: () => { throw new Error("no voice"); } });
    const b = await timed({ cheer: () => Promise.reject(new Error("no voice")) });
    assert.equal(a.calls, 1);
    assert.equal(b.calls, 1);
  });

  it("a quick cheer still lasts the short minimum before the next friend", async () => {
    const r = await timed({ cheer: () => Promise.resolve(true) });
    assert.equal(r.finished, true);
    assert.ok(r.at >= MIN - 5 && r.at < MAX, `next came after ${r.at} ms`);
  });

  it("the next friend is a different animal from the one just fed", () => {
    for (let i = 0; i < 50; i++) {
      assert.notEqual(pickAnimal(["parrot"]).id, "parrot");
    }
  });

  it("a fed friend celebrates for a few seconds, then the next one comes", async () => {
    assert.ok(FED_CHEER_MS >= 2500 && FED_CHEER_MS <= 4000);
    const r = await timed({ cheer: () => null });
    assert.equal(r.calls, 1);
    assert.ok(r.at >= MIN - 5 && r.at < MAX, `next came after ${r.at} ms`);
  });

  it("a busy turn lets go by itself, so food taps work again", () => {
    assert.equal(stillBusy(null, 5000), false);
    assert.equal(stillBusy(5000, 5000), true);
    assert.equal(stillBusy(5000, 5000 + TURN_MAX_MS - 1), true);
    assert.equal(stillBusy(5000, 5000 + TURN_MAX_MS), false);
    assert.ok(TURN_MAX_MS > Math.max(CHEER_MAX_MS + CHEER_MIN_MS, FED_CHEER_MS + 400), "the safety net never cuts a normal cheer short");
  });

  it("settleWithin never rejects and gives up after its time", async () => {
    assert.equal(await settleWithin(Promise.resolve(), 50), true);
    assert.equal(await settleWithin(Promise.reject(new Error("x")), 50), true);
    assert.equal(await settleWithin(new Promise(() => {}), 10), false);
  });

  it("the page uses the stuck-proof turn, not a bare wait for speech", async () => {
    const app = await readFile(path.join(root, "meadow/js/app.mjs"), "utf8");
    const offer = app.slice(app.indexOf("async function offer("), app.indexOf("/* ---------------- scene switch"));
    assert.match(offer, /cheerThenNext\(/);
    const rightFood = offer.slice(0, offer.indexOf("} else {"));
    assert.doesNotMatch(rightFood, /\bsay\(/, "no narrator after the right food, so nothing waits on speech");
    assert.match(rightFood, /giggleNotes\(/, "the fed friend giggles");
    assert.match(rightFood, /minMs: FED_CHEER_MS/);
    assert.doesNotMatch(app, /\b(feed|peek)\.busy\b/);
    const playBuffer = app.slice(app.indexOf("function playBuffer("), app.indexOf("/* Narrator"));
    assert.match(playBuffer, /setTimeout\(done/, "a sound that never reports its end can't hold the game");
  });
});
