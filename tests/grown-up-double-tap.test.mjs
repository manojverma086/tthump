/*
 * Grown-up buttons open on a double tap (Dec 18, 2026). Manoj found the
 * 3-second holds too long and picked a double tap over a 1-second hold.
 *
 *  1. two taps on the same button within DOUBLE_TAP_MS open it,
 *  2. one tap only lights the button; if no second tap comes, a hint shows,
 *  3. taps hopping between buttons, or a tap elsewhere in between, open nothing,
 *  4. every page's grown-up buttons use it, and no "hold 3 sec" text is left,
 *  5. phones get the new files.
 */
import { describe, it, beforeEach } from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { doubleTapGate } from "../meadow/js/gate.mjs";
import { DOUBLE_TAP_MS, DOUBLE_TAP_MIN_MS } from "../meadow/js/logic.mjs";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const read = (f) => readFile(path.join(root, f), "utf8");

/* A tiny stand-in for a button and the page, enough for gate.mjs. */
class FakeButton extends EventTarget {
  constructor(name) {
    super();
    this.name = name;
    const classes = new Set();
    this.classList = {
      add: (c) => classes.add(c),
      remove: (c) => classes.delete(c),
      contains: (c) => classes.has(c)
    };
    this.ringP = "0";
    this.ring = { style: { setProperty: (_k, v) => (this.ringP = v) } };
  }
  querySelector(sel) {
    return sel === ".gate-ring" ? this.ring : null;
  }
  contains(node) {
    return node === this;
  }
}

let clock = 0;
// gate.mjs watches the page once, so all tests share one page.
const doc = { listeners: [], addEventListener(type, fn) { if (type === "pointerdown") this.listeners.push(fn); } };
const now = () => clock;
const touch = (target) => {
  // The page sees the touch first (capture), then the button.
  const e = new Event("pointerdown", { cancelable: true });
  Object.defineProperty(e, "target", { value: target });
  for (const fn of doc.listeners) fn(e);
  target.dispatchEvent(new Event("pointerdown", { cancelable: true }));
};
function makeGate(name, opts = {}) {
  const btn = new FakeButton(name);
  const seen = { opened: 0, hinted: 0 };
  const gate = doubleTapGate(btn, () => seen.opened++, () => seen.hinted++, { now, doc, ...opts });
  return { btn, seen, gate };
}

const wait = (ms) => new Promise((r) => setTimeout(r, ms));
beforeEach(() => {
  clock = 1_000_000;
});

describe("1. a double tap opens it", () => {
  it("opens on a second tap within the window", () => {
    const { btn, seen } = makeGate("home");
    touch(btn);
    assert.equal(seen.opened, 0);
    clock += 250;
    touch(btn);
    assert.equal(seen.opened, 1);
    assert.equal(btn.classList.contains("armed"), false);
    assert.equal(btn.ringP, "0");
  });

  it("keeps the window short enough that it's a deliberate double tap", () => {
    assert.ok(DOUBLE_TAP_MS >= 400 && DOUBLE_TAP_MS <= 800);
    assert.ok(DOUBLE_TAP_MIN_MS > 0 && DOUBLE_TAP_MIN_MS < 100);
  });

  it("works from the keyboard too (Enter twice)", () => {
    const { btn, seen } = makeGate("settings");
    const key = () => {
      const e = new Event("keydown", { cancelable: true });
      e.key = "Enter";
      btn.dispatchEvent(e);
    };
    key();
    clock += 200;
    key();
    assert.equal(seen.opened, 1);
  });
});

describe("2. one tap only lights it", () => {
  it("lights the button and half-fills its ring on the first tap", () => {
    const { btn, seen } = makeGate("home");
    touch(btn);
    assert.equal(btn.classList.contains("armed"), true);
    assert.equal(btn.ringP, "0.5");
    assert.equal(seen.opened, 0);
    assert.equal(seen.hinted, 0);
  });

  it("goes dark and shows the hint if no second tap comes", async () => {
    const { btn, seen } = makeGate("home");
    touch(btn);
    await wait(DOUBLE_TAP_MS + 30);
    assert.equal(btn.classList.contains("armed"), false);
    assert.equal(seen.hinted, 1);
    assert.equal(seen.opened, 0);
  });

  it("a slow second tap starts again instead of opening", () => {
    const { btn, seen } = makeGate("home");
    touch(btn);
    clock += DOUBLE_TAP_MS + 200;
    touch(btn);
    assert.equal(seen.opened, 0);
    assert.equal(btn.classList.contains("armed"), true);
    clock += 200;
    touch(btn);
    assert.equal(seen.opened, 1);
  });

  it("ignores one bouncy touch that lands twice", () => {
    const { btn, seen } = makeGate("home");
    touch(btn);
    clock += DOUBLE_TAP_MIN_MS - 10;
    touch(btn);
    assert.equal(seen.opened, 0);
    assert.equal(btn.classList.contains("armed"), true);
  });
});

