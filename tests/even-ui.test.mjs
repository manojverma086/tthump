/*
 * The same look on every page (Dec 19, 2026, ticket "Even out the UI across
 * the home page and all four play pages"). PR 39 left four things uneven:
 *
 *  1. the grown-up bar: one shared file (meadow/top-bar.css) puts 🏠 and
 *     the grown-up buttons in the same corner, at the same size and look,
 *     on Meadow Day, Rhymes & songs, Dhol dance party and A to Z,
 *  2. every grown-up button in that bar still needs a double tap,
 *  3. the home tiles are built the same way, so they match in size and shape,
 *  4. Hindi rhyme titles are as clear as the English ones,
 *  5. the two sunset buttons in Meadow Day match each other,
 *  6. nothing new talks to the internet, and phones get the new files.
 */
import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const read = (f) => readFile(path.join(root, f), "utf8");
const between = (s, a, b) => {
  const i = s.indexOf(a);
  assert.ok(i >= 0, `missing ${a}`);
  return s.slice(i, s.indexOf(b, i) + b.length);
};
/** The body of the first CSS rule whose selector is exactly `sel`. */
const rule = (css, sel) => {
  const text = "\n" + css;
  const at = text.search(new RegExp(`\\n[ \\t]*${sel.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")} \\{`));
  assert.ok(at >= 0, `missing rule ${sel}`);
  const i = at + 1;
  return text.slice(i, text.indexOf("}", i) + 1);
};

/* Each page: its HTML, its own stylesheet, its script, and how its bar opens things. */
const PAGES = [
  { name: "A to Z", html: "index.html", css: "style.css", sheet: "meadow/top-bar.css", own: /style\.css\?v=\d+/, js: "script.js", gate: (id) => new RegExp(`doubleTapButton\\(${id}\\b`) },
  { name: "Meadow Day", html: "meadow/index.html", css: "meadow/meadow.css", sheet: "top-bar.css", own: /meadow\.css\?v=\d+/, js: "meadow/js/app.mjs", gate: (id) => new RegExp(`doubleTapGate\\(\\$\\("${id}"\\)`) },
  { name: "Rhymes", html: "rhymes/index.html", css: "rhymes/rhymes.css", sheet: "../meadow/top-bar.css", own: /rhymes\.css\?v=\d+/, js: "rhymes/js/app.mjs", gate: (id) => new RegExp(`doubleTapGate\\(\\$\\("${id}"\\)`) },
  { name: "Dhol", html: "dhol/index.html", css: "dhol/dhol.css", sheet: "../meadow/top-bar.css", own: /dhol\.css\?v=\d+/, js: "dhol/js/app.mjs", gate: (id) => new RegExp(`doubleTapGate\\(\\$\\("${id}"\\)`) }
];

/* A to Z keeps each button's element in a variable named after it. */
const ABC_VARS = { homeBtn: "homeBtn", storiesBarBtn: "storiesBarBtn", feedbackBtn: "feedbackBtn", voiceBtn: "voiceBtn", muteBtn: "muteBtn" };

async function bar(page) {
  const html = await read(page.html);
  const m = html.match(/<nav class="[^"]*\btr-bar\b[^"]*"[^>]*>[\s\S]*?<\/nav>/);
  assert.ok(m, `${page.name}: the grown-up bar uses the shared tr-bar class`);
  return m[0];
}
const buttonIds = (nav) => [...nav.matchAll(/<(?:button|a) id="([^"]+)"/g)].map((m) => m[1]);

