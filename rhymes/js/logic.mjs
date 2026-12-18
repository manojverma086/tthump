/* =========================================================
   Rhymes page: the parts that don't touch the page
   (kept apart so tests can run them in Node).
   ========================================================= */

/**
 * Rhymes the page leaves out. Lakdi ki kathi is a 1983 film song with
 * lyrics by Gulzar, not a traditional rhyme, so it isn't ours to use.
 */
export const LEFT_OUT = new Set(["lakdi-ki-kathi"]);

/** The picture and the meadow friend who dances along, per rhyme. */
export const RHYME_ART = {
  "machli-jal-ki-rani": { prop: "fish", friend: "cat" },
  "aloo-kachaloo": { prop: "potato", friend: "monkey" },
  "chanda-mama": { prop: "moon", friend: "elephant" },
  "nani-teri-morni": { prop: "peacock", friend: "parrot" },
  "ek-kauwa-pyasa": { prop: "pot", friend: "crow" },
  "twinkle-star": { prop: "star", friend: "dog" },
  "humpty-dumpty": { prop: "egg", friend: "hen" },
  "baa-baa-black-sheep": { prop: "sheep", friend: "dog" },
  "row-your-boat": { prop: "boat", friend: "monkey" },
  "itsy-bitsy-spider": { prop: "spider", friend: "crow" }
};

const DEFAULT_ART = { prop: "star", friend: "cow" };

/** The picture and friend for a rhyme, with a safe default. */
export function artFor(id) {
  return RHYME_ART[id] || DEFAULT_ART;
}

/** Speech language for the phone voice, by rhyme language. */
export const SPEECH_LANG = { hi: "hi-IN", en: "en-IN" };

/**
 * One list of rhymes from the Hindi and English packs, in the order the
 * family plays in: Hindi first unless they picked English in Meadow Day.
 * Each item keeps its language so the right voice reads it.
 */
export function buildPlaylist(hiRhymes, enRhymes, lang = "both") {
  const tag = (list, l) =>
    (Array.isArray(list) ? list : [])
      .filter((r) => r && typeof r.id === "string" && !LEFT_OUT.has(r.id))
      .filter((r) => Array.isArray(r.segments) && r.segments.length > 0)
      .map((r) => ({ ...r, lang: l, art: artFor(r.id) }));
  const hi = tag(hiRhymes, "hi");
  const en = tag(enRhymes, "en");
  return lang === "en" ? [...en, ...hi] : [...hi, ...en];
}

/** The words to show for a segment: the opening "let's sing" line is for the voice only. */
export function lyricLines(rhyme) {
  return (rhyme?.segments || []).map((s) => String(s.text || "").trim()).filter(Boolean);
}

/**
 * When each line starts in a recording of `durationMs`, shared out by how
 * long each line is (a recording carries no timings of its own).
 */
export function lineStarts(lines, durationMs) {
  const lengths = lines.map((l) => Math.max(1, l.length));
  const total = lengths.reduce((a, b) => a + b, 0);
  if (!(durationMs > 0) || !total) return lines.map(() => 0);
  let at = 0;
  return lengths.map((len) => {
    const start = at;
    at += (len / total) * durationMs;
    return Math.round(start);
  });
}

/** Which line is being sung at `ms` into the recording. */
export function lineAt(starts, ms) {
  let i = 0;
  for (let k = 0; k < starts.length; k++) if (ms >= starts[k]) i = k;
  return i;
}

/** The rhyme after `id` in the list, going round to the first. */
export function nextRhyme(list, id) {
  if (!list.length) return null;
  const i = list.findIndex((r) => r.id === id);
  return list[(i + 1) % list.length];
}

/** Where a family's own take of a rhyme is kept on the phone (js/family-voice.mjs). */
export function rhymeClipKey(rhyme) {
  return `rhyme:${rhyme.lang}:${rhyme.id}`;
}

/**
 * What a rhyme plays from, best first: the family's own take, then the
 * site's recording, then the phone's voice line by line.
 */
export function rhymeSource(rhyme, has = () => false) {
  if (has(rhymeClipKey(rhyme))) return "family";
  if (rhyme.audio) return "site";
  return "voice";
}
