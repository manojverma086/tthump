// The train's first tap reacts at once on a cheap phone: its riders' calls
// are decoded before any tap, the home page's clouds no longer make the
// page lay itself out every frame, and the browser check times the first
// tap on 20 fresh visits.
import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const read = (p) => readFile(new URL("../" + p, import.meta.url), "utf8");

describe("train's first tap", () => {
  it("decodes each rider's call ahead with an offline engine, which needs no tap", async () => {
    const src = await read("js/home-train.mjs");
    assert.match(src, /window\.OfflineAudioContext \|\| window\.webkitOfflineAudioContext/);
    assert.match(src, /new Engine\(1, 1, 44100\)/);
    // Made ready when the next train is built, long before it comes.
    const prepare = src.slice(src.indexOf("function prepare()"), src.indexOf("const prepareSoon"));
    assert.match(prepare, /readClip\(id\)/);
    // Still no live sound engine made outside a tap, and no outside address.
    assert.doesNotMatch(src, /new (webkit)?AudioContext\(/);
    assert.doesNotMatch(src, /https?:\/\//);
  });

  it("moves the clouds by transform, never by left", async () => {
    const css = await read("style.css");
    for (const name of ["driftA", "driftB", "driftC"]) {
      const m = css.match(new RegExp(`@keyframes ${name} \\{([^\\n]*)\\}`));
      assert.ok(m, `${name} is there`);
      assert.doesNotMatch(m[1], /\bleft\s*:/, `${name} doesn't animate left`);
      assert.match(m[1], /transform: translateX\(140vw\)/, `${name} drifts the same 140% of the screen`);
    }
    // The two smaller clouds keep their size while they drift.
    assert.match(css, /@keyframes driftB \{[^\n]*scale\(0\.7\)[^\n]*scale\(0\.7\)/);
    assert.match(css, /@keyframes driftC \{[^\n]*scale\(0\.55\)[^\n]*scale\(0\.55\)/);
    // "Reduce motion" still stops them.
    assert.match(css, /\.cloud-a, \.cloud-b, \.cloud-c,[\s\S]*?animation: none !important/);
  });

  it("keeps each car and the engine's puffs on their own layer, ready before a tap", async () => {
    const css = await read("jungle.css");
    assert.match(css, /\.car-bob \{[^}]*will-change: transform;/);
    assert.match(css, /\.train-puff i \{[^}]*will-change: transform, opacity;/);
    assert.match(css, /\.coach-rider \{[^}]*will-change: transform;/);
  });

  it("is checked in CI: 20 fresh visits on a slow phone, every one under 100 ms", async () => {
    const wf = await read(".github/workflows/browser-check.yml");
    assert.match(wf, /train-first-tap:/);
    assert.match(wf, /node tests\/browser\/train-first-tap\.mjs --runs 20/);
    const check = await read("tests/browser/train-first-tap.mjs");
    assert.match(check, /const LIMIT_MS = 100;/);
    assert.match(check, /const CPU_SLOWDOWN = 4;/);
    assert.match(check, /process\.exitCode = good === results\.length \? 0 : 1;/);
  });
});
