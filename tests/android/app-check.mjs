/* =========================================================
   App check: the real APK on an Android emulator.

   Installs the test APK, opens it, and plays it with real taps (adb's
   "input tap", the same as a finger): every home-screen tile, a few taps
   inside each play area, and Android's back button to come home again.
   It reports, and fails on:
     - any page that doesn't open, or a tile that does nothing,
     - any console error from the game,
     - any request for an address outside the app (the app has no
       internet permission, and refuses such requests itself as well),
     - the app holding the internet permission,
     - no sound playing after the taps that should make one.
   It also says whether the phone voice (Android's text-to-speech, through
   the app's speech bridge) has voices and can speak a line; an emulator
   may have no Hindi voice, so that part is a warning, not a failure.

   Needs a running emulator or phone on adb, and Playwright:
     npm install --no-save playwright
     node tests/android/app-check.mjs <app.apk> [--shots folder] [--with-abc]
   ========================================================= */

import { execFile, spawn } from "node:child_process";
import { mkdir, appendFile, readFile } from "node:fs/promises";
import { createWriteStream } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { promisify } from "node:util";

const run = promisify(execFile);
const PKG = "com.toddlerclicks.taproar.test";
const ORIGIN = "https://appassets.androidplatform.net";
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const args = process.argv.slice(2);
const APK = args.find((a) => a.endsWith(".apk"));
const SHOTS = args.includes("--shots") ? args[args.indexOf("--shots") + 1] : null;

const problems = [];
let LIVE_LOG = null;
let STOP_LOG = () => {};
const warnings = [];
const notes = [];
const outside = new Set();

async function adb(...a) {
  // An emulator on a shared runner can drop off adb for a moment: wait and try again.
  for (let attempt = 1; ; attempt++) {
    try {
      const { stdout } = await run("adb", a, { maxBuffer: 32 * 1024 * 1024, timeout: 60000 });
      return stdout;
    } catch (err) {
      if (attempt >= 3 || !/offline|not found|closed|no devices/i.test(String(err.stderr || err.message))) throw err;
      say(`adb ${a.join(" ")}: ${String(err.stderr || err.message).trim()}; waiting for the device`);
      await run("adb", ["wait-for-device"], { timeout: 120000 }).catch(() => {});
      await sleep(3000);
    }
  }
}

/** On the way out: anything that crashed, and the app's own log lines. */
async function dumpLogs() {
  STOP_LOG();
  await sleep(300);
  if (LIVE_LOG) {
    const text = await readFile(LIVE_LOG, "utf8").catch(() => "");
    const keep = text.split("\n").filter((l) => /TapRoar|AndroidRuntime|chromium|cr_(?!Cronet)|lowmemorykiller|ActivityManager: (Process|Killing|ANR)|DEBUG|libc|tombstone| F\/| E\/(AudioFlinger|AudioTrack|MediaCodec|CCodec|ACodec)/.test(l));
    console.log("---- device log kept on the runner (last 150 matching lines) ----\n" + keep.slice(-150).join("\n"));
    console.log("---- device log, last 60 lines of all ----\n" + text.split("\n").slice(-60).join("\n"));
  }
  try {
    const crash = await run("adb", ["logcat", "-d", "-b", "crash"], { timeout: 30000 });
    if (crash.stdout.trim()) console.log("---- crash log ----\n" + crash.stdout.split("\n").slice(-80).join("\n"));
    const all = await run("adb", ["logcat", "-d"], { maxBuffer: 64 * 1024 * 1024, timeout: 30000 });
    const keep = all.stdout.split("\n").filter((l) => /TapRoar|AndroidRuntime|chromium|cr_|lowmemorykiller|ActivityManager: (Process|Killing|ANR)| F /.test(l));
    console.log("---- app log (last 120 lines) ----\n" + keep.slice(-120).join("\n"));
  } catch (err) {
    console.log(`(no device log: ${String(err.stderr || err.message).trim()})`);
  }
}

/** Progress, printed as it happens so a run that stops part way still shows how far it got. */
function say(line) {
  console.log(`[app-check] ${line}`);
}

