// The privacy page: Google Play asks every app for children to link one,
// and parents look for it. It must stay plain, listed and easy to find.
import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");
const read = (f) => readFile(path.join(root, f), "utf8");

describe("privacy page", () => {
  it("is in the sitemap and llms.txt, and the parents' page links to it", async () => {
    assert.match(await read("sitemap.xml"), /<loc>https:\/\/toddlerclicks\.com\/privacy\/<\/loc>/);
    assert.match(await read("llms.txt"), /https:\/\/toddlerclicks\.com\/privacy\//);
    assert.match(await read("about/index.html"), /href="\.\.\/privacy\/"/);
  });

  it("is a plain page with no scripts to run and nothing from other sites", async () => {
    const html = await read("privacy/index.html");
    assert.ok(!/<script(?![^>]*application\/ld\+json)/i.test(html));
    assert.match(html, /script-src 'none'/);
    assert.ok(!/<(link|img|iframe)[^>]+(src|href)="https?:\/\/(?!toddlerclicks\.com)/i.test(html));
  });

  it("covers the website and the app, the microphone, the feedback form and children, in English and Hindi", async () => {
    const html = await read("privacy/index.html");
    for (const words of [/Android/, /[Mm]icrophone/, /Formspree/, /[Cc]hildren/, /stay on the phone|stays on the phone/, /Last updated/]) assert.match(html, words);
    assert.match(html, /<section lang="hi">/);
  });
});
