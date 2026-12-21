/*
 * Fast taps on a cheap phone, and a clean console (Dec 19, 2026).
 *
 * The browser check (tests/browser/page-check.mjs, run on GitHub by
 * .github/workflows/browser-check.yml) plays every page in headless Chromium
 * with a 4x CPU slowdown. It found no console errors, and these slow taps:
 *   - A to Z start tile: 130 to 300 ms (the whole board drew in the tap)
 *   - A to Z letters: up to 92 ms (the page was laid out four times a tap)
 *   - A to Z "record your voice": 250 ms (52 rows with pictures in the tap)
 *   - Meadow Day Play: 116 ms (the whole meadow drew in the tap)
 * and a double tap on Meadow Day's ⚙ that went to the home page: the
 * finger's own click landed on the panel's Home button under it.
 * These tests hold each fix in place.
 */
import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { doubleTapGate, dropFollowingClick, CLICK_AFTER_OPEN_MS, LONGEST_HOLD_MS } from "../meadow/js/gate.mjs";
import { startServer } from "./browser/page-check.mjs";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const read = (f) => readFile(path.join(root, f), "utf8");
const between = (src, from, to) => {
  const a = src.indexOf(from);
  assert.ok(a >= 0, from);
  const b = src.indexOf(to, a + from.length);
  return src.slice(a, b < 0 ? undefined : b);
};

describe("A to Z letters: one layout per tap", () => {
  it("restarts every tap animation with a single layout", async () => {
    const js = await read("script.js");
    const fn = between(js, "function replayAnimations(pairs)", "\n  }\n") + "\n  }";
    // Run it on stand-in elements and count the layouts it asks for.
    const log = [];
    const el = (name) => ({
      classList: { remove: (c) => log.push(`-${name}.${c}`), add: (c) => log.push(`+${name}.${c}`) }
    });
    const document = { documentElement: { get offsetWidth() { log.push("layout"); return 1; } } };
    const replayAnimations = new Function("document", `${fn}; return replayAnimations;`)(document);
    replayAnimations([[el("key"), "pressed"], [el("card"), "hop"], [el("bubble"), "pop"], [el("letter"), "streak"]]);
    assert.equal(log.filter((x) => x === "layout").length, 1);
    // Every class comes off before the one layout and back on after it.
    const at = log.indexOf("layout");
    assert.ok(log.slice(0, at).every((x) => x.startsWith("-")));
    assert.ok(log.slice(at + 1).every((x) => x.startsWith("+")));
    assert.equal(log.slice(at + 1).length, 4);
  });

  it("a letter tap no longer reads offsetWidth itself", async () => {
    const js = await read("script.js");
    for (const name of ["function playLetter(", "function showAnimal(", "function dropLetter("]) {
      const body = between(js, name, "\n  }\n");
      assert.doesNotMatch(body, /offsetWidth/, name);
    }
    assert.match(between(js, "function playLetter(", "\n  }\n"), /replayAnimations\(replay\)/);
  });

  it("a story's letter still drops and hops on its own", async () => {
    const js = await read("script.js");
    assert.match(js, /if \(replay\) replay\.push\(\[fallingLetter, "streak"\]\);\s*else replayAnimations/);
    assert.match(js, /if \(own\) replayAnimations\(pairs\)/);
  });
});

