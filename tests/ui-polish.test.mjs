import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const read = (p) => readFile(new URL(`../${p}`, import.meta.url), "utf8");

describe("UI polish on phones", () => {
  it("A to Z: 🎵 and the Rhymes bar need a grown-up's double tap to leave", async () => {
    const js = await read("script.js");
    assert.match(js, /doubleTapButton\(storiesBtn, openStoriesFromGesture/);
    assert.match(js, /doubleTapButton\(storiesBarBtn, openStoriesFromGesture/);
    const html = await read("index.html");
    assert.match(html, /id="rhymesHint"/);
    assert.match(html, /id="rhymesBarHint"/);
  });

  it("A to Z: the big Rhymes bar stays hidden on phones", async () => {
    const css = await read("style.css");
    assert.match(css, /\.stories-launch\.stories-launch--meadow\s*\{\s*display:\s*none/);
  });

  it("grown-up hints sit under the top bar instead of pushing buttons off", async () => {
    for (const p of ["rhymes/rhymes.css", "dhol/dhol.css"]) {
      const css = await read(p);
      assert.match(css, /\.hold-hint\s*\{[^}]*position:\s*absolute/, p);
    }
  });

  it("Meadow Day counts only its own recorded lines", async () => {
    const js = await read("meadow/js/app.mjs");
    const fn = js.slice(js.indexOf("function updateVoicesCount"), js.indexOf("function updateVoicesCount") + 500);
    assert.match(fn, /voiceGroups\(\)/);
    assert.match(fn, /own\.has\(k\)/);
  });

  it("phones get the new files", async () => {
    const [home, meadow, sw, rhymes, dhol] = await Promise.all([
      read("index.html"), read("meadow/index.html"), read("meadow/sw.js"),
      read("rhymes/index.html"), read("dhol/index.html")
    ]);
    assert.ok(+home.match(/style\.css\?v=(\d+)/)[1] >= 17);
    assert.ok(+home.match(/script\.js\?v=(\d+)/)[1] >= 16);
    assert.ok(+meadow.match(/meadow\.css\?v=(\d+)/)[1] >= 15);
    assert.ok(+sw.match(/meadow-day-v(\d+)/)[1] >= 25);
    // The offline copy carries the same versions the page asks for (bumped since, Dec 19).
    assert.ok(sw.includes(`"./meadow.css?v=${meadow.match(/meadow\.css\?v=(\d+)/)[1]}"`));
    assert.ok(sw.includes(`"./js/app.mjs?v=${meadow.match(/js\/app\.mjs\?v=(\d+)/)[1]}"`));
    assert.ok(+rhymes.match(/rhymes\.css\?v=(\d+)/)[1] >= 4);
    assert.ok(+dhol.match(/dhol\.css\?v=(\d+)/)[1] >= 3);
  });
});