async function main() {
  if (!APK) throw new Error("usage: node tests/android/app-check.mjs <app.apk>");
  if (SHOTS) await mkdir(SHOTS, { recursive: true });
  const { _android: android } = await import("playwright");
  const [device] = await android.devices();
  if (!device) throw new Error("no Android device or emulator on adb");
  notes.push(`device: ${device.model()} (${device.serial()})`);
  say(notes.at(-1));

  // Android shows a one-time "viewing full screen" note over the top of the
  // screen the first time an app hides the system bars. A parent taps it away
  // once; here it would swallow the taps on the top row of tiles.
  await adb("shell", "settings", "put", "secure", "immersive_mode_confirmations", "confirmed");
  await adb("install", "-r", "-g", APK);
  const perms = await adb("shell", "dumpsys", "package", PKG);
  if (/android\.permission\.INTERNET/.test(perms)) problems.push("the app holds the internet permission");
  const uid = (perms.match(/(?:userId|appId)=(\d+)/) || [])[1];
  notes.push(`app uid: ${uid}`);
  say(`installed; ${notes.at(-1)}`);
  await adb("logcat", "-c");
  // Keep the device's log on this computer as it happens, so it survives
  // even if the emulator itself stops.
  const logFile = join(tmpdir(), "tap-roar-logcat.txt");
  const logOut = createWriteStream(logFile);
  const logcat = spawn("adb", ["logcat", "-v", "time"], { stdio: ["ignore", "pipe", "ignore"] });
  logcat.stdout.pipe(logOut);
  logcat.unref();
  LIVE_LOG = logFile;
  STOP_LOG = () => {
    logcat.kill();
    logOut.end();
  };

  await adb("shell", "am", "start", "-W", "-n", `${PKG}/com.toddlerclicks.taproar.MainActivity`);
  const webview = await device.webView({ pkg: PKG }, { timeout: 30000 });
  const page = await webview.page();
  page.on("console", (m) => {
    if (m.type() === "error") problems.push(`console error on ${page.url()}: ${m.text()}`);
    else if (m.type() === "warning") warnings.push(`console warning on ${page.url()}: ${m.text()}`);
  });
  page.on("request", (req) => {
    const u = req.url();
    if (!(u.startsWith(ORIGIN + "/") || u.startsWith("data:") || u.startsWith("blob:"))) outside.add(u);
  });

  const screen = (await adb("shell", "wm", "size")).match(/(\d+)x(\d+)\s*$/m);
  const screenH = Number(screen[2]);

  async function tap(selector, label = selector) {
    const box = await page
      .$eval(selector, (el) => {
        const r = el.getBoundingClientRect();
        return { x: r.left + r.width / 2, y: r.top + r.height / 2, w: r.width, h: r.height, innerH: innerHeight, dpr: devicePixelRatio };
      })
      .catch(() => null);
    if (!box || !box.w || !box.h) {
      problems.push(`${label}: not on screen to tap`);
      return false;
    }
    // The game fills the screen; any space above it is the camera cutout.
    const top = Math.max(0, screenH - Math.round(box.innerH * box.dpr));
    // Note where the finger lands, to tell a missed tap from a tap that did nothing.
    await page
      .evaluate((sel) => {
        window.__appCheckDown = null;
        addEventListener(
          "pointerdown",
          (e) => {
            const target = document.querySelector(sel);
            window.__appCheckDown = { x: Math.round(e.clientX), y: Math.round(e.clientY), hit: !!(target && target.contains(e.target)), on: e.target.id || e.target.className || e.target.tagName };
          },
          { capture: true, once: true }
        );
      }, selector)
      .catch(() => {});
    await adb("shell", "input", "tap", String(Math.round(box.x * box.dpr)), String(Math.round(top + box.y * box.dpr)));
    await sleep(250);
    const down = await page.evaluate(() => window.__appCheckDown || { hit: false, on: "nothing: no touch reached the page" }).catch((e) => ({ gone: String(e.message).slice(0, 80) }));
    say(`tap ${label}: aimed ${Math.round(box.x)},${Math.round(box.y)} (${Math.round(box.w)}x${Math.round(box.h)}); finger ${JSON.stringify(down)}; now at ${page.url()}`);
    // Only a hint: when a tap opens a page, the old page can be gone before it
    // records the touch. What the tap should do (open a page, make a sound)
    // is checked on its own, and that is what fails the check.
    if (down && !down.gone && !down.hit) {
      warnings.push(`${label}: ${down.x === undefined ? "no touch reached the page" : `the finger landed at ${down.x},${down.y} on "${down.on}", not on it`} (aimed at ${Math.round(box.x)},${Math.round(box.y)}; screen ${screenH}px, page ${box.innerH}px at ${box.dpr}x)`);
    }
    return true;
  }

  async function soundPlaying(ms = 4000) {
    const until = Date.now() + ms;
    while (Date.now() < until) {
      const audio = await adb("shell", "dumpsys", "audio");
      const mine = audio.split("\n").filter((l) => l.includes(`u/pid:${uid}/`) && /state:started/.test(l));
      if (mine.length) return true;
      await sleep(600);
    }
    return false;
  }

  let seenLog = 0;
  async function newLogLines(label) {
    try {
      const all = (await adb("logcat", "-d")).split("\n");
      const fresh = all.slice(seenLog);
      seenLog = all.length;
      const keep = fresh.filter((l) => /TapRoar|AndroidRuntime|chromium|cr_|lowmemorykiller|ActivityManager: (Process|Killing|ANR)|ActivityTaskManager| F /.test(l));
      if (keep.length) say(`log during ${label}:\n  ${keep.slice(-40).join("\n  ")}`);
    } catch (err) {
      say(`log during ${label}: unavailable (${String(err.message).slice(0, 80)})`);
    }
  }

  async function shot(name) {
    if (SHOTS) await device.screenshot({ path: join(SHOTS, `${name}.png`) });
  }

  async function backHome(label) {
    await adb("shell", "input", "keyevent", "KEYCODE_BACK");
    try {
      await page.waitForURL(ORIGIN + "/", { timeout: 10000 });
      await page.waitForSelector("#startBtn", { timeout: 10000 });
    } catch {
      problems.push(`${label}: the back button didn't come home`);
      await page.goto(ORIGIN + "/");
    }
  }

  // ---- Home ----
  try {
    await page.waitForURL(ORIGIN + "/", { timeout: 20000 });
    await page.waitForSelector(".play-areas .play-tile", { timeout: 20000 });
  } catch {
    problems.push(`home didn't open (at ${page.url()})`);
  }
  await sleep(2500);
  const tiles = await page.$$eval(".play-areas .play-tile", (els) => els.length).catch(() => 0);
  if (tiles !== 5) problems.push(`home shows ${tiles} tiles, expected 5`);
  const inApp = await page.evaluate(() => document.documentElement.dataset.app).catch(() => null);
  if (inApp !== "android") problems.push("app-mode.js didn't run on the home page");
  const feedback = await page.$eval("#feedbackBtn", (el) => getComputedStyle(el).display).catch(() => "none");
  if (feedback !== "none") problems.push("the feedback button shows in the app");
  await shot("1-home");
  say(`home: ${tiles} tiles, app mode ${inApp}, feedback button ${feedback}`);

  // ---- The phone voice ----
  const voices = await page.evaluate(
    () =>
      new Promise((resolve) => {
        const list = () => speechSynthesis.getVoices().map((v) => v.lang);
        if (list().length) return resolve(list());
        speechSynthesis.addEventListener("voiceschanged", () => resolve(list()), { once: true });
        setTimeout(() => resolve(list()), 8000);
      })
  );
  notes.push(`phone voices on this device: ${voices.length} (${[...new Set(voices)].slice(0, 12).join(", ")})`);
  say(notes.at(-1));
  if (!voices.length) warnings.push("no phone voices found on this device: lines nobody recorded would be silent");
  for (const [lang, text] of [
    ["en-IN", "The cow says moo moo!"],
    ["hi-IN", "गाय कहती है, मू मू!"]
  ]) {
    const said = await page.evaluate(
      ({ lang, text }) =>
        new Promise((resolve) => {
          const u = new SpeechSynthesisUtterance(text);
          u.lang = lang;
          let started = false;
          u.onstart = () => (started = true);
          u.onend = () => resolve(started ? "spoke" : "ended without starting");
          u.onerror = (e) => resolve(`error: ${e.error}`);
          speechSynthesis.speak(u);
          setTimeout(() => resolve(started ? "still speaking" : "no answer"), 10000);
        }),
      { lang, text }
    );
    notes.push(`phone voice, ${lang}: ${said}`);
    say(notes.at(-1));
    if (lang === "en-IN" && voices.length && said !== "spoke" && said !== "still speaking") problems.push(`the phone voice couldn't say an English line (${said})`);
    if (lang === "hi-IN" && said !== "spoke" && said !== "still speaking") warnings.push(`the phone voice couldn't say a Hindi line on this device (${said})`);
  }

  // ---- Each tile ----
  const areas = [
    {
      name: "Meadow Day",
      tile: "#meadowDayLink",
      url: "/meadow/",
      async play() {
        await page.waitForSelector("#playGo", { timeout: 10000 });
        await sleep(800);
        await tap("#playGo", "Meadow Day play");
        await sleep(2500);
        for (let i = 0; i < 4; i++) {
          await tap(`#spots .spot:nth-child(${(i % 3) + 1})`, "a meadow friend");
          await sleep(700);
        }
        return soundPlaying();
      }
    },
    {
      name: "Rhymes",
      tile: "#rhymesLink",
      url: "/rhymes/",
      async play() {
        await page.waitForSelector(".rhyme-card", { timeout: 10000 });
        await sleep(800);
        await tap(".rhyme-card", "the first rhyme");
        await sleep(1500);
        return soundPlaying(6000);
      }
    },
    {
      name: "Dhol",
      tile: "#dholLink",
      url: "/dhol/",
      async play() {
        await page.waitForSelector("#playBtn", { timeout: 10000 });
        await sleep(800);
        await tap("#playBtn", "Dhol play");
        await sleep(1500);
        for (let i = 0; i < 4; i++) {
          await tap("#dhol", "the dhol");
          await sleep(300);
        }
        return soundPlaying();
      }
    },
    {
      name: "Digger yard",
      tile: "#diggerLink",
      url: "/digger/",
      async play() {
        await page.waitForSelector("#playBtn", { timeout: 10000 });
        await sleep(800);
        await tap("#playBtn", "Digger play");
        await sleep(1500);
        await tap("#digger", "the digger");
        return soundPlaying();
      }
    }
  ];

  let n = 2;
  for (const area of areas) {
    if (!(await tap(area.tile, `${area.name} tile`))) continue;
    try {
      await page.waitForURL(ORIGIN + area.url, { timeout: 10000 });
    } catch {
      problems.push(`${area.name}: its tile didn't open it (at ${page.url()})`);
      await newLogLines(area.name);
      continue;
    }
    await newLogLines(area.name);
    const sound = await area.play().catch((e) => {
      problems.push(`${area.name}: ${e.message}`);
      return false;
    });
    notes.push(`${area.name}: opened, sound ${sound ? "playing" : "not heard"}`);
    say(notes.at(-1));
    if (!sound) problems.push(`${area.name}: no sound after the taps`);
    await shot(`${n++}-${area.name.toLowerCase().replace(/\W+/g, "-")}`);
    await backHome(area.name);
    await sleep(1500);
  }

  // ---- A to Z, last: it is part of the home page ----
  // On the CI emulator, starting A to Z (a second sound channel on the home
  // page, beside the dinos') stops the whole emulator, not just the app: the
  // device log simply ends with no crash in the app (four runs on Dec 21,
  // 2026). So it is played only with --with-abc, on a real phone or an
  // emulator with working sound; the browser check still plays it.
  const withAbc = args.includes("--with-abc");
  if (!withAbc) notes.push("A to Z: not played on this emulator (see the comment in app-check.mjs); check it on a phone");
  await page.waitForSelector("#startBtn", { timeout: 10000 }).catch(() => {});
  await sleep(800);
  if (withAbc && (await tap("#startBtn", "A to Z tile"))) {
    await page.waitForSelector("#keyboard .key", { state: "visible", timeout: 10000 }).catch(() => problems.push("A to Z: the letters didn't show"));
    await sleep(800);
    await tap("#keyboard .key", "the first letter");
    const sound = await soundPlaying();
    notes.push(`A to Z: opened, sound ${sound ? "playing" : "not heard"}`);
    if (!sound) problems.push("A to Z: no sound after tapping a letter");
    await shot(`${n++}-a-to-z`);
  }

  // ---- What the app itself saw ----
  const log = await adb("logcat", "-d", "-s", "TapRoarNet:*", "TapRoarWeb:*", "TapRoarSpeech:*", "TapRoar:*");
  for (const line of log.split("\n")) {
    if (/blocked (request|link)/.test(line)) outside.add(line.replace(/^.*blocked (request|link) /, "").trim());
    if (/ E TapRoarWeb/.test(line) && !problems.some((p) => line.includes(p.slice(-40)))) problems.push(`app log: ${line.trim()}`);
    if (/missing file/.test(line)) problems.push(`app log: ${line.trim()}`);
  }
  for (const u of outside) problems.push(`request for an address outside the app: ${u}`);

  await device.close();
  if (problems.length) await dumpLogs();
  else STOP_LOG();

  const md = [
    "## Android app check",
    "",
    ...notes.map((x) => `- ${x}`),
    "",
    problems.length ? "### Problems" : "No problems found.",
    ...problems.map((x) => `- ${x}`),
    ...(warnings.length ? ["", "### Warnings", ...warnings.map((x) => `- ${x}`)] : [])
  ].join("\n");
  console.log(md);
  if (process.env.GITHUB_STEP_SUMMARY) await appendFile(process.env.GITHUB_STEP_SUMMARY, md + "\n");
  process.exitCode = problems.length ? 1 : 0;
  // Nothing else should hold the run open (adb, the device link).
  setTimeout(() => process.exit(process.exitCode), 2000).unref();
}

main().catch((err) => {
  console.error(err);
  if (notes.length || problems.length) console.log(["", "Before it stopped:", ...notes, ...problems.map((p) => `PROBLEM ${p}`)].join("\n"));
  process.exitCode = 2;
  return dumpLogs().finally(() => setTimeout(() => process.exit(2), 2000).unref());
});
