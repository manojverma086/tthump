/* =========================================================
   Copies the game into the Android app.

   The app plays the very same pages as toddlerclicks.com, bundled inside
   the APK so it works with no internet at all. This script copies the
   site's own files into android/app/src/main/assets/www/ (a folder git
   ignores) and makes three small changes to the copies only:

     1. Each page's Content-Security-Policy allows no address but the
        app's own files (the website's copy also allows the grown-ups'
        feedback form and the developer voice helpers on 127.0.0.1).
     2. Each page loads /app-mode.js first. It marks the page as running
        in the app, hides the feedback button (the app has no internet
        permission, so that form could never send) and skips the offline
        service worker, which the app doesn't need.
     3. Developer-only files (tests, server, scripts, docs, CI) stay out.

   The website's own files are never changed.

     node scripts/build-android-web.mjs [--out <folder>]
   ========================================================= */

import { cp, mkdir, readFile, readdir, rm, stat, writeFile } from "node:fs/promises";
import { dirname, join, normalize, relative, resolve, sep } from "node:path";
import { fileURLToPath } from "node:url";

export const ROOT = normalize(join(dirname(fileURLToPath(import.meta.url)), ".."));
export const DEFAULT_OUT = join(ROOT, "android", "app", "src", "main", "assets", "www");

/** Folders and files that are for developers, not for the game. */
export const LEFT_OUT = new Set([
  ".git",
  ".github",
  ".cache",
  "node_modules",
  "android",
  "tests",
  "server",
  "scripts",
  "docs",
  "lib",
  "CNAME",
  ".env",
  ".env.example",
  ".gitignore",
  "package.json",
  "package-lock.json",
  "robots.txt",
  "sitemap.xml",
  "llms.txt",
  "og-image.png",
  ".DS_Store"
]);

/** The policy every page gets inside the app: its own files only. */
export const APP_CSP =
  "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; " +
  "media-src 'self' data: blob:; connect-src 'self'; font-src 'self'; object-src 'none'; base-uri 'self'; form-action 'self'";

const CSP_META = /<meta\s+http-equiv=["']Content-Security-Policy["']\s+content=(?:"[^"]*"|'[^']*')\s*\/?>/gi;
const SHIM_TAG = '<script src="/app-mode.js"></script>';

/** Changes one page's HTML for the app. */
export function appPage(html) {
  const meta = `<meta http-equiv="Content-Security-Policy" content="${APP_CSP}">`;
  // Every policy on the page is replaced by the one app policy.
  let found = false;
  let out = html.replace(CSP_META, () => (found ? "" : ((found = true), meta)));
  if (!found) out = out.replace(/<head>/i, `<head>\n${meta}`);
  if (!out.includes(SHIM_TAG)) {
    // Right after the policy, so it runs before any of the page's own scripts.
    out = out.replace(meta, `${meta}\n${SHIM_TAG}`);
  }
  return out;
}

async function walk(dir, files = []) {
  for (const entry of await readdir(dir, { withFileTypes: true })) {
    const full = join(dir, entry.name);
    const rel = relative(ROOT, full);
    if (rel.split(sep).length === 1 && LEFT_OUT.has(entry.name)) continue;
    if (entry.name === ".DS_Store") continue;
    if (entry.isDirectory()) await walk(full, files);
    else if (entry.isFile()) files.push(rel);
  }
  return files;
}

/** Builds the app's copy of the game. Returns the list of files copied. */
export async function buildAndroidWeb(out = DEFAULT_OUT) {
  await rm(out, { recursive: true, force: true });
  await mkdir(out, { recursive: true });
  const files = await walk(ROOT);
  for (const rel of files) {
    const to = join(out, rel);
    await mkdir(dirname(to), { recursive: true });
    if (rel.endsWith(".html")) await writeFile(to, appPage(await readFile(join(ROOT, rel), "utf8")));
    else await cp(join(ROOT, rel), to);
  }
  await cp(join(ROOT, "android", "web", "app-mode.js"), join(out, "app-mode.js"));
  return [...files, "app-mode.js"].map((f) => f.split(sep).join("/")).sort();
}

if (process.argv[1] && fileURLToPath(import.meta.url) === normalize(process.argv[1])) {
  const args = process.argv.slice(2);
  const out = args.includes("--out") ? resolve(args[args.indexOf("--out") + 1]) : DEFAULT_OUT;
  const files = await buildAndroidWeb(out);
  let bytes = 0;
  for (const f of files) bytes += (await stat(join(out, f))).size;
  console.log(`Copied ${files.length} files (${(bytes / 1048576).toFixed(1)} MB) to ${relative(ROOT, out) || out}`);
}
