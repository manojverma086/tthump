/* The Android app: what goes into it, and that nothing in it can reach the
   internet. The app's own Java code has its own tests under android/app/src/test,
   run by Gradle in the "Android app" check. */

import test from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, readFile, readdir, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import vm from "node:vm";
import { APP_CSP, ROOT, appPage, buildAndroidWeb } from "../scripts/build-android-web.mjs";

const PAGES = ["index.html", "meadow/index.html", "rhymes/index.html", "dhol/index.html", "digger/index.html", "about/index.html"];

let out;
let files;
test.before(async () => {
  out = await mkdtemp(join(tmpdir(), "tap-roar-app-"));
  files = await buildAndroidWeb(out);
});
test.after(async () => {
  if (out) await rm(out, { recursive: true, force: true });
});

test("the app's policy allows the app's own files and nothing else", () => {
  assert.match(APP_CSP, /default-src 'self'/);
  assert.match(APP_CSP, /connect-src 'self';/);
  assert.match(APP_CSP, /form-action 'self'$/);
  assert.doesNotMatch(APP_CSP, /https?:|\*/);
});

test("a page gets the app policy and loads app-mode.js before its own scripts", () => {
  const html =
    '<html><head>\n<meta http-equiv="Content-Security-Policy" content="default-src \'self\'; connect-src \'self\' https://formspree.io">\n' +
    '<script src="script.js"></script></head><body></body></html>';
  const page = appPage(html);
  assert.doesNotMatch(page, /formspree/);
  assert.ok(page.includes(APP_CSP));
  assert.ok(page.indexOf('src="/app-mode.js"') < page.indexOf('src="script.js"'));
  assert.equal(appPage(page), page, "running it twice changes nothing");
  assert.ok(appPage("<html><head></head></html>").includes(APP_CSP), "a page with no policy gets one");
});

test("every play area and the parents' page is in the app", () => {
  for (const p of PAGES) assert.ok(files.includes(p), p);
  assert.ok(files.includes("app-mode.js"));
  assert.ok(files.includes("sounds/d-dog.mp3"));
  assert.ok(files.includes("meadow/js/app.mjs"));
});

