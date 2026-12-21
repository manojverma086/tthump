/* =========================================================
   Train's first tap: how fast it reacts on a slow phone.

   Opens the home page fresh, 20 times, in headless Chromium at a phone
   size with a 4x CPU slowdown (Chrome's "slow phone" setting), waits for
   the train of friends to stop, and makes the very first tap on the page
   a tap on the train: the engine, then each wagon in turn. For each run
   it measures, from the moment the finger touches:
     - move:  the first frame drawn after the tap's own handlers ran (the
              car pops up then),
     - sound: when the first sound is started (a note, a rider's call or
              the phone's voice),
     - the browser's own Event Timing figure for the tap,
   and checks that nothing is fetched between the touch and the sound,
   and that the console stays clean.

   Every run must start the move and the sound in under 100 ms, fetch
   nothing in between, and log no error or warning. Exit code 1 if any
   run fails.

   Needs Playwright with Chromium (not a dependency of the game itself):
     npm install --no-save playwright && npx playwright install chromium
     node tests/browser/train-first-tap.mjs [--runs 20] [--trace] [--json out.json]
   ========================================================= */

import { writeFile, appendFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { normalize } from "node:path";
import { startServer } from "./page-check.mjs";

const CPU_SLOWDOWN = 4;
const LIMIT_MS = 100;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

/* Runs in the page before its own scripts: watches the first tap. */
function firstTapProbe() {
  const p = (window.__probe = { downAt: null, frameAt: null, soundAt: null, soundKind: null, events: [] });
  addEventListener(
    "pointerdown",
    (e) => {
      if (p.downAt !== null) return;
      p.downAt = e.timeStamp;
      // The first frame drawn after the page's own tap handlers have run.
      requestAnimationFrame(() => setTimeout(() => (p.frameAt = performance.now()), 0));
    },
    { capture: true, passive: true }
  );
  const mark = (kind) => {
    if (p.downAt === null || p.soundAt !== null) return;
    p.soundAt = performance.now();
    p.soundKind = kind;
  };
  // A buffer's start is its own (AudioBufferSourceNode), an oscillator's comes from AudioScheduledSourceNode.
  for (const Node of [window.AudioScheduledSourceNode, window.AudioBufferSourceNode]) {
    if (!Node || !Object.prototype.hasOwnProperty.call(Node.prototype, "start")) continue;
    const start = Node.prototype.start;
    Node.prototype.start = function (...args) {
      // The one-sample silent blip that wakes a phone's sound is not a sound.
      const silent = this instanceof AudioBufferSourceNode && (!this.buffer || this.buffer.length <= 1);
      if (!silent) mark(this.constructor && this.constructor.name);
      return start.apply(this, args);
    };
  }
  if (window.speechSynthesis) {
    const synth = window.speechSynthesis;
    const speak = synth.speak.bind(synth);
    synth.speak = (u) => {
      mark("speech");
      return timed("speak", () => speak(u));
    };
    const getVoices = synth.getVoices.bind(synth);
    synth.getVoices = () => timed("getVoices", getVoices);
  }
  // How long the slow parts of a first tap take: making the sound engine and the phone's voice.
  p.costs = {};
  function timed(what, fn) {
    if (p.downAt === null) return fn();
    const t = performance.now();
    try {
      return fn();
    } finally {
      p.costs[what] = Math.round((p.costs[what] || 0) + performance.now() - t);
    }
  }
  for (const name of ["AudioContext", "webkitAudioContext"]) {
    const AC = window[name];
    if (typeof AC !== "function") continue;
    window[name] = new Proxy(AC, { construct: (target, args) => timed("newAudioContext", () => Reflect.construct(target, args)) });
  }
  addEventListener("click", () => p.downAt !== null && p.clickAt === undefined && (p.clickAt = performance.now()), { capture: true, passive: true });
  try {
    new PerformanceObserver((list) => {
      for (const e of list.getEntries()) if (e.interactionId) p.events.push({ name: e.name, duration: e.duration, at: e.startTime });
    }).observe({ type: "event", durationThreshold: 16, buffered: true });
  } catch {
    /* Event Timing not available */
  }
}

async function oneRun(chromium, origin, run, carIndex, trace) {
  // A fresh browser each time, like a first visit: nothing is warmed up by an earlier run.
  const browser = await chromium.launch({ args: ["--autoplay-policy=user-gesture-required"] });
  try {
    return await visit(browser, origin, run, carIndex, trace);
  } finally {
    await browser.close();
  }
}

async function visit(browser, origin, run, carIndex, trace) {
  const context = await browser.newContext({
    viewport: { width: 412, height: 860 },
    deviceScaleFactor: 2,
    isMobile: true,
    hasTouch: true,
    locale: "en-IN",
    userAgent:
      "Mozilla/5.0 (Linux; Android 11; Redmi 9A) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0 Mobile Safari/537.36"
  });
  const problems = [];
  await context.route("**/*", (route) => {
    const u = route.request().url();
    if (u.startsWith(origin) || u.startsWith("data:") || u.startsWith("blob:")) return route.continue();
    problems.push(`outside request blocked: ${u}`);
    return route.abort();
  });
  const page = await context.newPage();
  page.on("console", (msg) => {
    const type = msg.type();
    if (type === "error" || type === "warning") problems.push(`console ${type}: ${msg.text()}`);
  });
  page.on("pageerror", (err) => problems.push(`uncaught: ${err.message}`));
  await page.addInitScript(firstTapProbe);
  const cdp = await context.newCDPSession(page);
  await cdp.send("Emulation.setCPUThrottlingRate", { rate: CPU_SLOWDOWN });
  await page.goto(origin + "/", { waitUntil: "load" });
  const came = await page.waitForSelector(".train.is-stopped", { timeout: 25000 }).then(() => true).catch(() => false);
  if (!came) {
    await context.close();
    return { run, car: "none", problems: [...problems, "the train did not come and stop"] };
  }
  // Half the visits tap the moment the train stops (as a child waiting for it
  // would), the other half a little later, once it has settled.
  const atStop = run % 2 === 1;
  if (!atStop) await sleep(600);
  const spot = await page.evaluate((i) => {
    const btn = document.querySelectorAll(".train .train-btn")[i];
    if (!btn) return null;
    const r = btn.getBoundingClientRect();
    for (const [fx, fy] of [[0.5, 0.7], [0.3, 0.8], [0.7, 0.8]]) {
      const x = r.left + r.width * fx;
      const y = r.top + r.height * fy;
      const hit = document.elementFromPoint(x, y);
      if (hit && btn.contains(hit)) return { x, y, car: btn.dataset.rider || btn.dataset.car };
    }
    return null;
  }, carIndex);
  if (!spot) {
    await context.close();
    return { run, car: "none", problems: [...problems, `train car ${carIndex + 1} can't be tapped`] };
  }
  const browserRef = context.browser();
  if (trace) await browserRef.startTracing(page, { categories: ["devtools.timeline", "disabled-by-default-devtools.timeline"] });
  await page.touchscreen.tap(spot.x, spot.y);
  await sleep(1500);
  let traceTop = null;
  if (trace) {
    const buf = await browserRef.stopTracing();
    try {
      const { traceEvents } = JSON.parse(buf.toString());
      // What the page's main thread did from the touch until 160 ms later, in order.
      const down = traceEvents.find((e) => e.name === "EventDispatch" && e.args?.data?.type === "pointerdown");
      if (!down) traceTop = "no pointerdown in the trace";
      else {
        const t0 = down.ts;
        const shown = traceEvents
          .filter((e) => e.ph === "X" && e.tid === down.tid && e.pid === down.pid && e.ts >= t0 - 1000 && e.ts <= t0 + 160000 && e.dur >= 1500)
          .filter((e) => !/^(ThreadControllerImpl|RunTask|ProcessTask|SequenceManager|ThreadPool|TaskQueueManager|Responsiveness)/.test(e.name))
          .sort((a, b) => a.ts - b.ts)
          .map((e) => {
            const d = e.args?.data || {};
            const what = d.type || d.functionName || (d.url ? d.url.split("/").pop() + ":" + d.lineNumber : "") || "";
            return `+${Math.round((e.ts - t0) / 1000)} ${e.name}${what ? "(" + what + ")" : ""} ${Math.round(e.dur / 1000)}ms`;
          });
        traceTop = shown.join(", ");
      }
    } catch (err) {
      traceTop = `trace unreadable (${err.message})`;
    }
  }
  const r = await page.evaluate(() => {
    const p = window.__probe;
    const loads =
      p.downAt === null
        ? []
        : performance
            .getEntriesByType("resource")
            .filter((e) => e.startTime >= p.downAt && e.startTime <= (p.soundAt ?? performance.now()))
            .map((e) => e.name.replace(location.origin, ""));
    const tapEvents = p.events.filter((e) => p.downAt !== null && e.at >= p.downAt - 1 && e.at <= p.downAt + 1000);
    return {
      move: p.frameAt === null || p.downAt === null ? null : p.frameAt - p.downAt,
      sound: p.soundAt === null || p.downAt === null ? null : p.soundAt - p.downAt,
      soundKind: p.soundKind,
      click: p.clickAt === undefined || p.downAt === null ? null : p.clickAt - p.downAt,
      costs: p.costs,
      eventTiming: tapEvents.length ? Math.max(...tapEvents.map((e) => e.duration)) : 0,
      loads,
      up: !!document.querySelector(".train .train-btn.is-up")
    };
  });
  await context.close();
  if (r.move === null) problems.push("no frame seen after the tap");
  else if (r.move >= LIMIT_MS) problems.push(`move took ${Math.round(r.move)} ms`);
  if (r.sound === null) problems.push("no sound started after the tap");
  else if (r.sound >= LIMIT_MS) problems.push(`sound took ${Math.round(r.sound)} ms`);
  if (r.loads.length) problems.push(`loaded during the tap: ${r.loads.join(", ")}`);
  if (!r.up) problems.push("the car did not pop up");
  return { run, car: spot.car, when: atStop ? "as it stops" : "settled", ...r, trace: traceTop, problems: [...new Set(problems)] };
}

async function main() {
  const args = process.argv.slice(2);
  const opt = (flag) => (args.includes(flag) ? args[args.indexOf(flag) + 1] : null);
  const runs = Number(opt("--runs")) || 20;
  const { chromium } = await import("playwright");
  const server = await startServer();
  const origin = `http://localhost:${server.address().port}`;
  const results = [];
  try {
    for (let i = 0; i < runs; i++) {
      // The engine, then each wagon in turn (412 px wide: an engine and 3 wagons), each tapped both ways.
      const res = await oneRun(chromium, origin, i + 1, Math.floor(i / 2) % 4, args.includes("--trace") && i < 4);
      results.push(res);
      const f = (ms) => (ms === null || ms === undefined ? "-" : `${Math.round(ms)} ms`);
      console.log(
        `run ${res.run} ${res.car} ${res.when || ""}: move ${f(res.move)}, sound ${f(res.sound)} (${res.soundKind || "none"}), Event Timing ${f(res.eventTiming)}, click at ${f(res.click)}${
          res.costs && Object.keys(res.costs).length ? " [" + Object.entries(res.costs).map(([k, v]) => `${k} ${v} ms`).join(", ") + "]" : ""
        }${
          res.problems.length ? " FAIL: " + res.problems.join("; ") : ""
        }`
      );
      if (res.trace) console.log(`  trace: ${res.trace}`);
    }
  } finally {
    server.close();
  }
  const good = results.filter((r) => !r.problems.length).length;
  const worst = (k) => Math.round(Math.max(0, ...results.map((r) => r[k] ?? 0)));
  const median = (k) => {
    const v = results.map((r) => r[k]).filter((x) => typeof x === "number").sort((a, b) => a - b);
    return v.length ? Math.round(v[Math.floor(v.length / 2)]) : 0;
  };
  const md = [
    "## Train's first tap (4x slower CPU, phone size)",
    "",
    `${good} of ${results.length} runs reacted in under ${LIMIT_MS} ms with nothing loading in between.`,
    "",
    "| | Median | Slowest |",
    "| --- | --- | --- |",
    `| Move (next frame) | ${median("move")} ms | ${worst("move")} ms |`,
    `| Sound started | ${median("sound")} ms | ${worst("sound")} ms |`,
    `| Event Timing | ${median("eventTiming")} ms | ${worst("eventTiming")} ms |`,
    ""
  ].join("\n");
  process.stdout.write("\n" + md + "\n");
  if (opt("--json")) await writeFile(opt("--json"), JSON.stringify(results, null, 2));
  if (process.env.GITHUB_STEP_SUMMARY) await appendFile(process.env.GITHUB_STEP_SUMMARY, md + "\n");
  process.exitCode = good === results.length ? 0 : 1;
}

if (process.argv[1] && fileURLToPath(import.meta.url) === normalize(process.argv[1])) {
  main().catch((err) => {
    console.error(err);
    process.exitCode = 2;
  });
}
