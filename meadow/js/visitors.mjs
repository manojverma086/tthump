/* =========================================================
   Meadow Day — today's visitor (Dec 19, 2026)

   In the first real-phone playtest the child lost interest after a few
   minutes, and simulated testers said there was "too little to come back
   to". So every time play starts, a different friend comes to visit the
   meadow: a peacock, a rabbit, a frog, a duck, a squirrel or a tortoise.
   It walks in, stands on the hill, and does its own little move and sound
   whenever it is tapped. Nothing to win or lose, no timer, no score.

   Which visitor comes is picked on the phone (a shuffled bag kept in
   localStorage, so no visitor comes twice in a row and every one comes
   round). Nothing is sent anywhere. Art is drawn in SVG here, sounds are
   made in code: no image or sound files, works offline.

   Pure module (no DOM), so tests can import it under Node. It imports
   nothing, so the page never loads a second copy of another module.
   ========================================================= */

/** localStorage key for the bag of visitors still to come. */
export const VISITOR_KEY = "meadowDay.visitor";
/** How long after play starts the visitor walks in (after "Who is hiding?" begins). */
export const VISITOR_ARRIVE_MS = 1200;
/** How long the grown-up's line about the visitor stays before the moment's own line returns. */
export const VISITOR_TIP_MS = 6000;
/** A tap sooner than this after the last sound still moves, but makes no new sound, so a toddler mashing it never piles sounds up. */
export const VISITOR_REST_MS = 500;

/**
 * Six friends who are not in the hiding game, so each visit brings someone new.
 * `move` names the visitor's own tap move in meadow.css (.visitor.is-<move>).
 * `line` is what the narrator says on a second tap. Hindi `deva` is what the
 * phone's Hindi voice reads (it stumbles on Roman spellings).
 */
export const VISITORS = [
  {
    id: "peacock", move: "dance",
    hi: "Mor", deva: "मोर", en: "Peacock",
    line: { hi: "Mor naach raha hai!", deva: "मोर नाच रहा है!", en: "The peacock is dancing!" },
    came: { hi: "Aaj mor aaya hai!", deva: "आज मोर आया है!", en: "A peacock came to visit!" }
  },
  {
    id: "rabbit", move: "hop",
    hi: "Khargosh", deva: "खरगोश", en: "Rabbit",
    line: { hi: "Khargosh kood raha hai!", deva: "खरगोश कूद रहा है!", en: "The rabbit goes hop hop!" },
    came: { hi: "Aaj khargosh aaya hai!", deva: "आज खरगोश आया है!", en: "A rabbit came to visit!" }
  },
  {
    id: "frog", move: "leap",
    hi: "Mendhak", deva: "मेंढक", en: "Frog",
    line: { hi: "Mendhak bolta hai, tarr tarr!", deva: "मेंढक बोलता है, टर्र टर्र!", en: "The frog says ribbit ribbit!" },
    came: { hi: "Aaj mendhak aaya hai!", deva: "आज मेंढक आया है!", en: "A frog came to visit!" }
  },
  {
    id: "duck", move: "waddle",
    hi: "Batakh", deva: "बत्तख", en: "Duck",
    line: { hi: "Batakh kehti hai, quack quack!", deva: "बत्तख कहती है, क्वैक क्वैक!", en: "The duck says quack quack!" },
    came: { hi: "Aaj batakh aayi hai!", deva: "आज बत्तख आई है!", en: "A duck came to visit!" }
  },
  {
    id: "squirrel", move: "flick",
    hi: "Gilahri", deva: "गिलहरी", en: "Squirrel",
    line: { hi: "Gilahri kehti hai, chik chik!", deva: "गिलहरी कहती है, चिक चिक!", en: "The squirrel says chik chik!" },
    came: { hi: "Aaj gilahri aayi hai!", deva: "आज गिलहरी आई है!", en: "A squirrel came to visit!" }
  },
  {
    id: "tortoise", move: "peek",
    hi: "Kachhua", deva: "कछुआ", en: "Tortoise",
    line: { hi: "Kachhua dheere dheere chalta hai!", deva: "कछुआ धीरे धीरे चलता है!", en: "The tortoise goes slow, slow!" },
    came: { hi: "Aaj kachhua aaya hai!", deva: "आज कछुआ आया है!", en: "A tortoise came to visit!" }
  }
];

