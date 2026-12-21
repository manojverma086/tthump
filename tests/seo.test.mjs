// How search engines and AI assistants see the site: every page in the
// sitemap has a real title, description, canonical address, share image and
// valid structured data, and none of them loads a tracker.
import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { access, readFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");
const SITE = "https://toddlerclicks.com";
const read = (f) => readFile(path.join(root, f), "utf8");

/** "https://toddlerclicks.com/meadow/" -> "meadow/index.html" */
function fileFor(url) {
  const p = url.slice(SITE.length).replace(/^\//, "");
  return p === "" ? "index.html" : `${p}index.html`;
}

function meta(html, attr, name) {
  const re = new RegExp(`<meta\\s+${attr}="${name}"\\s+content="([^"]*)"`, "i");
  return html.match(re)?.[1];
}

async function sitemapUrls() {
  const xml = await read("sitemap.xml");
  return [...xml.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1]);
}

describe("search and AI visibility", () => {
  it("lists the home page, Meadow Day and the parents' page in the sitemap", async () => {
    const urls = await sitemapUrls();
    for (const u of [`${SITE}/`, `${SITE}/meadow/`, `${SITE}/about/`]) assert.ok(urls.includes(u), u);
    for (const u of urls) await access(path.join(root, fileFor(u)));
  });

  it("gives every sitemap page a title, description, canonical, share image and one h1", async () => {
    for (const url of await sitemapUrls()) {
      const html = await read(fileFor(url));
      const title = html.match(/<title>([^<]+)<\/title>/)?.[1] ?? "";
      assert.ok(title.length >= 20 && title.length <= 90, `${url} title length ${title.length}`);
      const desc = meta(html, "name", "description") ?? "";
      assert.ok(desc.length >= 80 && desc.length <= 200, `${url} description length ${desc.length}`);
      assert.match(html, new RegExp(`<link rel="canonical" href="${url}">`), `${url} canonical`);
      assert.equal(meta(html, "property", "og:url"), url);
      const img = meta(html, "property", "og:image");
      assert.ok(img?.startsWith(`${SITE}/`), `${url} og:image`);
      await access(path.join(root, img.slice(SITE.length + 1)));
      assert.equal((html.match(/<h1[\s>]/g) ?? []).length >= 1, true, `${url} has an h1`);
    }
  });

  it("has structured data that parses", async () => {
    for (const url of await sitemapUrls()) {
      const html = await read(fileFor(url));
      const blocks = [...html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)];
      assert.ok(blocks.length >= 1, `${url} has JSON-LD`);
      for (const b of blocks) {
        const data = JSON.parse(b[1]);
        assert.equal(data["@context"], "https://schema.org");
      }
    }
  });

  it("loads no analytics or trackers on any page", async () => {
    for (const url of await sitemapUrls()) {
      const html = await read(fileFor(url));
      assert.ok(!/cloudflareinsights|googletagmanager|google-analytics|gtag\(|goatcounter|facebook\.net|clarity\.ms/i.test(html), url);
    }
  });

  it("keeps the parents' page plain: readable text and no scripts to run", async () => {
    const html = await read("about/index.html");
    assert.ok(!/<script(?![^>]*application\/ld\+json)/i.test(html));
    assert.match(html, /lang="hi"/);
    const text = html.replace(/<script[\s\S]*?<\/script>|<style[\s\S]*?<\/style>|<[^>]+>/g, " ");
    assert.ok(text.split(/\s+/).filter(Boolean).length > 400, "enough words to describe the site");
  });

  it("points robots.txt at the sitemap and keeps game files crawlable", async () => {
    const robots = await read("robots.txt");
    assert.match(robots, new RegExp(`Sitemap: ${SITE}/sitemap.xml`));
    for (const dir of ["/js/", "/meadow/", "/sounds/", "/stories/", "/about/"]) {
      assert.ok(!robots.includes(`Disallow: ${dir}`), `${dir} must stay crawlable`);
    }
  });

  it("has an llms.txt that links only to real pages", async () => {
    const txt = await read("llms.txt");
    assert.match(txt, /^# Tap & Roar/);
    const urls = await sitemapUrls();
    for (const m of txt.matchAll(/\]\((https:\/\/[^)]+)\)/g)) assert.ok(urls.includes(m[1]), m[1]);
  });
});