describe("A to Z start tile: reacts first, then draws the board", () => {
  it("unlocks sound inside the tap, then draws the board on the next frame", async () => {
    const js = await read("script.js");
    const start = between(js, "function startExperience(fromTile)", "\n  }\n");
    const audio = start.indexOf("makeAudio()");
    const unlock = start.indexOf("unlockAudioContext()");
    assert.match(between(js, "function makeAudio()", "\n  }\n"), /new \(window\.AudioContext/);
    const defer = start.indexOf("requestAnimationFrame(() => setTimeout(showBoard, 0))");
    assert.ok(audio > 0 && unlock > audio && defer > unlock);
    assert.match(start, /startBtn\.classList\.add\("is-pressed"\)/);
    assert.match(js, /startBtn\.addEventListener\("pointerdown", startFromTile\)/);
  });

  it("a letter or keyboard key still shows the board in the same tap", async () => {
    const js = await read("script.js");
    const start = between(js, "function startExperience(fromTile)", "\n  }\n");
    assert.match(start, /} else {\s*showBoard\(\);/);
    assert.match(js, /if \(!started\) startExperience\(\);\s*const btn = keyboard\.querySelector/);
  });

  it("drawing the board later doesn't wipe a letter that already played", async () => {
    const js = await read("script.js");
    const show = between(js, "function showBoard()", "\n  }\n");
    assert.match(show, /if \(boardShown\) return;/);
    assert.match(show, /if \(!lastLetter\) showIdleState\(\);/);
  });

  it("the tile shows its press while the board draws", async () => {
    const css = await read("style.css");
    assert.match(css, /\.play-tile:active,\s*\.play-tile\.is-pressed\s*\{/);
  });
});

describe("Record your voice: the panel opens before its list draws", () => {
  it("fills the 52 rows after the panel is on screen, and only if still open", async () => {
    const js = await read("script.js");
    const open = between(js, "function openVoiceModal()", "\n  }\n");
    assert.match(open, /requestAnimationFrame\(\(\) => setTimeout\(fill, 0\)\)/);
    assert.match(open, /voiceModal\.classList\.contains\("is-open"\)/);
  });

  it("rows out of view are skipped until scrolled to", async () => {
    const css = await read("family-voice.css");
    assert.match(css, /\.fv-row\s*\{[^}]*content-visibility:\s*auto/);
    assert.match(css, /\.fv-row\s*\{[^}]*contain-intrinsic-size/);
  });
});

describe("Meadow Day Play: reacts first, then draws the meadow", () => {
  it("unlocks sound in the tap and starts play on the next frame", async () => {
    const js = await read("meadow/js/app.mjs");
    const fn = between(js, "function onPlay(e)", "\n}\n");
    const audio = fn.indexOf("ensureAudio()");
    const press = fn.indexOf('go.classList.add("is-pressed")');
    const defer = fn.indexOf("requestAnimationFrame(");
    const start = fn.indexOf("startPlay()");
    assert.ok(audio > 0 && press > audio && defer > press && start > defer);
    // A second event from the same tap (the click) can't start play twice.
    assert.match(fn, /if \(starting\) return;/);
    const css = await read("meadow/meadow.css");
    assert.match(css, /\.play-go:active,\s*\.play-go\.is-pressed\s*\{/);
  });
});

/* A page stand-in that keeps real listeners, for the click after a double tap. */
function fakePage() {
  const listeners = new Map();
  return {
    get count() { return [...listeners.values()].reduce((n, set) => n + set.size, 0); },
    addEventListener(t, fn) { (listeners.get(t) || listeners.set(t, new Set()).get(t)).add(fn); },
    removeEventListener(t, fn) { listeners.get(t)?.delete(fn); },
    dispatchEvent(e) { for (const fn of [...(listeners.get(e.type) || [])]) fn(e); return !e.defaultPrevented; }
  };
}
const lift = (page) => page.dispatchEvent(new Event("pointerup"));
const sleepMs = (ms) => new Promise((r) => setTimeout(r, ms));
const click = (target) => {
  const e = new Event("click", { cancelable: true });
  target.dispatchEvent(e);
  return e;
};
class Button extends EventTarget {
  constructor() {
    super();
    const c = new Set();
    this.classList = { add: (x) => c.add(x), remove: (x) => c.delete(x), contains: (x) => c.has(x) };
  }
  querySelector() { return null; }
  contains(n) { return n === this; }
}

describe("a grown-up's double tap doesn't press the panel it opens", () => {
  it("drops the one click that follows the opening tap", () => {
    const page = fakePage();
    let clock = 5_000;
    let opened = 0;
    const btn = new Button();
    doubleTapGate(btn, () => opened++, null, { doc: page, now: () => clock });
    const before = page.count; // the gate's own watch for taps elsewhere
    btn.dispatchEvent(new Event("pointerdown", { cancelable: true }));
    clock += 250;
    btn.dispatchEvent(new Event("pointerdown", { cancelable: true }));
    assert.equal(opened, 1);
    lift(page);
    const first = click(page);
    assert.equal(first.defaultPrevented, true, "the lifting finger's click is dropped");
    const next = click(page);
    assert.equal(next.defaultPrevented, false, "the grown-up's next tap in the panel works");
    assert.equal(page.count, before);
  });

  it("only for a finger: Enter on a keyboard opens with nothing dropped", () => {
    const page = fakePage();
    let clock = 9_000;
    const btn = new Button();
    doubleTapGate(btn, () => {}, null, { doc: page, now: () => clock });
    const before = page.count;
    const key = () => {
      const e = new Event("keydown", { cancelable: true });
      Object.defineProperty(e, "key", { value: "Enter" });
      btn.dispatchEvent(e);
    };
    key();
    clock += 250;
    key();
    assert.equal(page.count, before);
    assert.equal(click(page).defaultPrevented, false);
  });

  it("waits for the finger to lift, however long it's held", async () => {
    const page = fakePage();
    dropFollowingClick(page, 20, 1000);
    await sleepMs(60); // held down longer than the wait after lifting
    lift(page);
    assert.equal(click(page).defaultPrevented, true);
    assert.equal(page.count, 0);
  });

  it("stops waiting soon after the lift if no click comes", async () => {
    const page = fakePage();
    dropFollowingClick(page, 20, 1000);
    lift(page);
    await sleepMs(50);
    assert.equal(page.count, 0);
    assert.equal(click(page).defaultPrevented, false);
    assert.ok(CLICK_AFTER_OPEN_MS >= 300 && CLICK_AFTER_OPEN_MS <= 1000);
    assert.ok(LONGEST_HOLD_MS >= 2000);
  });

  it("a cancelled touch sends no click, so the grown-up's next tap still works", () => {
    const page = fakePage();
    dropFollowingClick(page);
    page.dispatchEvent(new Event("pointercancel"));
    assert.equal(page.count, 0);
    assert.equal(click(page).defaultPrevented, false);
  });

  it("gives up after the longest hold even if no lift is seen", async () => {
    const page = fakePage();
    dropFollowingClick(page, 20, 30);
    await sleepMs(60);
    assert.equal(page.count, 0);
  });

  it("A to Z's grown-up buttons drop it too", async () => {
    const js = await read("script.js");
    const fn = between(js, "function doubleTapButton(", "\n  }\n");
    assert.match(fn, /if \(e\.type === "pointerdown"\) dropFollowingClick\(\);\s*onOpen\(\);/);
  });

  it("A to Z's copy waits for the lift and the cancel, like Meadow Day's", async () => {
    const js = await read("script.js");
    const fn = between(js, "function dropFollowingClick()", "\n  }\n");
    for (const t of ["click", "pointerup", "pointercancel"]) assert.match(fn, new RegExp(`addEventListener\\("${t}"`));
    assert.match(fn, /setTimeout\(off, 400\)/);
    assert.match(fn, /setTimeout\(off, 3000\)/);
    assert.equal(CLICK_AFTER_OPEN_MS, 400);
    assert.equal(LONGEST_HOLD_MS, 3000);
  });
});

describe("phones get the new files", () => {
  it("bumps every changed file and keeps Meadow Day's offline copy in step", async () => {
    const [home, meadow, sw, rhymes, dhol, rApp, dApp, mApp] = await Promise.all([
      read("index.html"), read("meadow/index.html"), read("meadow/sw.js"), read("rhymes/index.html"),
      read("dhol/index.html"), read("rhymes/js/app.mjs"), read("dhol/js/app.mjs"), read("meadow/js/app.mjs")
    ]);
    assert.ok(+home.match(/script\.js\?v=(\d+)/)[1] >= 19);
    assert.ok(+home.match(/style\.css\?v=(\d+)/)[1] >= 20);
    assert.ok(+home.match(/family-voice\.css\?v=(\d+)/)[1] >= 2);
    assert.ok(+rhymes.match(/family-voice\.css\?v=(\d+)/)[1] >= 2);
    assert.ok(+sw.match(/meadow-day-v(\d+)/)[1] >= 30);
    const gateV = mApp.match(/gate\.mjs\?v=(\d+)/)[1];
    assert.ok(+gateV >= 2);
    for (const src of [rApp, dApp]) assert.equal(src.match(/gate\.mjs\?v=(\d+)/)[1], gateV);
    assert.ok(sw.includes(`"./js/gate.mjs?v=${gateV}"`));
    assert.ok(sw.includes(`"./js/app.mjs?v=${meadow.match(/js\/app\.mjs\?v=(\d+)/)[1]}"`));
    assert.ok(sw.includes(`"./meadow.css?v=${meadow.match(/meadow\.css\?v=(\d+)/)[1]}"`));
    assert.ok(+rhymes.match(/js\/app\.mjs\?v=(\d+)/)[1] >= 5);
    assert.ok(+dhol.match(/js\/app\.mjs\?v=(\d+)/)[1] >= 3);
  });
});

describe("Meadow Day offline copy", () => {
  it("every file the service worker caches is really there", async () => {
    const sw = await read("meadow/sw.js");
    const list = JSON.parse(sw.slice(sw.indexOf("[", sw.indexOf("const FILES")), sw.indexOf("];", sw.indexOf("const FILES")) + 1));
    assert.ok(list.length > 10);
    for (const f of list) {
      const file = f === "./" ? "meadow/index.html" : path.join("meadow", f.split("?")[0]);
      await assert.doesNotReject(readFile(path.join(root, file)), f);
    }
  });
});

describe("the browser check", () => {
  it("serves the site's own files, and nothing outside the folder", async () => {
    const server = await startServer();
    const base = `http://127.0.0.1:${server.address().port}`;
    try {
      const home = await fetch(base + "/");
      assert.equal(home.status, 200);
      assert.match(home.headers.get("content-type"), /text\/html/);
      assert.equal((await fetch(base + "/meadow/js/gate.mjs")).headers.get("content-type").split(";")[0], "text/javascript");
      assert.equal((await fetch(base + "/no-such-file.js")).status, 404);
      const sneaky = await fetch(base + "/..%2f..%2fetc%2fpasswd");
      assert.notEqual(sneaky.status, 200);
      const dir = await fetch(base + "/meadow", { redirect: "manual" });
      assert.equal(dir.status, 301);
    } finally {
      server.close();
    }
  });

  it("blocks and reports any request to another site, fails on console problems and flags a slow tap", async () => {
    const src = await read("tests/browser/page-check.mjs");
    assert.match(src, /outside\.push\(u\);\s*return route\.abort\(\);/);
    assert.match(src, /Emulation\.setCPUThrottlingRate", \{ rate: CPU_SLOWDOWN \}/);
    assert.match(src, /const CPU_SLOWDOWN = 4;/);
    assert.match(src, /const TAP_LIMIT_MS = 100;/);
    assert.match(src, /type !== "error" && type !== "warning"/);
    assert.match(src, /page\.on\("pageerror"/);
    assert.match(src, /::warning title=Slow tap/);
    for (const name of ["Home", "A to Z", "Meadow Day", "Rhymes", "Dhol"]) assert.match(src, new RegExp(`name: "${name}"`));
  });

  it("runs on every pull request, and the game itself never loads Playwright", async () => {
    const flow = await read(".github/workflows/browser-check.yml");
    assert.match(flow, /pull_request:/);
    assert.match(flow, /node tests\/browser\/page-check\.mjs/);
    const pkg = JSON.parse(await read("package.json"));
    assert.ok(!JSON.stringify(pkg).includes("playwright"));
  });
});
