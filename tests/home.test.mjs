import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import path from "node:path";
import vm from "node:vm";
import { fileURLToPath } from "node:url";

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");

describe("home page buttons", () => {
  it("has a Meadow Day button that links to the meadow", async () => {
    const html = await readFile(path.join(root, "index.html"), "utf8");
    const link = html.match(/<a id="meadowDayLink"[^>]*>([\s\S]*?)<\/a>/);
    assert.ok(link, "index.html should have the Meadow Day link");
    assert.match(link[0], /href="meadow\/"/);
    assert.match(link[1], /Meadow Day/);
  });

  it("keeps the Meadow Day label when the rhymes labels are set", async () => {
    // Before the fix, script.js wrote "Rhymes & songs" into every
    // .stories-launch-text, so on a phone both buttons read "Rhymes & songs".
    const src = await readFile(path.join(root, "script.js"), "utf8");
    const at = src.indexOf('querySelectorAll(".stories-launch-text")');
    assert.ok(at > 0);
    const body = src.slice(at, at + 400);
    assert.match(body, /closest\("\.meadow-day-launch"\)\)\s*return/);
  });

  it("never takes over taps on the Meadow Day link", async () => {
    const src = await readFile(path.join(root, "script.js"), "utf8");
    assert.ok(!src.includes("meadowDayLink"));
    assert.ok(!src.includes("meadow-day-launch\")?.addEventListener"));
  });

  it("asks for the new script after a change", async () => {
    const html = await readFile(path.join(root, "index.html"), "utf8");
    const v = Number(html.match(/script\.js\?v=(\d+)/)[1]);
    assert.ok(v >= 10);
  });
});

// Runs meadow/sw.js with a tiny fake browser and returns its fetch handler.
async function loadWorker() {
  const src = await readFile(path.join(root, "meadow/sw.js"), "utf8");
  const handlers = {};
  const store = new Map();
  const cache = {
    match: async (req) => store.get(typeof req === "string" ? req : req.url),
    put: async (req, res) => void store.set(req.url, res),
    addAll: async () => {}
  };
  const ctx = {
    self: {
      location: { origin: "https://toddlerclicks.com" },
      addEventListener: (type, fn) => (handlers[type] = fn),
      skipWaiting: () => {},
      clients: { claim: () => {} }
    },
    caches: { open: async () => cache, keys: async () => [], delete: async () => true },
    fetch: async () => { throw new Error("no network set"); },
    Request: class { constructor(url) { this.url = url; } },
    Response: { error: () => ({ status: 0, error: true }) },
    URL
  };
  vm.runInNewContext(src, ctx);
  async function request(url, mode = "same-origin") {
    let answer;
    handlers.fetch({ request: { method: "GET", url, mode }, respondWith: (p) => (answer = p) });
    return answer;
  }
  return { ctx, store, request };
}

const page = (body, status = 200) => ({ ok: status < 300, status, type: "basic", body, clone() { return this; } });

describe("Meadow Day offline copy", () => {
  it("serves the newest page when online, even with an old copy saved", async () => {
    const w = await loadWorker();
    w.store.set("https://toddlerclicks.com/meadow/", page("old page"));
    w.ctx.fetch = async () => page("new page");
    const res = await w.request("https://toddlerclicks.com/meadow/", "navigate");
    assert.equal(res.body, "new page");
    assert.equal(w.store.get("https://toddlerclicks.com/meadow/").body, "new page");
  });

  it("falls back to the saved copy when offline", async () => {
    const w = await loadWorker();
    w.store.set("https://toddlerclicks.com/meadow/", page("saved page"));
    w.ctx.fetch = async () => { throw new TypeError("offline"); };
    const res = await w.request("https://toddlerclicks.com/meadow/", "navigate");
    assert.equal(res.body, "saved page");
  });

  it("does not save partial audio responses", async () => {
    const w = await loadWorker();
    w.ctx.fetch = async () => page("part", 206);
    await w.request("https://toddlerclicks.com/sounds/c-cat.mp3");
    assert.equal(w.store.size, 0);
  });

  it("reloads into a new version only from the start screen", async () => {
    const app = await readFile(path.join(root, "meadow/js/app.mjs"), "utf8");
    assert.match(app, /controllerchange/);
    assert.match(app, /\$\("start"\)\.classList\.contains\("is-active"\)/);
    assert.match(app, /updateViaCache: "none"/);
  });
});