// Dec 21, 2026: help families find the site in Google, in English and Hindi.
describe("search visibility, round 2", () => {
  it("leads the home title and visible text with what parents search for", async () => {
    const html = await read("index.html");
    const title = html.match(/<title>([^<]+)<\/title>/)[1];
    assert.match(title, /^Free toddler games in Hindi &amp; English/);
    const promise = html.match(/<p class="home-promise">([\s\S]*?)<\/p>/)[1];
    assert.match(promise, /Free toddler games for ages 2 to 3/, "the words people search are on the page, not only in the head");
  });

  it("has exactly one h1 on every sitemap page", async () => {
    for (const url of await sitemapUrls()) {
      const html = await read(fileFor(url));
      assert.equal((html.match(/<h1[\s>]/g) ?? []).length, 1, url);
    }
  });

  it("has a real Hindi parents' page, paired with the English one", async () => {
    const hi = await read("hi/index.html");
    assert.match(hi, /<html lang="hi">/);
    const title = hi.match(/<title>([^<]+)<\/title>/)[1];
    assert.match(title, /बच्चों के मुफ़्त खेल/);
    assert.match(title, /जानवरों की आवाज़/);
    assert.equal(meta(hi, "property", "og:locale"), "hi_IN");
    const text = hi.replace(/<script[\s\S]*?<\/script>|<style[\s\S]*?<\/style>|<[^>]+>/g, " ");
    assert.ok(text.split(/\s+/).filter(Boolean).length > 400, "enough Hindi words to describe the site");
    assert.ok(!/<script(?![^>]*application\/ld\+json)/i.test(hi), "no scripts to run");
  });

  it("links the English and Hindi pages both ways, in the pages and the sitemap", async () => {
    const pairs = { "about/index.html": "https://toddlerclicks.com/about/", "hi/index.html": "https://toddlerclicks.com/hi/" };
    for (const f of Object.keys(pairs)) {
      const html = await read(f);
      assert.match(html, /<link rel="alternate" hreflang="en-IN" href="https:\/\/toddlerclicks\.com\/about\/">/, f);
      assert.match(html, /<link rel="alternate" hreflang="hi-IN" href="https:\/\/toddlerclicks\.com\/hi\/">/, f);
      assert.match(html, /<link rel="alternate" hreflang="x-default" href="https:\/\/toddlerclicks\.com\/about\/">/, f);
    }
    assert.match(await read("about/index.html"), /href="\.\.\/hi\/"/, "parents can reach the Hindi page");
    const xml = await read("sitemap.xml");
    assert.match(xml, /xmlns:xhtml="http:\/\/www\.w3\.org\/1999\/xhtml"/);
    for (const url of Object.values(pairs)) {
      const entry = xml.match(new RegExp(`<url>\\s*<loc>${url}</loc>[\\s\\S]*?</url>`))[0];
      assert.match(entry, /hreflang="en-IN"/, url);
      assert.match(entry, /hreflang="hi-IN"/, url);
    }
  });

  it("lists every game page on the parents' page", async () => {
    const about = await read("about/index.html");
    for (const href of ["../meadow/", "../rhymes/", "../dhol/", "../digger/"]) assert.ok(about.includes(`href="${href}"`), href);
    assert.doesNotMatch(about, /home page opens on Meadow Day/, "describes today's home page");
  });

  it("serves a friendly not-found page that search engines skip", async () => {
    const html = await read("404.html");
    assert.match(html, /<meta name="robots" content="noindex">/);
    assert.match(html, /href="\/"/);
    assert.ok(!/href="\.\.?\//.test(html), "links work from any depth");
    assert.ok(!(await sitemapUrls()).some((u) => u.includes("404")));
  });

  it("keeps sitemap dates real", async () => {
    const xml = await read("sitemap.xml");
    for (const m of xml.matchAll(/<lastmod>([^<]+)<\/lastmod>/g)) {
      assert.match(m[1], /^\d{4}-\d{2}-\d{2}$/);
      assert.ok(!Number.isNaN(Date.parse(m[1])), m[1]);
    }
  });
});
