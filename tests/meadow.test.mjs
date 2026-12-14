import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { access, readFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import {
  ANIMALS,
  FOODS,
  HIDING_SPOTS,
  PHRASES,
  foodById,
  recordableKeys
} from "../meadow/js/data.mjs";
import {
  normalizeSettings,
  languageSequence,
  fillName,
  phraseText,
  pickSpot,
  pickAnimal,
  foodChoices,
  isRightFood,
  isNearTarget,
  createSession,
  sessionPhase,
  gateProgress,
  shuffle
} from "../meadow/js/logic.mjs";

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

  it("lists unique recordable keys", () => {
    const keys = recordableKeys();
    assert.equal(new Set(keys).size, keys.length);
    assert.ok(keys.includes("animal:cow:hi"));
    assert.ok(keys.includes("call:cow"));
    assert.ok(keys.includes("phrase:praise:en"));
  });
});

describe("settings", () => {
  it("defaults to both languages and 15 minutes", () => {
    assert.deepEqual(normalizeSettings(null), { childName: "", lang: "both", minutes: 15 });
  });

  it("rejects unknown values and trims the name", () => {
    assert.deepEqual(
      normalizeSettings({ childName: "  Kashvi <b> ", lang: "fr", minutes: 999 }),
      { childName: "Kashvi b", lang: "both", minutes: 15 }
    );
  });

  it("caps the name length", () => {
    assert.equal(normalizeSettings({ childName: "x".repeat(50) }).childName.length, 24);
  });

  it("keeps valid choices", () => {
    assert.deepEqual(normalizeSettings({ childName: "Kashvi", lang: "hi", minutes: "10" }), {
      childName: "Kashvi",
      lang: "hi",
      minutes: 10
    });
  });
});

describe("languages and names", () => {
  it("speaks Hindi first, then English, in both mode", () => {
    assert.deepEqual(languageSequence("both"), ["hi", "en"]);
    assert.deepEqual(languageSequence("hi"), ["hi"]);
    assert.deepEqual(languageSequence("en"), ["en"]);
  });

  it("fills the child's name or drops it neatly", () => {
    assert.equal(fillName("Shabaash {name}!", "Kashvi"), "Shabaash Kashvi!");
    assert.equal(fillName("Shabaash {name}!", ""), "Shabaash!");
    assert.equal(fillName("Good night {name}!", "   "), "Good night!");
  });

  it("builds phrase text per language", () => {
    assert.equal(phraseText("praise", "hi", "Kashvi"), "Shabaash Kashvi!");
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

  it("falls back to 15 minutes for an unknown length", () => {
    assert.equal(createSession(7, 0).endsAt, 15 * 60 * 1000);
  });

  it("needs a full 3-second hold to open the grown-up gate", () => {
    assert.equal(gateProgress(0), 0);
    assert.equal(gateProgress(1500), 0.5);
    assert.equal(gateProgress(3000), 1);
    assert.equal(gateProgress(9000), 1);
    assert.equal(gateProgress(NaN), 0);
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
  });

  it("does not use film-song rhymes", async () => {
    const files = ["data.mjs", "app.mjs"].map((f) => path.join(root, "meadow/js", f));
    for (const f of files) {
      const src = await readFile(f, "utf8");
      assert.ok(!/chanda-mama|nani-teri-morni/i.test(src), f);
    }
  });
});