describe("1. one grown-up bar on every page", () => {
  for (const page of PAGES) {
    it(`${page.name}: loads the shared bar after its own stylesheet`, async () => {
      const html = await read(page.html);
      const shared = html.indexOf(`href="${page.sheet}?v=`);
      assert.ok(shared > 0, `${page.name} links ${page.sheet}`);
      assert.ok(html.search(page.own) < shared, "own stylesheet first, so the shared one wins");
      assert.equal((html.match(/<nav class="[^"]*\btr-bar\b/g) || []).length, 1, "exactly one bar");
    });

    it(`${page.name}: 🏠 is the first button in the bar`, async () => {
      const nav = await bar(page);
      const first = nav.match(/<(?:button|a) [\s\S]*?<\/(?:button|a)>/)[0];
      assert.match(first, /🏠/);
      assert.match(first, /aria-label="[^"]*[Hh]ome[^"]*"/);
    });

    it(`${page.name}: its own stylesheet no longer places the bar somewhere else`, async () => {
      const css = (await read(page.css)).replace(/\/\*[\s\S]*?\*\//g, "");
      const sel = (await bar(page)).match(/<nav class="([^ "]+)/)[1];
      // Every rule, media queries included, whose selector ends on the bar itself.
      const rules = [...css.matchAll(/([^{}]+)\{([^{}]*)\}/g)]
        .filter(([, s]) => s.split(",").some((one) => new RegExp(`\\.(${sel}|tr-bar)\\s*$`).test(one.trim())));
      assert.ok(rules.length >= 1, `${page.name} has a .${sel} rule`);
      for (const [, s, body] of rules) {
        assert.doesNotMatch(body, /\b(position|top|left|right|justify-content|gap|display)\s*:/, `${s.trim()} {${body}}`);
      }
    });

    it(`${page.name}: hints sit under the bar and start hidden`, async () => {
      const nav = await bar(page);
      const hints = [...nav.matchAll(/<span [^>]*role="status"[^>]*>/g)].map((m) => m[0]);
      assert.ok(hints.length >= 1);
      for (const h of hints) assert.match(h, /\bhidden\b/, h);
    });
  }

  it("the shared bar: top-left corner, 44px round buttons, hints under it", async () => {
    const css = await read("meadow/top-bar.css");
    const barRule = rule(css, ".tr-bar");
    assert.match(barRule, /position: fixed/);
    assert.match(barRule, /top: max\(10px, env\(safe-area-inset-top\)\)/);
    assert.match(barRule, /left: max\(10px, env\(safe-area-inset-left\)\)/);
    assert.match(barRule, /right: auto/);
    assert.match(barRule, /justify-content: flex-start/);
    assert.match(barRule, /--tr-size: 44px/);
    const btn = css.slice(css.indexOf(".tr-bar > button,\n.tr-bar > a {"));
    const body = btn.slice(0, btn.indexOf("}"));
    for (const p of [/width: var\(--tr-size\)/, /height: var\(--tr-size\)/, /border-radius: 50%/, /background: rgba\(255, 255, 255, 0\.82\)/, /opacity: 1/, /padding: 0/]) {
      assert.match(body, p);
    }
    assert.match(css, /\.tr-bar > button\.armed,\n\.tr-bar > a\.armed \{[^}]*box-shadow/);
    const hint = rule(css, '.tr-bar > [role="status"]');
    assert.match(hint, /position: absolute/);
    assert.match(hint, /top: calc\(100% \+ 6px\)/);
    assert.match(hint, /left: 0/);
    assert.match(css, /\.tr-bar > \[hidden\] \{ display: none !important; \}/);
  });

  it("A to Z: the small 🎵 still hides on wide screens, where the big Rhymes bar shows", async () => {
    const css = await read("style.css");
    assert.match(css, /@media \(min-width: 721px\) \{[\s\S]*?\.tr-bar > \.parent-pill--rhymes \{\s*display: none;/);
  });

  it("A to Z: while a rhyme plays full screen, only 🔊 shows, in the 🏠 spot, clear of the title and Stop", async () => {
    const css = await read("style.css");
    assert.match(css, /\.stage-is-live \.tr-bar > \.parent-pill:not\(#muteBtn\) \{\s*display: none;/);
    assert.doesNotMatch(rule(css, ".stage-is-live .parent-bar"), /pointer-events/);
    assert.match(css, /@media \(max-width: 760px\) \{\s*\.stage-is-live \.theater-header \{ padding-left: 52px;/);
  });

  it("Dhol: the start card on a sideways phone leaves room for both buttons on the left", async () => {
    const css = await read("dhol/dhol.css");
    assert.match(css, /\.start \{ padding: 12px 64px 12px calc\(max\(10px, env\(safe-area-inset-left\)\) \+ 106px\); \}/);
  });

  it("A to Z: the little sun stays on the right, away from the bar", async () => {
    const css = await read("style.css");
    assert.doesNotMatch(css, /\.little-sun \{ right: auto; left/);
  });
});

describe("2. every grown-up button still needs a double tap", () => {
  for (const page of PAGES) {
    it(`${page.name}: each button in the bar opens on a double tap`, async () => {
      const ids = buttonIds(await bar(page));
      assert.ok(ids.length >= 2, page.name);
      const js = await read(page.js);
      for (const id of ids) {
        const name = page.name === "A to Z" ? ABC_VARS[id] : id;
        assert.ok(name, `${page.name}: ${id} is a known button`);
        assert.match(js, page.gate(name), `${page.name}: ${id}`);
      }
    });
  }

  it("A to Z: mute has no one-tap path left and says it needs a double tap", async () => {
    const js = await read("script.js");
    assert.doesNotMatch(js, /muteBtn\.addEventListener\("click"/);
    assert.match(js, /doubleTapButton\(muteBtn, toggleMute, document\.getElementById\("muteHint"\)\)/);
    const nav = await bar(PAGES[0]);
    assert.match(nav, /<button id="muteBtn" class="parent-pill tap-pill" type="button" aria-label="Grown-ups: double tap to mute"/);
    assert.match(nav, /<span id="muteHint" class="pill-hint" role="status" hidden>/);
  });
});

describe("3. the home tiles match", () => {
  async function tiles() {
    const html = await read("index.html");
    const splash = between(html, '<div class="play-areas"', '<p class="home-promise">');
    return splash.split(/(?=<(?:a|button) id="[^"]+" class="play-tile )/).slice(1);
  }

  it("every tile is built the same way: picture, name, Hindi name", async () => {
    const all = await tiles();
    assert.equal(all.length, 5);
    for (const t of all) {
      const visible = [...t.matchAll(/<span class="(play-tile-[a-z-]+(?: [a-z-]+)*)"/g)].map((m) => m[1].split(" ")[0]);
      assert.deepEqual(visible, ["play-tile-art", "play-tile-name", "play-tile-line"], t.slice(0, 80));
      assert.match(t, /<span class="play-tile-line play-tile-line--hi" lang="hi">[^<]+<\/span>/);
    }
  });

  it("Meadow Day keeps its warm line for screen readers, off the tile's face", async () => {
    const [meadow] = await tiles();
    assert.match(meadow, /<span class="sr-only">A meadow your child plays with you, in Hindi and English, in your family's own voices\.<\/span>/);
  });

  it("rows share one height, and each part of a tile has a set height", async () => {
    const css = await read("style.css");
    const grid = rule(css, ".play-areas");
    assert.match(grid, /grid-template-columns: repeat\(6, minmax\(0, 1fr\)\)/);
    // Five tiles: three on top, two centred below, all the same size.
    assert.match(css, /\.play-areas > \.play-tile \{ grid-column: span 2; \}/);
    assert.match(css, /\.play-areas > \.play-tile:nth-child\(4\):nth-last-child\(2\) \{ grid-column: 2 \/ span 2; \}/);
    assert.match(grid, /grid-auto-rows: 1fr/);
    assert.match(grid, /--tile-art: /);
    const tile = rule(css, ".play-tile");
    assert.match(tile, /height: 100%/);
    assert.match(tile, /grid-template-rows: minmax\(0, 1fr\) auto auto/);
    assert.match(rule(css, ".play-tile-art"), /height: var\(--tile-art\)/);
    assert.match(rule(css, ".play-tile-name"), /min-height: 2\.2em/);
    assert.match(rule(css, ".play-tile-line"), /white-space: nowrap/);
  });

  it("no tile gets its own name size, picture-box size or extra lines", async () => {
    const css = await read("style.css");
    assert.doesNotMatch(css, /\.play-tile--(meadow|rhymes|dhol|abc) \.play-tile-(name|line|art) \{[^}]*(font-size|height|display)/);
    assert.doesNotMatch(css, /\.play-tile--wide/);
  });

  it("the landscape row of five uses the same parts, only smaller", async () => {
    const css = await read("style.css");
    const land = between(css, "@media (orientation: landscape) and (max-height: 560px) {\n  .splash--home", "\n}\n");
    assert.match(land, /\.play-areas \{ --tile-art: [^;]+; grid-template-columns: repeat\(5, minmax\(0, 1fr\)\)/);
    assert.doesNotMatch(land, /\.tile-friend|\.tile-prop|\.tile-dhol|\.play-tile--meadow/);
  });
});

describe("4. Hindi titles as clear as English ones", () => {
  it("Hindi gets Devanagari fonts with a real bold, without outweighing a page's own fonts", async () => {
    const css = await read("meadow/top-bar.css");
    assert.match(css, /--tr-hindi-font: [^;]*"Kohinoor Devanagari", "Noto Sans Devanagari"/);
    assert.match(rule(css, ':where([lang|="hi"])'), /font-family: var\(--tr-hindi-font\)/);
    assert.match(rule(css, ':where(button)[lang|="hi"]'), /font-family: var\(--tr-hindi-font\)/);
    const rhymes = await read("rhymes/rhymes.css");
    assert.match(rhymes, /\.rhyme-card\[lang\|="hi"\] \{ font-family: var\(--tr-hindi-font, inherit\); \}/);
  });

  it("Rhymes: Hindi titles are full strength and a little larger", async () => {
    const css = await read("rhymes/rhymes.css");
    assert.doesNotMatch(rule(css, ".list-title-hi"), /opacity/);
    assert.doesNotMatch(rule(css, ".big-btn span"), /opacity/);
    assert.match(css, /\.rhyme-card\[lang\|="hi"\] \.rhyme-card-name \{ font-size: clamp\(17px, 4\.8vw, 22px\)/);
    assert.match(css, /\.play-title\[lang\|="hi"\] \{ font-size: clamp\(22px, 6vw, 30px\)/);
    const app = await read("rhymes/js/app.mjs");
    assert.match(app, /b\.lang = r\.lang;/, "cards carry their language");
    assert.match(app, /\$\("playTitle"\)\.lang = r\.lang;/, "the title carries its language");
  });

  it("Dhol and the home page: no dimmed Hindi", async () => {
    const dhol = await read("dhol/dhol.css");
    assert.doesNotMatch(rule(dhol, ".start-title span"), /opacity/);
    assert.doesNotMatch(rule(dhol, ".play-btn span"), /opacity/);
    const home = await read("style.css");
    assert.doesNotMatch(rule(home, ".home-ask span"), /opacity/);
    assert.doesNotMatch(rule(home, ".play-tile-line"), /opacity/);
  });
});

describe("5. the sunset buttons match", () => {
  it("both start with a picture and end with ': double tap'", async () => {
    const html = await read("meadow/index.html");
    const night = between(html, '<div class="night-gates">', "</div>");
    const labels = [...night.matchAll(/<span class="gate-label">([^<]+)<\/span>/g)].map((m) => m[1]);
    assert.deepEqual(labels, ["🔁 Play again: double tap", "🏠 Home: double tap"]);
    assert.equal((night.match(/class="gate-btn gate-btn--night"/g) || []).length, 2);
  });

  it("both have one set width and height", async () => {
    const css = await read("meadow/meadow.css");
    const btn = rule(css, ".gate-btn--night");
    assert.match(btn, /width: min\(270px, 88vw\)/);
    assert.match(btn, /height: 52px/);
    assert.match(btn, /flex: 0 0 auto/);
    assert.match(btn, /justify-content: center/);
  });
});

describe("6. nothing new talks to the internet; phones get the new files", () => {
  it("the shared file loads nothing from anywhere", async () => {
    const css = await read("meadow/top-bar.css");
    assert.doesNotMatch(css, /@import|url\(|https?:/);
  });

  it("every page keeps its same-site-only rules and links the shared file by a relative path", async () => {
    for (const page of PAGES) {
      const html = await read(page.html);
      assert.match(html, /<meta http-equiv="Content-Security-Policy" content="default-src 'self';/);
      assert.match(html, new RegExp(`<link rel="stylesheet" href="${page.sheet.replace(/\./g, "\\.")}\\?v=\\d+">`));
    }
  });

  it("all four pages ask for the same version of the shared file", async () => {
    const versions = new Set();
    for (const page of PAGES) versions.add((await read(page.html)).match(/top-bar\.css\?v=(\d+)/)[1]);
    assert.equal(versions.size, 1, [...versions].join(", "));
  });

  it("Meadow Day's offline copy has the shared file and the new versions", async () => {
    const [sw, meadow] = await Promise.all([read("meadow/sw.js"), read("meadow/index.html")]);
    const bar = meadow.match(/href="top-bar\.css\?v=(\d+)"/)[1];
    assert.ok(sw.includes(`"./top-bar.css?v=${bar}"`), "offline copy matches the page");
    assert.ok(+sw.match(/meadow-day-v(\d+)/)[1] >= 28);
    const v = meadow.match(/meadow\.css\?v=(\d+)/)[1];
    assert.ok(+v >= 17);
    assert.ok(sw.includes(`"./meadow.css?v=${v}"`));
  });

  it("the other pages ask for their new stylesheets", async () => {
    const [home, rhymes, dhol] = await Promise.all([read("index.html"), read("rhymes/index.html"), read("dhol/index.html")]);
    assert.ok(+home.match(/style\.css\?v=(\d+)/)[1] >= 19);
    assert.ok(+home.match(/script\.js\?v=(\d+)/)[1] >= 18);
    assert.ok(+rhymes.match(/rhymes\.css\?v=(\d+)/)[1] >= 5);
    assert.ok(+dhol.match(/dhol\.css\?v=(\d+)/)[1] >= 5);
  });
});