test("developer files stay out of the app", () => {
  for (const f of files) {
    assert.doesNotMatch(f, /^(tests|server|scripts|docs|lib|android|node_modules|\.github|\.git)\//, f);
    assert.ok(!["package.json", "package-lock.json", "CNAME", ".env.example", "robots.txt", "sitemap.xml", "llms.txt"].includes(f), f);
  }
});

test("every page in the app has only the app policy and loads app-mode.js first", async () => {
  const htmlFiles = files.filter((f) => f.endsWith(".html"));
  assert.ok(htmlFiles.length >= PAGES.length);
  for (const f of htmlFiles) {
    const html = await readFile(join(out, f), "utf8");
    const policies = html.match(/http-equiv=["']Content-Security-Policy["'][^>]*/gi) || [];
    assert.equal(policies.length, 1, `${f} has one policy`);
    assert.ok(policies[0].includes(APP_CSP), `${f} uses the app policy`);
    const firstScript = html.match(/<script[^>]*src="([^"]+)"/i);
    if (firstScript) assert.equal(firstScript[1], "/app-mode.js", `${f} loads app-mode.js first`);
  }
});

test("the website's own pages are not changed by the app build", async () => {
  for (const p of PAGES) {
    const html = await readFile(join(ROOT, p), "utf8");
    assert.doesNotMatch(html, /app-mode\.js/, p);
  }
});

test("every file a page links to is inside the app", async () => {
  const have = new Set(files);
  for (const p of PAGES) {
    const html = await readFile(join(out, p), "utf8");
    const dir = p.includes("/") ? p.slice(0, p.lastIndexOf("/") + 1) : "";
    for (const [, ref] of html.matchAll(/\b(?:src|href)="([^"#]+)"/g)) {
      if (/^(https?:|data:|mailto:|tel:)/.test(ref)) continue;
      let path = ref.split("?")[0];
      path = path.startsWith("/") ? path.slice(1) : new URL(path, "http://x/" + dir).pathname.slice(1);
      if (path === "" || path.endsWith("/")) path += "index.html";
      assert.ok(have.has(path), `${p} links to ${ref}, which is missing`);
    }
  }
});

test("no script, style or page in the app names another site to fetch from", async () => {
  // Addresses that appear in the files but are never fetched: the website's own
  // address in search-engine tags, schema.org in the page description, the SVG
  // namespace, the developer voice helpers (only used on a developer's own
  // computer) and the feedback form, which the app hides and its policy blocks.
  const KNOWN = new Set(["toddlerclicks.com", "schema.org", "www.w3.org", "127.0.0.1", "localhost", "192.168.x.x.", "formspree.io"]);
  for (const f of files.filter((x) => /\.(html|js|mjs|css|webmanifest|svg)$/.test(x))) {
    const text = await readFile(join(out, f), "utf8");
    for (const [, host] of text.matchAll(/https?:\/\/([a-zA-Z0-9.-]+)/g)) {
      assert.ok(KNOWN.has(host), `${f} names ${host}`);
      if (host === "formspree.io") assert.equal(f, "index.html");
    }
  }
});

test("the app asks for no internet permission and keeps family data off backups", async () => {
  const manifest = await readFile(join(ROOT, "android/app/src/main/AndroidManifest.xml"), "utf8");
  const permissions = [...manifest.matchAll(/<uses-permission[^>]*android:name="([^"]+)"/g)].map((m) => m[1]);
  assert.deepEqual(permissions, ["android.permission.RECORD_AUDIO"]);
  assert.doesNotMatch(manifest, /android\.permission\.INTERNET|ACCESS_NETWORK_STATE|AD_ID/);
  assert.match(manifest, /android:allowBackup="false"/);
  assert.match(manifest, /EnableSafeBrowsing" android:value="false"/);
  assert.match(manifest, /MetricsOptOut" android:value="true"/);
});

test("the app's address and the game folder match on both sides", async () => {
  const java = await readFile(join(ROOT, "android/app/src/main/java/com/toddlerclicks/taproar/LocalAssets.java"), "utf8");
  assert.match(java, /HOST = "appassets\.androidplatform\.net"/);
  assert.match(java, /FOLDER = "www"/);
  const gradle = await readFile(join(ROOT, "android/app/build.gradle"), "utf8");
  assert.match(gradle, /targetSdk 36/);
  const ignore = await readFile(join(ROOT, "android/.gitignore"), "utf8");
  assert.match(ignore, /app\/src\/main\/assets\/www\//);
  assert.match(ignore, /\*\.jks/);
});

/* ---------- app-mode.js, run in a pretend page ---------- */

function pretendPage({ bridge = true } = {}) {
  const sent = [];
  const html = { classList: new Set(), attrs: {}, lang: "en" };
  const doc = {
    documentElement: {
      classList: { add: (c) => html.classList.add(c) },
      setAttribute: (k, v) => (html.attrs[k] = v),
      appendChild() {},
      lang: "en"
    },
    head: { appendChild() {} },
    createElement: () => ({ textContent: "" })
  };
  const listeners = {};
  const win = {
    document: doc,
    navigator: { serviceWorker: { register: () => Promise.reject(new Error("real register")) } },
    EventTarget,
    Event,
    JSON,
    Math,
    Promise,
    Object,
    Number,
    String,
    TypeError,
    console,
    addEventListener: (t, fn) => (listeners[t] = fn)
  };
  if (bridge) {
    win.TapRoarSpeech = { postMessage: (s) => sent.push(JSON.parse(s)), onmessage: null };
  }
  win.window = win;
  vm.createContext(win);
  return { win, sent, html, listeners };
}

async function runShim(page) {
  const code = await readFile(join(ROOT, "android/web/app-mode.js"), "utf8");
  vm.runInContext(code, page.win);
}

test("app-mode.js marks the page and skips the service worker", async () => {
  const page = pretendPage({ bridge: false });
  await runShim(page);
  assert.ok(page.html.classList.has("in-app"));
  assert.equal(page.html.attrs["data-app"], "android");
  assert.equal(await page.win.navigator.serviceWorker.register("sw.js"), undefined);
  assert.equal(page.win.speechSynthesis, undefined, "no bridge, no stand-in voice");
});

test("app-mode.js gives the game a phone voice through the app's speech bridge", async () => {
  const page = pretendPage();
  await runShim(page);
  const { win, sent } = page;
  assert.deepEqual(sent[0], { type: "voices" });

  let changed = 0;
  win.speechSynthesis.addEventListener("voiceschanged", () => changed++);
  win.TapRoarSpeech.onmessage({ data: JSON.stringify({ type: "voices", voices: [{ name: "hi-in-x-local", lang: "hi-IN", default: false }] }) });
  assert.equal(changed, 1);
  const [hindi] = win.speechSynthesis.getVoices();
  assert.equal(hindi.lang, "hi-IN");
  assert.equal(hindi.localService, true);

  const u = new win.SpeechSynthesisUtterance("गाय कहती है, मू मू!");
  u.voice = hindi;
  u.rate = 0.9;
  const events = [];
  u.onstart = () => events.push("start");
  u.onend = () => events.push("end");
  win.speechSynthesis.speak(u);
  const speak = sent.at(-1);
  assert.equal(speak.type, "speak");
  assert.equal(speak.text, "गाय कहती है, मू मू!");
  assert.equal(speak.lang, "hi-IN");
  assert.equal(speak.voice, "hi-in-x-local");
  assert.equal(speak.rate, 0.9);
  assert.equal(win.speechSynthesis.pending, true);

  win.TapRoarSpeech.onmessage({ data: JSON.stringify({ type: "start", id: speak.id }) });
  assert.equal(win.speechSynthesis.speaking, true);
  win.TapRoarSpeech.onmessage({ data: JSON.stringify({ type: "end", id: speak.id }) });
  assert.deepEqual(events, ["start", "end"]);
  assert.equal(win.speechSynthesis.speaking, false);
  assert.equal(win.speechSynthesis.pending, false);
});

test("cancel stops the line at once and later news about it is ignored", async () => {
  const page = pretendPage();
  await runShim(page);
  const { win, sent } = page;
  const u = new win.SpeechSynthesisUtterance("The cow says moo");
  u.lang = "en-IN";
  const errors = [];
  u.addEventListener("error", (e) => errors.push(e.error));
  u.onend = () => errors.push("end should not fire");
  win.speechSynthesis.speak(u);
  const id = sent.at(-1).id;
  win.TapRoarSpeech.onmessage({ data: JSON.stringify({ type: "start", id }) });
  win.speechSynthesis.cancel();
  assert.deepEqual(sent.at(-1), { type: "cancel" });
  assert.deepEqual(errors, ["interrupted"]);
  win.TapRoarSpeech.onmessage({ data: JSON.stringify({ type: "end", id }) });
  assert.deepEqual(errors, ["interrupted"]);
  assert.equal(win.speechSynthesis.speaking, false);
});

test("a language with no voice on the phone ends the line instead of hanging", async () => {
  const page = pretendPage();
  await runShim(page);
  const { win, sent } = page;
  const u = new win.SpeechSynthesisUtterance("नमस्ते");
  u.lang = "hi-IN";
  let error = null;
  u.onerror = (e) => (error = e.error);
  win.speechSynthesis.speak(u);
  win.TapRoarSpeech.onmessage({ data: JSON.stringify({ type: "error", id: sent.at(-1).id, error: "language-unavailable" }) });
  assert.equal(error, "language-unavailable");
});

test("the game's own folders have no Android build output in them", async () => {
  const top = await readdir(ROOT);
  assert.ok(!top.includes("www"));
});

test("the app build tries Google's copy of Maven Central before the main one", async () => {
  const settings = await readFile(join(ROOT, "android/settings.gradle"), "utf8");
  for (const block of ["pluginManagement", "dependencyResolutionManagement"]) {
    const part = settings.slice(settings.indexOf(block));
    const mirror = part.indexOf("maven-central.storage-download.googleapis.com");
    assert.ok(mirror > 0 && mirror < part.indexOf("mavenCentral()"), `${block} lists the mirror first`);
  }
});