export const VISITOR_IDS = VISITORS.map((v) => v.id);
export const visitorById = Object.fromEntries(VISITORS.map((v) => [v.id, v]));

/* ---------------- which visitor comes ---------------- */

function shuffled(ids, rng) {
  const a = ids.slice();
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

/** Reads what localStorage held; anything odd gives a fresh start. */
export function parseVisitorState(raw) {
  let s = raw;
  if (typeof raw === "string") {
    try { s = JSON.parse(raw); } catch { s = null; }
  }
  if (!s || typeof s !== "object") return { bag: [], last: null };
  const bag = Array.isArray(s.bag) ? s.bag.filter((id, i, all) => VISITOR_IDS.includes(id) && all.indexOf(id) === i) : [];
  const last = VISITOR_IDS.includes(s.last) ? s.last : null;
  return { bag, last };
}

/**
 * The visitor for this visit, and the state to keep for the next one.
 * A shuffled bag: every visitor comes once before any comes again, and
 * never the same one twice in a row, even when a new bag starts.
 * `saved` is what was stored (string or object); returns { id, state }.
 */
export function nextVisitor(saved, rng = Math.random) {
  const { bag, last } = parseVisitorState(saved);
  let left = bag.filter((id) => id !== last);
  if (!left.length) {
    left = shuffled(VISITOR_IDS, rng);
    // A new bag must not start with the one who just came.
    if (left[0] === last) left.push(left.shift());
  }
  const [id, ...rest] = left;
  return { id, state: { bag: rest, last: id } };
}

/* ---------------- what a tap does ---------------- */

/**
 * The move for the n-th tap (1, 2, 3...): the visitor's own move, then a
 * happy bounce, then its own move again, so each tap looks a little different.
 */
export function visitorMove(id, tapCount) {
  const v = visitorById[id];
  if (!v) return null;
  return tapCount % 2 === 1 ? v.move : "bounce";
}

/**
 * What the narrator says on the n-th tap, in the moment's language(s):
 * its name first ("Mor!"), then its line ("Mor naach raha hai!"), and so on.
 * Returns [{ text, lang }] with Hindi in Devanagari for the phone's voice.
 */
export function visitorSpeech(id, tapCount, langs) {
  const v = visitorById[id];
  if (!v || !Array.isArray(langs)) return [];
  const naming = tapCount % 2 === 1;
  return langs
    .filter((l) => l === "hi" || l === "en")
    .map((l) => {
      if (naming) return { text: l === "hi" ? `${v.deva}!` : `${v.en}!`, lang: l };
      return { text: l === "hi" ? v.line.deva : v.line.en, lang: l };
    });
}

/**
 * The grown-up's line when the visitor arrives, like coplayPrompt in
 * logic.mjs: [{ lang, text, deva? }], Hindi first in "both".
 */
export function visitorPrompt(id, mode) {
  const v = visitorById[id];
  if (!v) return [];
  const langs = mode === "hi" ? ["hi"] : mode === "en" ? ["en"] : ["hi", "en"];
  return langs.map((l) =>
    l === "hi"
      ? { lang: "hi", text: `${v.came.hi} Namaste bolo!`, deva: `${v.came.deva} नमस्ते बोलो!` }
      : { lang: "en", text: `${v.came.en} Say hello!` }
  );
}

/** Does this tap get a sound? Not when the last one was under VISITOR_REST_MS ago. */
export function visitorSoundDue(lastSoundAt, now, restMs = VISITOR_REST_MS) {
  if (!Number.isFinite(now)) return false;
  if (!Number.isFinite(lastSoundAt) || lastSoundAt <= 0) return true;
  return now - lastSoundAt >= restMs;
}

/**
 * The tap count that picks the language in "Both": a name and its line
 * (taps 1 and 2, 3 and 4...) share one language, so a run of taps gives
 * the Hindi name and line, then the English ones, never half of each.
 */
export function visitorTurn(tapCount) {
  return Math.max(0, Math.floor((tapCount - 1) / 2));
}

/* ---------------- where it stands ---------------- */

/** Its size, as a share of the screen's shorter side, within these limits (px). */
export const VISITOR_SHARE = 0.21;
export const VISITOR_MIN_PX = 56;
export const VISITOR_MAX_PX = 124;
/** How far its feet tuck down over the top of the hiding places (px). */
export const VISITOR_TUCK_PX = 6;
/** Room kept at the screen's edge (px). */
export const VISITOR_EDGE_PX = 8;

/** Do two boxes { left, top, right, bottom } overlap? */
function overlaps(a, b) {
  return a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom;
}

/**
 * Where the visitor stands, in page pixels: on the ground, never over a
 * hiding place or the hungry friend, so it can't hide one or catch its taps.
 *   groundTop: where its feet go (the top of the hiding places, or of the grass)
 *   rightCeiling / leftCeiling: the lowest thing above it on that side
 *     (the sun on the right, the grown-up buttons on the left)
 *   avoid: boxes it must not cover (the hungry friend and its wish bubble);
 *     it climbs on top of one in its way, if there is room
 *   landscape: sideways phone (the game buttons stand at the right edge)
 * Portrait: the right of the hill, or the left if there is no room there.
 * Sideways: the left of the hill, clear of the kite and the hungry friend.
 * Returns { left, top, size, side }, or null if the numbers are missing.
 */
export function visitorPlace({ groundTop, rightCeiling = 0, leftCeiling = 0, viewWidth, viewHeight, landscape = false, avoid = [] }) {
  if (![groundTop, rightCeiling, leftCeiling, viewWidth, viewHeight].every(Number.isFinite) || viewWidth <= 0 || viewHeight <= 0) return null;
  const boxes = (Array.isArray(avoid) ? avoid : []).filter((r) => r && ["left", "top", "right", "bottom"].every((k) => Number.isFinite(r[k])));
  const wanted = Math.min(VISITOR_MAX_PX, Math.max(VISITOR_MIN_PX, Math.min(viewWidth, viewHeight) * VISITOR_SHARE));
  const x = {
    right: (size) => viewWidth - size - Math.max(VISITOR_EDGE_PX, viewWidth * 0.04),
    left: () => Math.max(VISITOR_EDGE_PX, viewWidth * (landscape ? 0.18 : 0.24)),
    middle: (size) => (viewWidth - size) / 2
  };
  const ceiling = { right: rightCeiling, left: leftCeiling };
  for (const side of landscape ? ["left"] : ["right", "left"]) {
    let feet = groundTop + VISITOR_TUCK_PX;
    for (let step = 0; step <= boxes.length; step++) {
      const room = feet - ceiling[side];
      if (room < VISITOR_MIN_PX) break;
      const size = Math.round(Math.min(wanted, room));
      const at = { left: Math.round(x[side](size)), top: Math.round(feet - size), size, side };
      const hit = boxes.find((r) => overlaps({ left: at.left, top: at.top, right: at.left + size, bottom: at.top + size }, r));
      if (!hit) return at;
      feet = hit.top - 2; // stand on top of what is in the way
    }
  }
  // A very small screen: small, in the middle of the sky above the hiding places.
  const size = VISITOR_MIN_PX;
  return { left: Math.round(x.middle(size)), top: Math.round(Math.max(0, groundTop + VISITOR_TUCK_PX - size)), size, side: "middle" };
}

/* ---------------- sounds, made in code ---------------- */

// Same rules as sounds.mjs: soft waves, fade-ins, quiet, middle pitches, short.
const n = (freq, to, start, dur, gain, wave = "sine", attack = 0.02) => ({ freq, to, start, dur, gain, wave, attack });

const CALLS = {
  // "Mee-aao!": the peacock's call, a rise and a fall, twice, the second softer.
  peacock: () => [
    n(660, 1040, 0, 0.2, 0.07, "triangle", 0.03),
    n(1040, 620, 0.2, 0.26, 0.07, "triangle", 0.02),
    n(660, 980, 0.62, 0.18, 0.05, "triangle", 0.03),
    n(980, 600, 0.8, 0.22, 0.05, "triangle", 0.02)
  ],
  // Three soft thumps of little feet, then a tiny squeak.
  rabbit: () => [
    n(220, 320, 0, 0.08, 0.08), n(220, 320, 0.18, 0.08, 0.08), n(220, 320, 0.36, 0.08, 0.08),
    n(900, 1200, 0.56, 0.1, 0.05, "sine", 0.015)
  ],
  // "Tarr tarr": two low, buzzy croaks.
  frog: () => [
    n(240, 170, 0, 0.16, 0.09, "triangle", 0.015),
    n(260, 180, 0.28, 0.18, 0.09, "triangle", 0.015)
  ],
  // "Quack quack": two quick falling honks.
  duck: () => [
    n(640, 420, 0, 0.15, 0.08, "triangle", 0.012),
    n(660, 430, 0.26, 0.17, 0.08, "triangle", 0.012)
  ],
  // "Chik chik chik chik": tiny high chirps.
  squirrel: () => [0, 0.11, 0.22, 0.33].map((s) => n(1250, 1480, s, 0.05, 0.05, "sine", 0.01)),
  // A slow, sleepy "bloop... bloop".
  tortoise: () => [
    n(280, 210, 0, 0.3, 0.07, "sine", 0.06),
    n(240, 180, 0.42, 0.36, 0.06, "sine", 0.06)
  ]
};

/** The visitor's own sound for a tap: [{ freq, to, start, dur, gain, wave, attack }]. */
export function visitorNotes(id) {
  const make = CALLS[id];
  return make ? make() : [];
}

/** A little "ta-da" as the visitor arrives. */
export function arriveNotes() {
  return [
    n(523, 587, 0, 0.12, 0.05, "sine", 0.015),
    n(659, 698, 0.12, 0.12, 0.05, "sine", 0.015),
    n(784, 880, 0.24, 0.2, 0.05, "sine", 0.015)
  ];
}

/* ---------------- drawings ---------------- */

const INK = "#3d2e5c";
const LINE = `stroke="${INK}" stroke-width="3" stroke-linejoin="round" stroke-linecap="round"`;
const eye = (x, y, r = 5) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${INK}"/><circle cx="${x + r * 0.35}" cy="${y - r * 0.35}" r="${r * 0.35}" fill="#fff"/>`;
const cheek = (x, y) => `<ellipse cx="${x}" cy="${y}" rx="7" ry="4.5" fill="#ff8fb8" opacity="0.55"/>`;

// Each drawing fills a 200 x 200 box facing right, feet on the ground (y = 196).
const DRAW = {
  // A peacock with its tail fanned out behind it.
  peacock: () => {
    const feathers = Array.from({ length: 9 }, (_, i) => {
      const ang = -70 + i * 17.5;
      const fill = i % 2 ? "#3fae8c" : "#4fc49a";
      return `<g transform="rotate(${ang} 100 150)"><ellipse cx="100" cy="92" rx="15" ry="44" fill="${fill}" ${LINE}/>` +
        `<ellipse cx="100" cy="60" rx="9" ry="11" fill="#2b6fd6" ${LINE}/><circle cx="100" cy="60" r="4" fill="#ffd23f"/></g>`;
    }).join("");
    return `
    <g class="v-tail">${feathers}</g>
    <path d="M92 196 L95 170 M108 196 L105 170" stroke="#e0a030" stroke-width="5" stroke-linecap="round"/>
    <ellipse cx="100" cy="150" rx="26" ry="30" fill="#2f6fd0" ${LINE}/>
    <path d="M90 132 Q86 104 96 88 L114 90 Q108 110 112 132 Z" fill="#2f6fd0" ${LINE}/>
    <circle cx="106" cy="86" r="15" fill="#2f6fd0" ${LINE}/>
    <path d="M102 72 L96 54 M106 71 L106 52 M110 72 L116 54" stroke="${INK}" stroke-width="2.5" stroke-linecap="round"/>
    <circle cx="96" cy="53" r="4" fill="#2b6fd6" ${LINE}/><circle cx="106" cy="51" r="4" fill="#2b6fd6" ${LINE}/><circle cx="116" cy="53" r="4" fill="#2b6fd6" ${LINE}/>
    <path d="M100 90 Q106 96 114 92" fill="none" stroke="#fff" stroke-width="3" stroke-linecap="round"/>
    ${eye(110, 83, 4.5)}
    <path d="M119 84 L131 89 L119 93 Z" fill="#f2a93b" ${LINE}/>`;
  },

  // A sitting rabbit with long ears and a cotton tail.
  rabbit: () => `
    <ellipse cx="94" cy="160" rx="46" ry="34" fill="#f4f1ee" ${LINE}/>
    <circle cx="52" cy="160" r="13" fill="#fff" ${LINE}/>
    <g class="v-ears">
      <ellipse cx="102" cy="58" rx="12" ry="34" transform="rotate(-12 102 90)" fill="#f4f1ee" ${LINE}/>
      <ellipse cx="102" cy="60" rx="5" ry="24" transform="rotate(-12 102 90)" fill="#ffc2d6"/>
      <ellipse cx="132" cy="58" rx="12" ry="34" transform="rotate(14 132 90)" fill="#f4f1ee" ${LINE}/>
      <ellipse cx="132" cy="60" rx="5" ry="24" transform="rotate(14 132 90)" fill="#ffc2d6"/>
    </g>
    <circle cx="118" cy="110" r="30" fill="#f4f1ee" ${LINE}/>
    ${eye(108, 104)}${eye(130, 104)}
    ${cheek(100, 120)}${cheek(138, 120)}
    <ellipse cx="119" cy="118" rx="5" ry="4" fill="#ff8fb8" ${LINE}/>
    <path d="M119 122 Q114 129 108 125 M119 122 Q124 129 130 125" fill="none" stroke="${INK}" stroke-width="2.5" stroke-linecap="round"/>
    <ellipse cx="100" cy="190" rx="13" ry="7" fill="#fff" ${LINE}/>
    <ellipse cx="128" cy="190" rx="13" ry="7" fill="#fff" ${LINE}/>`,

  // A round green frog with big eyes and a wide smile.
  frog: () => `
    <ellipse cx="50" cy="184" rx="26" ry="12" fill="#5fb548" ${LINE}/>
    <ellipse cx="150" cy="184" rx="26" ry="12" fill="#5fb548" ${LINE}/>
    <ellipse cx="100" cy="150" rx="62" ry="42" fill="#6cc451" ${LINE}/>
    <ellipse cx="100" cy="166" rx="38" ry="22" fill="#c9eda0"/>
    <circle cx="72" cy="112" r="20" fill="#6cc451" ${LINE}/>
    <circle cx="128" cy="112" r="20" fill="#6cc451" ${LINE}/>
    <circle cx="72" cy="110" r="12" fill="#fff" ${LINE}/>
    <circle cx="128" cy="110" r="12" fill="#fff" ${LINE}/>
    ${eye(74, 111, 6)}${eye(130, 111, 6)}
    ${cheek(62, 146)}${cheek(138, 146)}
    <path d="M70 144 Q100 168 130 144" fill="none" stroke="${INK}" stroke-width="3.5" stroke-linecap="round"/>
    <ellipse cx="80" cy="193" rx="14" ry="6" fill="#5fb548" ${LINE}/>
    <ellipse cx="120" cy="193" rx="14" ry="6" fill="#5fb548" ${LINE}/>`,

  // A white duck with an orange beak and feet.
  duck: () => `
    <path d="M84 196 L90 176 M114 196 L110 176" stroke="#f2a93b" stroke-width="6" stroke-linecap="round"/>
    <path d="M72 196 L96 196 M102 196 L126 196" stroke="#f2a93b" stroke-width="7" stroke-linecap="round"/>
    <path d="M44 146 L22 124 L50 134 Z" fill="#fffdf5" ${LINE}/>
    <ellipse cx="94" cy="154" rx="56" ry="34" fill="#fffdf5" ${LINE}/>
    <path class="v-wing" d="M70 146 Q98 128 122 150 Q102 172 70 160 Z" fill="#f2ecd8" ${LINE}/>
    <path d="M118 140 Q116 118 126 104 L146 112 Q136 128 140 144 Z" fill="#fffdf5"/>
    <circle cx="136" cy="98" r="27" fill="#fffdf5" ${LINE}/>
    <path d="M118 142 Q114 124 120 112" fill="none" ${LINE}/>
    ${eye(142, 90)}
    ${cheek(132, 108)}
    <path d="M158 96 Q182 96 180 106 Q170 114 156 108 Z" fill="#f2a93b" ${LINE}/>`,

  // An Indian palm squirrel with its three back stripes and a nut.
  squirrel: () => `
    <path class="v-tail" d="M84 178 Q26 168 30 106 Q34 52 76 50 Q96 52 92 70 Q64 70 66 108 Q70 146 98 160 Z" fill="#a9825a" ${LINE}/>
    <ellipse cx="114" cy="152" rx="32" ry="38" fill="#c99a6a" ${LINE}/>
    <path d="M94 124 Q104 150 98 182 M102 120 Q114 150 108 184 M110 118 Q124 148 118 186" fill="none" stroke="#f6e3c3" stroke-width="3.5" stroke-linecap="round"/>
    <ellipse cx="128" cy="160" rx="16" ry="20" fill="#f6e3c3"/>
    <path d="M118 86 L122 70 L132 84 Z" fill="#c99a6a" ${LINE}/>
    <circle cx="134" cy="104" r="24" fill="#c99a6a" ${LINE}/>
    ${eye(142, 99)}
    ${cheek(138, 114)}
    <circle cx="157" cy="107" r="3.5" fill="${INK}"/>
    <ellipse cx="142" cy="142" rx="10" ry="12" fill="#9a5b2e" ${LINE}/>
    <path d="M132 136 Q142 128 152 136" fill="#6e3d1c" ${LINE}/>
    <ellipse cx="134" cy="146" rx="6" ry="5" fill="#c99a6a" ${LINE}/>
    <ellipse cx="150" cy="146" rx="6" ry="5" fill="#c99a6a" ${LINE}/>
    <ellipse cx="104" cy="191" rx="13" ry="6" fill="#c99a6a" ${LINE}/>
    <ellipse cx="130" cy="191" rx="13" ry="6" fill="#c99a6a" ${LINE}/>`,

  // A tortoise with a patterned shell, its head peeking out.
  tortoise: () => `
    <ellipse cx="60" cy="184" rx="15" ry="11" fill="#a6d36b" ${LINE}/>
    <ellipse cx="140" cy="184" rx="15" ry="11" fill="#a6d36b" ${LINE}/>
    <path d="M28 166 L14 172 L30 174 Z" fill="#a6d36b" ${LINE}/>
    <g class="v-head">
      <path d="M150 156 Q160 136 172 134 Q190 134 190 150 Q190 164 172 166 Q160 166 150 162 Z" fill="#a6d36b" ${LINE}/>
      ${eye(176, 145, 4.5)}
      <path d="M176 156 Q182 160 188 154" fill="none" stroke="${INK}" stroke-width="2.5" stroke-linecap="round"/>
    </g>
    <path d="M28 170 Q32 94 100 90 Q168 94 172 170 Z" fill="#8bc34a" ${LINE}/>
    <path d="M100 108 L122 120 L122 144 L100 156 L78 144 L78 120 Z" fill="#c5e48a" ${LINE}/>
    <path d="M78 120 L50 112 M122 120 L150 112 M78 144 L46 156 M122 144 L154 156 M100 108 L100 92 M100 156 L100 170" fill="none" stroke="${INK}" stroke-width="2.5" stroke-linecap="round"/>
    <path d="M24 170 L176 170" ${LINE}/>
    <ellipse cx="80" cy="190" rx="13" ry="8" fill="#a6d36b" ${LINE}/>
    <ellipse cx="120" cy="190" rx="13" ry="8" fill="#a6d36b" ${LINE}/>`
};

/** The visitor's drawing as an SVG string ("" for an unknown id). */
export function visitorArt(id) {
  const draw = DRAW[id];
  if (!draw) return "";
  return `<svg class="visitor-art visitor-${id}" viewBox="0 0 200 200" aria-hidden="true" focusable="false">${draw()}</svg>`;
}
