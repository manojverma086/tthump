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