describe("home page opens on Meadow Day", () => {
  async function splashHtml() {
    const html = await readFile(path.join(root, "index.html"), "utf8");
    const start = html.indexOf('<div id="splash"');
    const end = html.indexOf('<main id="stage"');
    assert.ok(start > 0 && end > start, "index.html should have the splash before the stage");
    return { html, splash: html.slice(start, end) };
  }

  it("puts Meadow Day first, before the sound board and rhymes", async () => {
    const { splash } = await splashHtml();
    const meadow = splash.indexOf('id="meadowDayLink"');
    const sounds = splash.indexOf('id="startBtn"');
    const rhymes = splash.indexOf('id="rhymesLink"');
    assert.ok(meadow > 0, "Meadow Day link is on the home screen");
    assert.ok(sounds > meadow, "A to Z sounds come after Meadow Day");
    assert.ok(rhymes > meadow, "rhymes come after Meadow Day");
  });

  it("says what Meadow Day is in one warm line, in English and Hindi", async () => {
    const { splash } = await splashHtml();
    const link = splash.match(/<a id="meadowDayLink"[^>]*>([\s\S]*?)<\/a>/)[1];
    assert.match(link, /plays with you/);
    assert.match(link, /Hindi and English/);
    assert.match(link, /family's own voices/);
    assert.match(link, /lang="hi"/);
  });

  it("shows the privacy promise on the home screen", async () => {
    const { splash } = await splashHtml();
    const promise = splash.match(/<p class="home-promise">([\s\S]*?)<\/p>/);
    assert.ok(promise, "home screen has the promise line");
    assert.match(promise[1], /No ads/);
    assert.match(promise[1], /no sign-up/);
    assert.match(promise[1], /recordings stay on your phone/);
  });

  it("keeps the A to Z sound board and rhymes one tap away", async () => {
    const { html, splash } = await splashHtml();
    assert.match(splash, /<button id="startBtn"[^>]*>[\s\S]*?A to Z animal sounds/);
    assert.match(splash, /<a id="rhymesLink"[^>]*href="rhymes\/"[^>]*>[\s\S]*?Rhymes &amp; songs/);
    assert.match(html, /<main id="stage"/);
    assert.match(html, /<div id="keyboard"/);
    assert.match(html, /<div id="storiesModal"/);
  });

  it("no longer calls the site a sound board in its title and description", async () => {
    const { html } = await splashHtml();
    const title = html.match(/<title>([^<]*)<\/title>/)[1];
    const desc = html.match(/<meta name="description" content="([^"]*)"/)[1];
    // Dec 21: the title leads with what parents search for, not a game name.
    assert.match(title, /toddler games/i);
    assert.match(desc, /^Free games for toddlers/);
    assert.ok(!/sound board/i.test(title + desc));
    assert.ok(desc.length >= 80 && desc.length <= 200, "description fits search results");
  });

  it("asks for the new stylesheet", async () => {
    const { html } = await splashHtml();
    const v = Number(html.match(/style\.css\?v=(\d+)/)[1]);
    assert.ok(v >= 11);
  });

  it("lets grown-ups in Meadow Day get back to the home screen", async () => {
    const html = await readFile(path.join(root, "meadow/index.html"), "utf8");
    assert.match(html, /<a id="footHome" class="foot-link" href="\.\.\/">🏠 Home page<\/a>/);
  });
});

describe("Meadow Day start screen shows where to tap", () => {
  it("has a big Play button under the title, with a tapping-hand hint", async () => {
    const html = await readFile(path.join(root, "meadow/index.html"), "utf8");
    const start = html.slice(html.indexOf('<section id="start"'), html.indexOf("</section>"));
    assert.match(start, /<button id="playGo"[^>]*>[\s\S]*?Play[\s\S]*?खेलें/);
    assert.match(start, /class="tap-hand"/);
    assert.ok(start.indexOf('id="playGo"') > start.indexOf("start-title"), "Play comes after the title");
  });

  it("starts play from the Play button, the sun, the friends or a tap anywhere but the grown-ups button", async () => {
    const src = await readFile(path.join(root, "meadow/js/app.mjs"), "utf8");
    assert.match(src, /\$\("playGo"\)\.addEventListener\("pointerdown", onPlay\)/);
    assert.match(src, /playBtn\.addEventListener\("pointerdown", onPlay\)/);
    const any = src.match(/\$\("start"\)\.addEventListener\("pointerdown", \(e\) => \{([\s\S]*?)\}\);/);
    assert.ok(any, "the start screen listens for a tap anywhere");
    assert.match(any[1], /\.gate-btn/);
    assert.match(any[1], /onPlay\(e\)/);
    const friend = src.slice(src.indexOf('f.className = "start-friend"'), src.indexOf("startFriends.appendChild(f)"));
    assert.match(friend, /onPlay\(/);
  });

  it("asks phones for the new start screen", async () => {
    const html = await readFile(path.join(root, "meadow/index.html"), "utf8");
    const sw = await readFile(path.join(root, "meadow/sw.js"), "utf8");
    const css = html.match(/meadow\.css\?v=(\d+)/)[1];
    const app = html.match(/js\/app\.mjs\?v=(\d+)/)[1];
    assert.ok(Number(css) >= 4 && Number(app) >= 10);
    assert.ok(sw.includes(`./meadow.css?v=${css}`) && sw.includes(`./js/app.mjs?v=${app}`));
    assert.ok(Number(sw.match(/meadow-day-v(\d+)/)[1]) >= 10);
  });
});
