/* =========================================================
   Browser check: console errors and tap speed on a slow phone.

   Opens Home, Meadow Day, Rhymes, A to Z and Dhol in headless Chromium
   at a phone size with a 4x CPU slowdown (Chrome's "slow phone"
   setting), plays each one with real taps, and reports:
     - every console error or warning, uncaught error, failed or 4xx/5xx
       request on the page, and
     - how long each tap takes to show its reaction (the next frame after
       the tap, and the browser's own Event Timing figure).
   Home is also opened on smaller and shorter phones, a phone on its side
   and with "reduce motion", to check the five play tiles stay fully on
   screen with nothing on top of them, and that no walking dino ever comes
   within reach of a tile, the words or the parents' link. The train of
   friends is waited for, and its engine and wagons are tapped. With --shots
   <folder> it saves a picture of the home page at each size.

   Only the site's own files are served, from this folder. Any request to
   another address is blocked and reported, so the check also proves the
   game talks to nobody else.

   Needs Playwright with Chromium (not a dependency of the game itself):
     npm install --no-save playwright && npx playwright install chromium
     node tests/browser/page-check.mjs [--json out.json] [--md out.md] [--root folder]
   Exit code 1 when a page logs an error or warning, makes an outside
   request or can't be played; a tap taking 100 ms or more to react is
   flagged as a warning.
   ========================================================= */

import http from "node:http";
import { readFile, stat, writeFile, appendFile, mkdir } from "node:fs/promises";
import { extname, join, normalize, dirname, resolve, sep } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = normalize(join(dirname(fileURLToPath(import.meta.url)), "..", ".."));
const CPU_SLOWDOWN = 4;
const TAP_LIMIT_MS = 100;

const TYPES = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".mjs": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".json": "application/json",
  ".webmanifest": "application/manifest+json",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".ico": "image/x-icon",
  ".mp3": "audio/mpeg",
  ".wav": "audio/wav",
  ".txt": "text/plain; charset=utf-8",
  ".xml": "application/xml"
};

/** A tiny static file server for the repo, like GitHub Pages serves it. */
export function startServer(root = ROOT) {
  const server = http.createServer(async (req, res) => {
    try {
      let path = decodeURIComponent(new URL(req.url, "http://x").pathname);
      let file = normalize(join(root, path));
      if (file !== root && !file.startsWith(root + sep)) throw new Error("outside");
      let info = await stat(file).catch(() => null);
      if (info && info.isDirectory()) {
        if (!path.endsWith("/")) {
          res.writeHead(301, { Location: path + "/" });
          return res.end();
        }
        file = join(file, "index.html");
        info = await stat(file).catch(() => null);
      }
      if (!info) {
        res.writeHead(404, { "Content-Type": "text/plain" });
        return res.end("Not found");
      }
      const body = await readFile(file);
      res.writeHead(200, {
        "Content-Type": TYPES[extname(file).toLowerCase()] || "application/octet-stream",
        "Cache-Control": "no-cache"
      });
      res.end(body);
    } catch {
      res.writeHead(400);
      res.end();
    }
  });
  return new Promise((resolve) => server.listen(0, () => resolve(server)));
}