describe("3. a toddler's taps around the screen open nothing", () => {
  it("a tap on another button in between turns the first one off", () => {
    const a = makeGate("home");
    const b = makeGate("settings");
    touch(a.btn);
    clock += 150;
    touch(b.btn);
    clock += 150;
    touch(a.btn);
    assert.equal(a.seen.opened, 0);
    assert.equal(b.seen.opened, 0);
  });

  it("a tap anywhere else in between turns it off", () => {
    const { btn, seen } = makeGate("home");
    touch(btn);
    clock += 150;
    touch(new FakeButton("meadow grass"));
    clock += 150;
    touch(btn);
    assert.equal(seen.opened, 0);
    assert.equal(btn.classList.contains("armed"), true);
  });
});

describe("4. every page uses it", () => {
  const hold = /hold 3 sec|press and hold|3-second hold|3 सेकंड/i;

  it("Meadow Day: home, settings, mute, start, record, play again, sunset home", async () => {
    const [html, app] = await Promise.all([read("meadow/index.html"), read("meadow/js/app.mjs")]);
    for (const id of ["startGate", "voiceGate", "meadowGate", "nightGate", "nightHome", "homeGate", "muteBtn"]) {
      assert.match(app, new RegExp(`doubleTapGate\\(\\$\\("${id}"\\)`), id);
    }
    assert.doesNotMatch(app, /holdGate|GATE_HOLD_MS|MUTE_HOLD_MS|gateProgress/);
    assert.doesNotMatch(html, hold);
    assert.match(html, /Grown-ups: double tap<\/span>/);
  });

  it("Dhol and Rhymes: home and settings", async () => {
    for (const page of ["dhol", "rhymes"]) {
      const [html, app] = await Promise.all([read(`${page}/index.html`), read(`${page}/js/app.mjs`)]);
      assert.doesNotMatch(html, hold, page);
      assert.match(app, /doubleTapGate\(\$\("homeGate"\), goHome, showHint\)/, page);
      assert.match(app, /doubleTapGate\(\$\("grownGate"\), openGrownUps, showHint\)/, page);
    }
  });

  it("A to Z: home and feedback, with the same timing as the other pages", async () => {
    const [html, src] = await Promise.all([read("index.html"), read("script.js")]);
    assert.doesNotMatch(html, hold);
    assert.doesNotMatch(src, /HOLD_MS|beginHomeHold|beginFeedbackHold/);
    assert.match(src, new RegExp(`const DOUBLE_TAP_MS = ${DOUBLE_TAP_MS};`));
    assert.match(src, new RegExp(`const DOUBLE_TAP_MIN_MS = ${DOUBLE_TAP_MIN_MS};`));
    assert.match(src, /doubleTapButton\(homeBtn, /);
    assert.match(src, /doubleTapButton\(feedbackBtn, openFeedbackModal, /);
    // A tap anywhere else turns a lit button off, like on the other pages.
    assert.match(src, /document\.addEventListener\(\s*"pointerdown",[\s\S]*?g\.disarm\(\)\),\s*true\s*\)/);
  });

  it("lights the first tap on every page, and the about page says double tap", async () => {
    for (const css of ["meadow/meadow.css", "dhol/dhol.css", "rhymes/rhymes.css"]) {
      assert.match(await read(css), /\.gate-btn\.armed \{/, css);
    }
    // A to Z's top buttons light up through the shared grown-up bar (Dec 19).
    assert.match(await read("meadow/top-bar.css"), /\.tr-bar > button\.armed/);
    assert.doesNotMatch(await read("style.css"), /hold-pill|holdFill/);
    const about = await read("about/index.html");
    assert.doesNotMatch(about, /3 seconds/);
    assert.match(about, /double tap/);
  });
});

describe("5. phones get the new files", () => {
  it("caches the gate with Meadow Day and bumps every version that changed", async () => {
    const [sw, meadow, dhol, rhymes, home, abc] = await Promise.all([
      read("meadow/sw.js"), read("meadow/index.html"), read("dhol/index.html"),
      read("rhymes/index.html"), read("index.html"), read("js/abc/board.mjs")
    ]);
    assert.match(sw, /"\.\/js\/gate\.mjs\?v=\d+"/);
    assert.match(sw, /"\.\/js\/logic\.mjs\?v=14"/);
    assert.ok(+sw.match(/meadow-day-v(\d+)/)[1] >= 24);
    assert.ok(+meadow.match(/js\/app\.mjs\?v=(\d+)/)[1] >= 23);
    assert.ok(+dhol.match(/js\/app\.mjs\?v=(\d+)/)[1] >= 2);
    assert.ok(+rhymes.match(/js\/app\.mjs\?v=(\d+)/)[1] >= 2);
    assert.ok(+home.match(/script\.js\?v=(\d+)/)[1] >= 14);
    assert.match(abc, /logic\.mjs\?v=14/);
  });
});