/* Runs in the page before its own scripts: times every tap. */
function tapTimer() {
  window.__taps = [];
  window.__events = [];
  addEventListener(
    "pointerdown",
    (e) => {
      const t0 = e.timeStamp;
      const t = e.target;
      const what = t && t.nodeType === 1 ? (t.id ? "#" + t.id : t.tagName.toLowerCase() + (t.className && typeof t.className === "string" ? "." + t.className.trim().split(/\s+/)[0] : "")) : "?";
      // The first frame drawn after the page's own tap handlers have run.
      requestAnimationFrame(() => setTimeout(() => window.__reportTap && window.__reportTap(what, performance.now() - t0), 0));
    },
    { capture: true, passive: true }
  );
  // For a tap that changes the whole screen: when the new screen is drawn.
  addEventListener(
    "pointerdown",
    (e) => {
      const ready = window.__screenReady;
      if (!ready) return;
      window.__screenReady = null;
      const t0 = e.timeStamp;
      const loop = () => {
        if (ready()) setTimeout(() => window.__reportScreen && window.__reportScreen(performance.now() - t0), 0);
        else if (performance.now() - t0 < 5000) requestAnimationFrame(loop);
      };
      requestAnimationFrame(loop);
    },
    { capture: true, passive: true }
  );
  try {
    new PerformanceObserver((list) => {
      for (const e of list.getEntries()) {
        if (e.interactionId && window.__reportEvent) window.__reportEvent(e.name, e.duration);
      }
    }).observe({ type: "event", durationThreshold: 16, buffered: true });
  } catch {
    /* Event Timing not available */
  }
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function tapEl(page, handle) {
  try {
    // Buttons that pulse never count as "stable", so scroll with plain DOM.
    await handle.evaluate((el) => {
      const r = el.getBoundingClientRect();
      if (r.bottom > innerHeight || r.top < 0) el.scrollIntoView({ block: "center" });
    });
    const box = await handle.boundingBox();
    if (!box || box.width < 2 || box.height < 2) return false;
    await page.touchscreen.tap(box.x + box.width / 2, box.y + box.height / 2);
    return true;
  } catch {
    return false;
  }
}

const LOG = [];

/* The next tap changes the screen: time until `readyExpr` is true and drawn. */
async function expectScreen(page, readyExpr) {
  await page.evaluate((src) => {
    window.__screenReady = new Function("return " + src);
  }, readyExpr);
}
const TRACES = [];

/* A grown-up's double tap: two taps 150 ms apart. */
async function doubleTap(page, selector, wait = 1200) {
  const el = await page.$(selector);
  if (!el || !(await el.isVisible().catch(() => false))) {
    LOG.push(`  ${selector}: no double tap, not visible`);
    return;
  }
  LOG.push(`  double tap ${selector}`);
  await tapEl(page, el);
  await sleep(150);
  await tapEl(page, el);
  await sleep(wait);
}

/* Records what the browser spent its time on during one tap. */
async function tracedTap(page, selector, label, wait = 1500) {
  const browser = page.context().browser();
  await browser.startTracing(page, { categories: ["devtools.timeline", "disabled-by-default-devtools.timeline"] });
  await tapAll(page, selector, 1, wait);
  const buf = await browser.stopTracing();
  try {
    const { traceEvents } = JSON.parse(buf.toString());
    const totals = {};
    for (const e of traceEvents) {
      if (e.ph !== "X" || !e.dur) continue;
      const key = e.name === "FunctionCall" || e.name === "EvaluateScript" || e.name === "v8.compile" ? e.name : e.name;
      totals[key] = (totals[key] || 0) + e.dur / 1000;
    }
    const top = Object.entries(totals)
      .filter(([n]) => /^(FunctionCall|EventDispatch|UpdateLayoutTree|Layout|Paint|PrePaint|Layerize|Commit|ParseHTML|EvaluateScript|v8\.compile|TimerFire|FireAnimationFrame|HitTest|RunMicrotasks|PaintImage|Decode|RasterTask|ScheduleStyleRecalculation|IntersectionObserverController::computeIntersections|UpdateLayerTree|CompositeLayers|ParseAuthorStyleSheet|InvalidateLayout|MajorGC|MinorGC|V8.GC_SCAVENGER|BlinkGC.AtomicPhase)$/.test(n))
      .sort((a, b) => b[1] - a[1])
      .slice(0, 12)
      .map(([n, ms]) => `${n} ${Math.round(ms)}ms`);
    TRACES.push(`${label}: ${top.join(", ")}`);
  } catch (err) {
    TRACES.push(`${label}: trace unreadable (${err.message})`);
  }
}
async function tapAll(page, selector, max, gap = 700) {
  let n = 0;
  for (let i = 0; i < max; i++) {
    const els = await page.$$(selector);
    const visible = [];
    for (const el of els) if (await el.isVisible().catch(() => false)) visible.push(el);
    if (!visible.length) {
      LOG.push(`  ${selector}: none visible (${els.length} in page)`);
      break;
    }
    LOG.push(`  tap ${selector}`);
    if (await tapEl(page, visible[i % visible.length])) n++;
    else LOG.push(`  ${selector}: tap failed`);
    await sleep(gap);
  }
  return n;
}

/* Home: every play tile is fully on screen, and nothing (the dino jungle
   included) sits on top of any part of it. Then the walk is stopped at
   eight points along each dino's way, and at each one no dino (with room
   for its hop) may reach a tile, a line of words or the parents' link. */
async function checkHomeLayout(page, problems) {
  await page.waitForSelector("#jungle .dino", { state: "attached", timeout: 5000 }).catch(() => problems.push("home: the dinos did not appear"));
  await sleep(300);
  const issues = await page.evaluate(async () => {
    const out = [];
    const splash = document.getElementById("splash");
    const jungle = document.getElementById("jungle");
    for (const tile of document.querySelectorAll(".play-tile")) {
      const r = tile.getBoundingClientRect();
      const name = tile.id || tile.className;
      if (r.top < 0 || r.left < 0 || r.bottom > innerHeight + 0.5 || r.right > innerWidth + 0.5) {
        out.push(`${name} is not fully on screen (${Math.round(r.top)} to ${Math.round(r.bottom)} of ${innerHeight})`);
        continue;
      }
      for (const [fx, fy] of [[0.5, 0.5], [0.1, 0.1], [0.9, 0.1], [0.1, 0.9], [0.9, 0.9]]) {
        const hit = document.elementFromPoint(r.left + r.width * fx, r.top + r.height * fy);
        if (!hit || !tile.contains(hit)) out.push(`${name} is covered at ${fx},${fy} by ${hit ? hit.className || hit.tagName : "nothing"}`);
      }
    }
    if (!jungle || jungle.hidden) {
      out.push(`note: no room for the jungle at ${innerWidth}x${innerHeight}, so it is hidden`);
      return out;
    }
    const content = [...splash.children].filter(
      (el) => el !== jungle && !el.classList.contains("splash-sky") && el.getClientRects().length
    );
    const anims = jungle.getAnimations({ subtree: true });
    const walks = anims.filter((a) => a.animationName === "dino-walk");
    const frames = walks.length ? 8 : 1;
    for (let f = 0; f < frames; f++) {
      for (const a of walks) {
        a.pause();
        a.currentTime = (a.effect.getComputedTiming().duration * f) / frames;
      }
      for (const dino of jungle.querySelectorAll(".dino")) {
        const d = dino.getBoundingClientRect();
        if (!d.width) continue;
        const top = d.top - d.height * 0.16 - 8; // its hop, and a little room
        for (const el of content) {
          const c = el.getBoundingClientRect();
          if (d.left < c.right && d.right > c.left && top < c.bottom && d.bottom > c.top) {
            out.push(`the ${dino.dataset.dino} dino comes within reach of ${el.id || el.className} (step ${f + 1} of ${frames})`);
          }
        }
      }
    }
    for (const a of walks) a.play();
    return [...new Set(out)];
  });
  for (const i of issues) {
    if (i.startsWith("note:")) LOG.push("  " + i.slice(6));
    else problems.push("home layout: " + i);
  }
}

/* Digger yard: the machines and the house are on screen and take their own
   taps; nine scoops, with the truck's trips between loads, build a house
   that three friends move into. With less motion nothing swings or drives. */
async function until(page, fn, timeout) {
  // page.waitForFunction would need eval, which the pages' policy refuses.
  for (const end = Date.now() + timeout; Date.now() < end; await sleep(100)) {
    if (await page.evaluate(fn).catch(() => false)) return true;
  }
  return false;
}

async function checkDigger(page, problems, { label, calm = false } = {}) {
  const issues = await page.evaluate(() => {
    const out = [];
    for (const id of ["digger", "truck", "sand", "mixer", "site"]) {
      const el = document.getElementById(id);
      const r = el && el.getBoundingClientRect();
      if (!r || !r.width) { out.push(`${id} is missing`); continue; }
      if (r.left < -0.5 || r.right > innerWidth + 0.5 || r.top < -0.5 || r.bottom > innerHeight + 0.5) out.push(`${id} is not fully on screen`);
      if (id === "site") continue;
      const hit = document.elementFromPoint(r.left + r.width / 2, r.top + r.height * 0.6);
      if (!hit || !el.contains(hit)) out.push(`${id} is covered in the middle by ${hit ? hit.id || hit.className.baseVal || hit.className || hit.tagName : "nothing"}`);
    }
    return out;
  });
  for (const i of issues) problems.push(`digger yard ${label}: ${i}`);
  let scoops = 0;
  for (let i = 0; i < 24; i++) {
    const done = await page.$eval("#site", (el) => el.classList.contains("is-done")).catch(() => false);
    if (done) break;
    await until(page, () => { const t = document.getElementById("truck"); return !t.classList.contains("is-trip") && t.dataset.load !== "3" && !document.getElementById("yard").classList.contains("is-scooping"); }, 8000);
    if (i === 1 && calm) {
      await tapAll(page, "#digger", 1, 300);
      scoops++;
      const moving = await page.evaluate(() => ["arm", "digger"].reduce((n, id) => n + document.getElementById(id).getAnimations({ subtree: true }).length, 0));
      if (moving) problems.push(`digger yard ${label}: ${moving} arm or digger animations running with less motion`);
      continue;
    }
    await tapAll(page, "#digger", 1, 300);
    scoops++;
  }
  if (!(await until(page, () => document.getElementById("site").classList.contains("is-done"), 8000))) problems.push(`digger yard ${label}: no house after ${scoops} digger taps`);
  const friends = await page.$$eval("#site .house-friend", (els) => els.filter((el) => el.getClientRects().length && getComputedStyle(el).visibility !== "hidden" && +getComputedStyle(el).opacity > 0).length).catch(() => 0);
  if (friends !== 3) problems.push(`digger yard ${label}: ${friends} friends in the house, not 3`);
  LOG.push(`  digger yard ${label}: ${scoops} digger taps built a house with ${friends} friends`);
  await tapAll(page, "#site .house-friend", 3, 500);
  await tapAll(page, "#mixer", 1, 600);
  await tapAll(page, "#truck", 1, 600);
}

/* Hide and seek: a peeking tail must be on screen and every part of it
   must take a tap for its own hiding place, whichever place the friend
   hides in. Each place is tried in turn (as js/app.mjs showTail does it:
   the tail goes on the left where the right has no room), then the live
   round's tail is tapped at its tip and must find the friend. */
async function checkTails(page, problems, label) {
  const issues = await page.evaluate(() => {
    const out = [];
    const spots = [...document.querySelectorAll("#spots .spot")];
    const live = spots.find((s) => s.classList.contains("peeking"));
    if (!live) return ["no tail peeking out"];
    const art = live.querySelector(".peeker").innerHTML;
    const keep = spots.map((s) => [s.className, s.querySelector(".peeker").innerHTML]);
    spots.forEach((spot, i) => {
      spots.forEach((s) => s.classList.remove("peeking", "peek-left"));
      spot.querySelector(".peeker").innerHTML = art;
      spot.classList.add("peeking");
      const r = spot.getBoundingClientRect();
      if (r.right + r.width * 0.26 > innerWidth - 4) spot.classList.add("peek-left");
      const peeker = spot.querySelector(".peeker");
      peeker.style.animation = "none"; // measured at rest
      const b = peeker.getBoundingClientRect();
      const left = spot.classList.contains("peek-left");
      for (const fx of [0.62, 0.75, 0.9]) {
        for (const fy of [0.6, 0.75, 0.92]) {
          const x = b.left + b.width * (left ? 1 - fx : fx);
          const y = b.top + b.height * fy;
          if (x < 0 || x > innerWidth || y < 0 || y > innerHeight) {
            out.push(`place ${i + 1}: part of the tail is off the screen`);
            continue;
          }
          const hit = document.elementFromPoint(x, y);
          if (!hit || !spot.contains(hit)) out.push(`place ${i + 1}: a tap on the tail lands on ${hit ? hit.closest(".spot") ? "another hiding place" : hit.className || hit.tagName : "nothing"}`);
        }
      }
      peeker.style.animation = "";
    });
    spots.forEach((s, i) => {
      s.className = keep[i][0];
      s.querySelector(".peeker").innerHTML = keep[i][1];
    });
    return [...new Set(out)];
  });
  for (const i of issues) problems.push(`meadow ${label}: ${i}`);
  // Now the real thing: a tap on the tip of the live tail finds the friend.
  const tip = await page.evaluate(() => {
    const spot = document.querySelector("#spots .spot.peeking");
    if (!spot) return null;
    const b = spot.querySelector(".peeker").getBoundingClientRect();
    const left = spot.classList.contains("peek-left");
    return { x: b.left + b.width * (left ? 0.2 : 0.8), y: b.top + b.height * 0.8 };
  });
  if (!tip) return;
  LOG.push(`  tap the tail (${label})`);
  await page.touchscreen.tap(tip.x, tip.y);
  await sleep(1200);
  const found = await page.$$eval("#spots .spot.reveal", (els) => els.length);
  if (!found) problems.push(`meadow ${label}: a tap on the tail did not find the friend`);
}

/* The train of friends: it comes into the jungle, stops in the middle,
   and every car takes a tap: a wagon's rider pops up with its name on
   the wagon, the engine puffs. Nothing of the train, a popped-up rider
   included, may reach the tiles, the words or the parents' link, and
   the names stay on screen. On a screen with no room it never comes. */
async function checkTrain(page, problems, { expect = "auto", calm = false } = {}) {
  if (expect === "auto") {
    // It comes when the jungle is shown and at least 90 px tall (TRAIN_MIN_JUNGLE),
    // which depends on the phone's font as well as its size.
    const jh = await page.evaluate(() => {
      const jungle = document.getElementById("jungle");
      return jungle && !jungle.hidden ? parseFloat(getComputedStyle(jungle).height) || 0 : 0;
    });
    expect = jh >= 90;
    LOG.push(`  jungle ${Math.round(jh)} px tall: ${expect ? "a train should come" : "no room for a train"}`);
  }
  const came = await page.waitForSelector(".train.is-stopped", { timeout: expect ? 20000 : 14000 }).then(() => true).catch(() => false);
  if (!expect) {
    if (came || (await page.$(".train"))) problems.push("home: the train came on a screen with no room for it");
    else LOG.push("  no train: no room for it, as expected");
    return;
  }
  if (!came) {
    problems.push("home: the train of friends did not come and stop");
    return;
  }
  if (calm) {
    await sleep(500); // its 0.3 s fade in is over
    const moving = await page.evaluate(() =>
      [...document.querySelectorAll(".train, .train *")].reduce((n, el) => n + el.getAnimations().length, 0)
    );
    if (moving) problems.push(`home with less motion: ${moving} train animations running`);
  }
  const cars = await page.$$eval(".train .train-btn", (els) => els.length);
  const wagons = (await page.evaluate(() => innerWidth)) < 400 ? 2 : 3;
  if (cars !== wagons + 1) problems.push(`home: the train has ${cars} cars, not an engine and ${wagons} wagons`);
  for (let i = 0; i < cars; i++) {
    const spot = await page.evaluate((i) => {
      const btn = document.querySelectorAll(".train .train-btn")[i];
      const r = btn.getBoundingClientRect();
      for (const [fx, fy] of [[0.5, 0.7], [0.3, 0.8], [0.7, 0.8]]) {
        const x = r.left + r.width * fx;
        const y = r.top + r.height * fy;
        const hit = document.elementFromPoint(x, y);
        if (hit && btn.contains(hit)) return { x, y };
      }
      return null;
    }, i);
    if (!spot) {
      problems.push(`home: train car ${i + 1} can't be tapped (something is on top of it)`);
      continue;
    }
    LOG.push(`  tap train car ${i + 1}`);
    await page.touchscreen.tap(spot.x, spot.y);
    await sleep(400);
    const after = await page.evaluate((i) => {
      const btn = document.querySelectorAll(".train .train-btn")[i];
      const board = btn.querySelector(".car-board").getBoundingClientRect();
      const reach = [btn, ...btn.querySelectorAll(".coach-rider, .car-board, .train-puff")].map((el) => el.getBoundingClientRect());
      const splash = document.getElementById("splash");
      const jungle = document.getElementById("jungle");
      const above = [...splash.children].filter((el) => el !== jungle && !el.classList.contains("splash-sky") && el.getClientRects().length);
      const ceiling = Math.max(...above.map((el) => el.getBoundingClientRect().bottom));
      return {
        up: btn.classList.contains("is-up") && btn.classList.contains("is-named"),
        top: Math.min(...reach.map((r) => r.top)),
        ceiling,
        boardLeft: board.left,
        boardRight: board.right,
        w: innerWidth
      };
    }, i);
    if (!after.up) problems.push(`home: train car ${i + 1} did not pop up and show its name after a tap`);
    if (after.top < after.ceiling + 8) problems.push(`home: train car ${i + 1} reaches up near the words above (${Math.round(after.top)} < ${Math.round(after.ceiling + 8)})`);
    if (after.boardLeft < -1 || after.boardRight > after.w + 1) problems.push(`home: train car ${i + 1}'s name is cut off`);
  }
}

/* After tapping dinos, still on the home page with nothing opened. */
async function stillHome(page, problems) {
  const where = await page.evaluate(() => ({ path: location.pathname, splash: !!document.getElementById("splash") }));
  if (where.path !== "/" || !where.splash) problems.push(`home: tapping dinos left the home page (${where.path})`);
}

/* Taps a dino where it shows, never where a tile or link is on top of it. */
async function tapDino(page, id) {
  const spot = await page.evaluate((id) => {
    const btn = document.querySelector(`.dino[data-dino="${id}"]`);
    if (!btn || btn.closest("[hidden]")) return null;
    const r = btn.getBoundingClientRect();
    for (const [fx, fy] of [[0.5, 0.6], [0.3, 0.6], [0.7, 0.6], [0.5, 0.85], [0.2, 0.85], [0.8, 0.85]]) {
      const x = r.left + r.width * fx;
      const y = r.top + r.height * fy;
      if (x < 2 || y < 2 || x > innerWidth - 2 || y > innerHeight - 2) continue;
      const hit = document.elementFromPoint(x, y);
      if (hit && btn.contains(hit)) return { x, y };
    }
    return null;
  }, id);
  if (!spot) {
    LOG.push(`  dino ${id}: hidden behind the tiles right now, not tapped`);
    return false;
  }
  LOG.push(`  tap dino ${id}`);
  await page.touchscreen.tap(spot.x, spot.y);
  await sleep(150);
  // The train of friends can roll in front of a dino between the look and
  // the tap; then the tap is the train's, as it would be for a child.
  const missed = await page.evaluate(
    (id) => !document.querySelector(`.dino[data-dino="${id}"]`).parentElement.classList.contains("is-happy") && !!document.querySelector(".train.is-arriving, .train.is-leaving"),
    id
  );
  if (missed) {
    LOG.push(`  dino ${id}: the train rolled in front of it, so the tap was the train's`);
    return false;
  }
  const at = await page.evaluate((id) => document.querySelector(`.dino[data-dino="${id}"]`).getBoundingClientRect().left, id);
  await sleep(750);
  // It stood still to smile, and its whole name cloud is up and on screen.
  const after = await page.evaluate((id) => {
    const dino = document.querySelector(`.dino[data-dino="${id}"]`);
    const name = document.querySelector(`.dino-name[data-for="${id}"]`);
    const r = name.getBoundingClientRect();
    const splash = document.getElementById("splash");
    const jungle = document.getElementById("jungle");
    const above = [...splash.children].filter((el) => el !== jungle && !el.classList.contains("splash-sky") && el.getClientRects().length);
    const ceiling = Math.max(...above.map((el) => el.getBoundingClientRect().bottom));
    return { x: dino.getBoundingClientRect().left, named: name.classList.contains("is-named"), left: r.left, right: r.right, top: r.top, ceiling, w: innerWidth };
  }, id);
  if (after.named && after.top < after.ceiling)
    PROBLEMS_NOW.push(`home: the ${id} dino's name reaches up behind the words above (${Math.round(after.top)} < ${Math.round(after.ceiling)})`);
  if (Math.abs(after.x - at) > 3) PROBLEMS_NOW.push(`home: the ${id} dino kept walking after a tap (${Math.round(after.x - at)} px)`);
  if (!after.named) PROBLEMS_NOW.push(`home: the ${id} dino's name did not show after a tap`);
  else if (after.left < -1 || after.right > after.w + 1)
    PROBLEMS_NOW.push(`home: the ${id} dino's name is cut off (${Math.round(after.left)} to ${Math.round(after.right)} of ${after.w})`);
  return true;
}

/* With --shots <folder>, saves a picture of the page there. */
async function shot(page, file) {
  if (!SHOTS) return;
  await sleep(400);
  await page.screenshot({ path: join(SHOTS, file + ".png") }).catch((err) => LOG.push(`  screenshot ${file} failed: ${err.message}`));
}
let SHOTS = null;
/* Problems found by a helper during the page being checked now. */
let PROBLEMS_NOW = [];

/* How each page is played. Taps go where a child taps. */
const PAGES = [
  {
    name: "Home",
    url: "/",
    async play(page, problems) {
      await checkHomeLayout(page, problems);
      // The first train comes about 12 s after the page opens: tap it first,
      // so a slow run can't miss it and wait for the next one.
      await checkTrain(page, problems);
      // Then let it go on its way, so the dinos are all in view again.
      await page.waitForSelector(".train", { state: "detached", timeout: 40000 }).catch(() => problems.push("home: the train never left"));
      // Tap the walking dinos, but only where nothing else is on top.
      let tapped = 0;
      for (let round = 0; round < 3; round++) {
        for (const id of ["longneck", "threehorn", "little"]) if (await tapDino(page, id)) tapped++;
      }
      if (!tapped) problems.push("home: no dino could be tapped on a 412x860 phone");
      const named = await page.$$eval(".dino-name.is-named, .dino-walk.is-happy", (els) => els.length).catch(() => 0);
      LOG.push(`  dino taps: ${tapped}; dinos happy or named after the last taps: ${named}`);
      await stillHome(page, problems);
      await shot(page, "home-412x860");
    }
  },
  // Smaller and shorter phones, and a phone on its side: the five play
  // tiles stay fully on screen and uncovered, and no dino ever walks under
  // a tile, the promise or the parents' link.
  ...[
    { name: "Home 320 wide", width: 320, height: 568, file: "home-320x568" },
    { name: "Home small phone", width: 360, height: 640, file: "home-360x640", train: "auto" },
    { name: "Home iPhone SE", width: 375, height: 667, file: "home-375x667" },
    { name: "Home 360x720", width: 360, height: 720, file: "home-360x720" },
    { name: "Home 360x780", width: 360, height: 780, file: "home-360x780" },
    { name: "Home on its side", width: 740, height: 360, file: "home-740x360", train: false }
  ].map((v) => ({
    name: v.name,
    url: "/",
    viewport: { width: v.width, height: v.height },
    async play(page, problems) {
      await checkHomeLayout(page, problems);
      await tapDino(page, "threehorn");
      if (v.train !== undefined) await checkTrain(page, problems, { expect: v.train });
      await stillHome(page, problems);
      await shot(page, v.file);
    }
  })),
  // "Reduce motion": the dinos stand still and don't hop, and can still be tapped.
  {
    name: "Home less motion",
    url: "/",
    context: { reducedMotion: "reduce" },
    async play(page, problems) {
      await checkHomeLayout(page, problems);
      const moving = await page.evaluate(() =>
        [...document.querySelectorAll("#jungle .dino-walk, #jungle .dino-face, #jungle .dino-waddle, #jungle .dino-art *")].reduce((n, el) => n + el.getAnimations().length, 0)
      );
      if (moving) problems.push(`home with less motion: ${moving} dino animations still running`);
      let tapped = 0;
      for (const id of ["longneck", "threehorn", "little"]) if (await tapDino(page, id)) tapped++;
      if (!tapped) problems.push("home with less motion: no dino could be tapped");
      const hopping = await page.evaluate(() =>
        [...document.querySelectorAll("#jungle .dino, #jungle .dino-hop, #jungle .dino-waddle")].reduce((n, el) => n + el.getAnimations().length, 0)
      );
      if (hopping) problems.push("home with less motion: a tapped dino still hops");
      await checkTrain(page, problems, { calm: true });
      await stillHome(page, problems);
      await shot(page, "home-less-motion");
    }
  },
  {
    name: "A to Z",
    url: "/",
    async play(page) {
      await expectScreen(page, "!document.getElementById('splash')");
      await tracedTap(page, "#startBtn", "A to Z start tap");
      await tracedTap(page, "#keyboard .key", "A to Z first letter");
      await tapAll(page, "#keyboard .key", 10, 800);
      await doubleTap(page, "#feedbackBtn");
      await page.keyboard.press("Escape");
      await doubleTap(page, "#voiceBtn");
      await page.keyboard.press("Escape");
      await doubleTap(page, "#muteBtn");
    }
  },
  {
    name: "Meadow Day",
    url: "/meadow/",
    async play(page, problems) {
      await expectScreen(page, "!document.getElementById('meadow').hidden && document.querySelectorAll('#spots .spot').length > 0");
      await tracedTap(page, "#playGo", "Meadow play tap", 2500);
      // The first round of a visit is hide and seek: one friend's tail peeks
      // out beside its hiding place, and a tap on it finds the friend.
      const peeking = await page.$$eval("#spots .spot.peeking", (els) => els.length);
      if (peeking !== 1) problems.push(`meadow: the first round should be hide and seek with one tail peeking out (found ${peeking})`);
      else await checkTails(page, problems, "412x860");
      for (let round = 0; round < 3; round++) {
        await tapAll(page, "#spots .spot", 4, 900);
        await tapAll(page, "#spots .spot.reveal", 4, 400); // a found friend's four tap moves
        await tapAll(page, "#diner", 4, 400); // the hungry friend's four tap moves
        await tapAll(page, "#tray .food", 2, 900);
        await tapAll(page, "#wand", 1, 900);
        await tapAll(page, "#visitor", 1, 900);
      }
      await doubleTap(page, "#muteBtn");
      await doubleTap(page, "#muteBtn");
      await doubleTap(page, "#meadowGate");
    }
  },
  // Hide and seek's tail on a small phone and on a phone on its side.
  ...[
    { name: "Meadow small phone", width: 360, height: 640 },
    { name: "Meadow on its side", width: 640, height: 360 }
  ].map((v) => ({
    name: v.name,
    url: "/meadow/",
    viewport: { width: v.width, height: v.height },
    async play(page, problems) {
      await tapAll(page, "#playGo", 1, 2500);
      await checkTails(page, problems, `${v.width}x${v.height}`);
    }
  })),
  {
    name: "Rhymes",
    url: "/rhymes/",
    async play(page) {
      await page.waitForSelector(".rhyme-card", { timeout: 5000 }).catch(() => {});
      await expectScreen(page, "!document.getElementById('play').hidden");
      await tracedTap(page, ".rhyme-card", "Rhymes first card", 2000);
      await tapAll(page, "#friend", 2, 800);
      await tapAll(page, "#prop", 2, 800);
      await tapAll(page, "#backBtn", 1, 1200);
      await tapAll(page, ".rhyme-card:nth-child(2)", 1, 2000);
      await tapAll(page, "#friend", 2, 800);
      await doubleTap(page, "#grownGate");
    }
  },
  {
    name: "Digger yard",
    url: "/digger/",
    async play(page, problems) {
      await tracedTap(page, "#playBtn", "Digger yard play tap", 1200);
      await tracedTap(page, "#digger", "Digger yard first scoop", 2000);
      await checkDigger(page, problems, { label: "412x860" });
      await doubleTap(page, "#grownGate");
      await tapAll(page, "#grownClose", 1, 800);
      await shot(page, "digger-412x860");
    }
  },
  ...[
    { name: "Digger yard small phone", width: 360, height: 640, file: "digger-360x640" },
    { name: "Digger yard on its side", width: 740, height: 360, file: "digger-740x360" },
    { name: "Digger yard less motion", width: 412, height: 860, file: "digger-less-motion", calm: true }
  ].map((v) => ({
    name: v.name,
    url: "/digger/",
    viewport: { width: v.width, height: v.height },
    context: v.calm ? { reducedMotion: "reduce" } : undefined,
    async play(page, problems) {
      await tapAll(page, "#playBtn", 1, 1200);
      await checkDigger(page, problems, { label: `${v.width}x${v.height}`, calm: !!v.calm });
      await shot(page, v.file);
    }
  })),
  {
    name: "Dhol",
    url: "/dhol/",
    async play(page) {
      await tapAll(page, "#playBtn", 1, 1500);
      await tapAll(page, "#dhol", 6, 400);
      await tapAll(page, "#manjira", 3, 400); // the 8th tap changes the groove
      await tapAll(page, "#dhol", 8, 350); // ...and the 16th changes it again
      await tapAll(page, "#dancers .dancer", 8, 600); // every friend says a line
      await doubleTap(page, "#grownGate");
      await tapAll(page, "#grownClose", 1, 800);
    }
  }
];

function stats(list) {
  if (!list.length) return { count: 0, median: 0, max: 0 };
  const s = [...list].sort((a, b) => a - b);
  return { count: s.length, median: Math.round(s[Math.floor(s.length / 2)]), max: Math.round(s[s.length - 1]) };
}

async function checkPage(browser, origin, spec) {
  const context = await browser.newContext({
    ...(spec.context || {}),
    viewport: spec.viewport || { width: 412, height: 860 },
    deviceScaleFactor: 2,
    isMobile: true,
    hasTouch: true,
    locale: "en-IN",
    userAgent:
      "Mozilla/5.0 (Linux; Android 11; Redmi 9A) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0 Mobile Safari/537.36"
  });
  const problems = [];
  const outside = [];
  await context.route("**/*", (route) => {
    const u = route.request().url();
    if (u.startsWith(origin) || u.startsWith("data:") || u.startsWith("blob:")) return route.continue();
    outside.push(u);
    return route.abort();
  });
  const page = await context.newPage();
  page.on("console", (msg) => {
    const type = msg.type();
    if (type !== "error" && type !== "warning") return;
    const loc = msg.location();
    const where = loc && loc.url ? ` (${loc.url.replace(origin, "")}:${loc.lineNumber + 1})` : "";
    problems.push(`console ${type}: ${msg.text()}${where}`);
  });
  page.on("pageerror", (err) => problems.push(`uncaught: ${err.message}`));
  page.on("response", (r) => {
    if (r.status() >= 400) problems.push(`HTTP ${r.status()}: ${r.url().replace(origin, "")}`);
  });
  page.on("requestfailed", (r) => {
    const u = r.url();
    if (!u.startsWith(origin)) return; // outside requests are listed on their own
    problems.push(`request failed: ${u.replace(origin, "")} (${r.failure()?.errorText})`);
  });
  const tapList = [];
  const events = [];
  const screens = [];
  await context.exposeBinding("__reportScreen", (_src, ms) => screens.push(Math.round(ms)));
  await context.exposeBinding("__reportTap", (_src, what, ms) => tapList.push({ what, ms }));
  await context.exposeBinding("__reportEvent", (_src, name, duration) => events.push({ name, duration }));
  await page.addInitScript(tapTimer);
  const cdp = await context.newCDPSession(page);
  await cdp.send("Emulation.setCPUThrottlingRate", { rate: CPU_SLOWDOWN });

  page.on("framenavigated", (f) => {
    if (f === page.mainFrame()) LOG.push(`  navigated: ${f.url().replace(origin, "")}`);
  });
  LOG.push(spec.name);
  await page.goto(origin + spec.url, { waitUntil: "load" });
  await sleep(1500);
  PROBLEMS_NOW = problems;
  await spec.play(page, problems);
  await sleep(1500);
  const taps = tapList.map((t) => t.ms);
  await context.close();
  return {
    name: spec.name,
    problems: [...new Set(problems)],
    outside: [...new Set(outside)],
    taps: stats(taps),
    eventTiming: stats(events.map((e) => e.duration)),
    screens,
    slowTaps: tapList.filter((t) => t.ms >= TAP_LIMIT_MS).map((t) => `${t.what} ${Math.round(t.ms)}`),
    every: tapList.map((t) => `${t.what} ${Math.round(t.ms)}`)
  };
}

function markdown(results) {
  const lines = [
    `## Browser check (headless Chromium, ${CPU_SLOWDOWN}x CPU slowdown, phone size)`,
    "",
    "| Page | Taps | Median to next frame | Slowest to next frame | Slowest Event Timing | Console problems | Outside requests |",
    "| --- | --- | --- | --- | --- | --- | --- |"
  ];
  for (const r of results) {
    lines.push(
      `| ${r.name} | ${r.taps.count} | ${r.taps.median} ms | ${r.taps.max} ms | ${r.eventTiming.count ? r.eventTiming.max + " ms" : "under 16 ms"} | ${r.problems.length} | ${r.outside.length} |`
    );
  }
  const drawn = results.filter((r) => r.screens.length);
  if (drawn.length) {
    lines.push("", "New screen drawn after a tap that changes the whole screen (the tap itself reacts first, as above):");
    for (const r of drawn) lines.push(`- ${r.name}: ${r.screens.join(", ")} ms`);
  }
  for (const r of results) {
    if (!r.problems.length && !r.outside.length && !r.slowTaps.length) continue;
    lines.push("", `### ${r.name}`);
    for (const p of r.problems) lines.push(`- ${p.replace(/\n/g, " ").slice(0, 400)}`);
    for (const u of r.outside) lines.push(`- outside request blocked: ${u}`);
    if (r.slowTaps.length) lines.push(`- taps at ${TAP_LIMIT_MS} ms or more: ${r.slowTaps.join(", ")} (ms)`);
  }
  return lines.join("\n") + "\n";
}

async function main() {
  const args = process.argv.slice(2);
  const out = (flag) => (args.includes(flag) ? args[args.indexOf(flag) + 1] : null);
  SHOTS = out("--shots");
  if (SHOTS) await mkdir(SHOTS, { recursive: true });
  const { chromium } = await import("playwright");
  // --root <folder> checks another copy of the site, such as the Android
  // app's copy made by scripts/build-android-web.mjs.
  const server = await startServer(out("--root") ? normalize(resolve(out("--root"))) : ROOT);
  const origin = `http://localhost:${server.address().port}`;
  const browser = await chromium.launch({ args: ["--autoplay-policy=user-gesture-required"] });
  const results = [];
  try {
    // --only "Digger" checks just the pages whose names start with that.
    const only = out("--only");
    for (const spec of PAGES.filter((p) => !only || p.name.startsWith(only))) results.push(await checkPage(browser, origin, spec));
  } finally {
    await browser.close();
    server.close();
  }
  const md = markdown(results);
  process.stdout.write(md);
  if (args.includes("--verbose")) {
    process.stdout.write("\n" + LOG.join("\n") + "\n");
    for (const r of results) process.stdout.write(`${r.name} taps: ${r.every.join(", ")}\n`);
    process.stdout.write("\n" + TRACES.join("\n") + "\n");
  }
  process.stdout.write("\nJSON " + JSON.stringify(results) + "\n");
  if (out("--json")) await writeFile(out("--json"), JSON.stringify(results, null, 2));
  if (out("--md")) await writeFile(out("--md"), md);
  if (process.env.GITHUB_STEP_SUMMARY) await appendFile(process.env.GITHUB_STEP_SUMMARY, md);
  // Console problems, outside requests or a page that couldn't be played
  // fail the check. A slow tap is flagged as a warning on the pull request:
  // timings on a shared runner wobble by 20 ms or so, and a check that fails
  // at random gets ignored.
  for (const r of results) {
    if (r.slowTaps.length) console.log(`::warning title=Slow tap on ${r.name}::${r.slowTaps.join(", ")} ms (limit ${TAP_LIMIT_MS} ms)`);
  }
  const bad = results.some((r) => r.problems.length || r.outside.length || (!r.taps.count && !r.name.startsWith("Home")));
  process.exitCode = bad ? 1 : 0;
}

if (process.argv[1] && fileURLToPath(import.meta.url) === normalize(process.argv[1])) {
  main().catch((err) => {
    console.error(err);
    process.exitCode = 2;
  });
}
