/* =========================================================
   Home page jungle: three friendly dinosaurs of our own
   Manoj asked (Dec 20) for dinosaurs moving in a jungle on the home page.
   These are the game's own round, smiling dinosaurs, drawn here in SVG:
   a long-neck, a three-horn and a little one with soft round bumps. Nothing comes from a
   film, a franchise or a known character: no names, logos, look-alikes or
   famous roars. No teeth, no claws, no sharp points: every horn, bump and
   tail tip is round. Their sounds are a few soft notes made in code.

   Pure data and markup (no DOM, no audio), so `npm test` can check it.
   ========================================================= */

const INK = "#3d2e5c";
const LINE = `stroke="${INK}" stroke-width="3" stroke-linejoin="round" stroke-linecap="round"`;

/**
 * The three friends. `size` is the width as a share of the long-neck's,
 * `lap` the seconds for one walk across the jungle and back (slow: a
 * phone's width takes about 20 seconds), `start` where in that walk each
 * one begins (so they are spread out), and `rest` where each stands still
 * when the phone asks for less motion (0 is the left edge, 1 the right).
 */
export const DINOS = [
  { id: "longneck", en: "Long-neck dino", hi: "लंबू डायनो", size: 1, lap: 52, start: 0.08, rest: 0.08 },
  { id: "threehorn", en: "Three-horn dino", hi: "सींगू डायनो", size: 0.84, lap: 44, start: 0.58, rest: 0.5 },
  { id: "little", en: "Little dino", hi: "छोटू डायनो", size: 0.7, lap: 36, start: 0.36, rest: 0.9 }
];

export const DINO_IDS = DINOS.map((d) => d.id);

export const dinoById = (id) => DINOS.find((d) => d.id === id) || null;

/** How long a tapped dino stays happy: it stands still, smiling, with its name up. */
export const HAPPY_MS = 2200;
/** How long its name stays up (the same, so the name never rides off on a walking dino). */
export const NAME_MS = HAPPY_MS;

/* ---------------- room on the screen ----------------
   The jungle only uses the space under everything else on the home screen
   (the tiles, the promise and the parents' link), with a gap, so a dino,
   even mid-hop, never walks under anything a child could tap by mistake.
   A dino at its tallest, mid-hop, is just under the jungle's height. */

/** Space kept between the lowest thing on the home screen and the jungle. */
export const JUNGLE_GAP = 16;
/** Below this, the dinos would be too small to tap: the jungle stays away. */
export const MIN_JUNGLE = 64;

/** The jungle's size for a screen of this height, before fitting it in. */
export function designedJungle(viewH) {
  if (viewH <= 560) return Math.min(96, Math.max(64, viewH * 0.2));
  return Math.min(170, Math.max(92, viewH * 0.17));
}

/**
 * How tall the jungle can be, in px: its designed size, but no more than
 * the room left under the home screen's content (`room` is the screen
 * height minus the top padding and the content's own height) less the gap.
 * 0 means there is no room, and the jungle is not shown.
 */
export function jungleHeight(viewH, room) {
  const fit = Math.floor(Math.min(designedJungle(viewH), room - JUNGLE_GAP));
  return fit >= MIN_JUNGLE ? fit : 0;
}

/* ---------------- the dinosaurs, in SVG ----------------
   Every dino has the same parts, so CSS can animate them all alike:
     svg.dino-art.dino-<id>
       g.d-bob                walking bob, happy hop
         g.d-legs-back        two legs behind the body (leg-a, leg-b)
         g.d-tail             sways
         g.d-body
         g.d-legs-front       two legs in front (leg-a, leg-b)
         g.d-head             nods
           g.d-eyes / g.d-eyes-happy
           g.d-m-closed / g.d-m-open (a soft open smile, no teeth)
   All face right; CSS turns them round at each end of their walk. */

function eyes(xs, y, r = 1) {
  const eye = (x) => `
    <ellipse cx="${x}" cy="${y}" rx="${5.5 * r}" ry="${6.8 * r}" fill="${INK}"/>
    <circle cx="${x + 2 * r}" cy="${y - 2.8 * r}" r="${2.2 * r}" fill="#fff"/>
    <circle cx="${x - 1.8 * r}" cy="${y + 2.6 * r}" r="${1 * r}" fill="#fff"/>`;
  const happy = (x) =>
    `<path d="M${x - 6 * r} ${y + 2} Q${x} ${y - 7 * r} ${x + 6 * r} ${y + 2}" fill="none" stroke="${INK}" stroke-width="3.5" stroke-linecap="round"/>`;
  return `<g class="d-eyes">${xs.map(eye).join("")}</g>
    <g class="d-eyes-happy">${xs.map(happy).join("")}</g>`;
}

const cheek = (x, y) => `<ellipse class="d-cheek" cx="${x}" cy="${y}" rx="7" ry="4.5" fill="#ff8fab" opacity="0.6"/>`;

/** A soft smile, and a round open "aah" with a pink tongue (never teeth). */
const mouth = (x, y, w = 8) => `
  <g class="d-m-closed"><path d="M${x - w} ${y} Q${x} ${y + w * 0.8} ${x + w} ${y - 1}" fill="none" stroke="${INK}" stroke-width="3" stroke-linecap="round"/></g>
  <g class="d-m-open"><ellipse cx="${x}" cy="${y + 2}" rx="${w * 0.75}" ry="${w * 0.65}" fill="#7a2f45"/><ellipse cx="${x}" cy="${y + 4}" rx="${w * 0.45}" ry="${w * 0.3}" fill="#ff7a9a"/></g>`;

/** Stubby round legs: [x, y] for each, all `h` tall. */
const legs = (fill, spots, h = 30, w = 20) =>
  spots
    .map(([x, y], i) => `<g class="leg ${i % 2 ? "leg-b" : "leg-a"}"><rect x="${x - w / 2}" y="${y}" width="${w}" height="${h}" rx="${w / 2}" fill="${fill}" ${LINE}/></g>`)
    .join("");

const DRAW = {
  /* A tall, gentle long-neck: a round body, a long curvy neck, a small smiling head. */
  longneck() {
    const skin = "#8fd6a8";
    const back = "#6fbf8c";
    return {
      legsBack: legs(back, [[82, 156], [150, 156]]),
      tail: `<path d="M62 128 Q26 136 10 166 Q16 172 26 166 Q44 156 66 156 Z" fill="${skin}" ${LINE}/>`,
      body: `<ellipse cx="112" cy="140" rx="60" ry="36" fill="${skin}" ${LINE}/>
        <ellipse cx="112" cy="156" rx="40" ry="14" fill="#d9f5c9"/>
        <circle cx="92" cy="122" r="7" fill="#c6ecd0"/><circle cx="114" cy="116" r="5" fill="#c6ecd0"/><circle cx="132" cy="124" r="6" fill="#c6ecd0"/>`,
      legsFront: legs(skin, [[100, 158], [134, 158]]),
      head: `<path d="M144 120 C150 82 170 58 190 50 L204 68 C186 76 174 96 170 128 Z" fill="${skin}" ${LINE}/>
        <path d="M150 112 C156 90 168 74 182 64" fill="none" stroke="#c6ecd0" stroke-width="5" stroke-linecap="round"/>
        <ellipse cx="204" cy="52" rx="27" ry="20" fill="${skin}" ${LINE}/>
        ${cheek(218, 60)}
        ${eyes([198, 214], 46, 0.9)}
        ${mouth(216, 61, 7)}`
    };
  },

  /* A round three-horn: a big pink frill like a sun hat, and three short,
     blunt, round horns (cream nubs, not points). */
  threehorn() {
    const skin = "#ffb88a";
    const back = "#f29a6a";
    return {
      legsBack: legs(back, [[74, 156], [138, 156]]),
      tail: `<path d="M56 134 Q26 142 14 166 Q20 172 30 166 Q42 158 60 156 Z" fill="${skin}" ${LINE}/>`,
      body: `<ellipse cx="104" cy="142" rx="56" ry="34" fill="${skin}" ${LINE}/>
        <ellipse cx="104" cy="158" rx="36" ry="12" fill="#ffe1c9"/>
        <circle cx="86" cy="126" r="6" fill="#ffd2b0"/><circle cx="108" cy="120" r="5" fill="#ffd2b0"/>`,
      legsFront: legs(skin, [[92, 158], [126, 158]]),
      head: `<circle cx="170" cy="112" r="38" fill="#ff9fb3" ${LINE}/>
        <circle cx="140" cy="94" r="6" fill="#ffd9ec"/><circle cx="154" cy="80" r="6" fill="#ffd9ec"/><circle cx="172" cy="75" r="6" fill="#ffd9ec"/><circle cx="190" cy="80" r="6" fill="#ffd9ec"/>
        <ellipse cx="178" cy="92" rx="6" ry="12" transform="rotate(-12 178 92)" fill="#fff3c4" ${LINE}/>
        <ellipse cx="200" cy="96" rx="6" ry="12" transform="rotate(16 200 96)" fill="#fff3c4" ${LINE}/>
        <ellipse cx="190" cy="128" rx="34" ry="27" fill="${skin}" ${LINE}/>
        <ellipse cx="220" cy="118" rx="5" ry="8" transform="rotate(28 220 118)" fill="#fff3c4" ${LINE}/>
        ${cheek(208, 138)}
        ${eyes([186, 204], 122)}
        ${mouth(210, 140, 8)}`
    };
  },

  /* A little round dino with soft round bumps along its back, like a row of buttons. */
  little() {
    const skin = "#c9a6f7";
    const back = "#ad86e6";
    const bump = (x, y, r) => `<circle cx="${x}" cy="${y}" r="${r}" fill="#ffd34d" ${LINE}/>`;
    return {
      legsBack: legs(back, [[80, 154], [146, 154]], 32, 22),
      tail: `<path d="M58 136 Q28 144 16 166 Q22 172 32 166 Q44 158 62 156 Z" fill="${skin}" ${LINE}/>
        ${bump(30, 152, 6)}`,
      body: `${bump(72, 112, 11)}${bump(94, 100, 13)}${bump(118, 98, 13)}${bump(140, 106, 11)}
        <ellipse cx="110" cy="138" rx="58" ry="40" fill="${skin}" ${LINE}/>
        <ellipse cx="110" cy="158" rx="38" ry="14" fill="#f0e4ff"/>`,
      legsFront: legs(skin, [[98, 156], [132, 156]], 32, 22),
      head: `<circle cx="186" cy="116" r="34" fill="${skin}" ${LINE}/>
        ${cheek(206, 128)}
        ${eyes([180, 200], 108, 1.15)}
        ${mouth(200, 132, 8)}`
    };
  }
};

/** The SVG markup for one dino, or "" for an unknown id. */
export function dinoSVG(id) {
  const draw = DRAW[id];
  if (!draw) return "";
  const p = draw();
  return `<svg class="dino-art dino-${id}" viewBox="0 0 240 200" aria-hidden="true" focusable="false">
  <ellipse class="d-shadow" cx="120" cy="190" rx="86" ry="8" fill="rgba(61,46,92,0.14)"/>
  <g class="d-bob">
    <g class="d-legs-back">${p.legsBack}</g>
    <g class="d-tail">${p.tail}</g>
    <g class="d-body">${p.body}</g>
    <g class="d-legs-front">${p.legsFront}</g>
    <g class="d-head">${p.head}</g>
  </g>
</svg>`;
}

/* ---------------- the jungle around them ----------------
   Round-topped trees and curly ferns, in the home page's greens.
   Trees stand behind the dinos; ferns in front hide their toes. */

export function treeSVG(kind = 0) {
  const leaf = ["#4c8e40", "#5da84f", "#3f7d38"][kind % 3];
  const light = ["#6bbf5a", "#79c96a", "#5da84f"][kind % 3];
  return `<svg class="jungle-tree-art" viewBox="0 0 120 200" preserveAspectRatio="xMidYMax meet" aria-hidden="true" focusable="false">
    <path d="M54 200 Q50 140 58 96 L66 96 Q72 140 68 200 Z" fill="#9c6b45"/>
    <path d="M56 170 Q62 166 66 170 M57 140 Q62 136 67 140" fill="none" stroke="#7d5236" stroke-width="3" stroke-linecap="round"/>
    <ellipse cx="34" cy="92" rx="32" ry="22" fill="${leaf}"/>
    <ellipse cx="88" cy="88" rx="32" ry="24" fill="${leaf}"/>
    <ellipse cx="60" cy="60" rx="40" ry="34" fill="${light}"/>
    <ellipse cx="46" cy="48" rx="12" ry="8" fill="#9bd98a" opacity="0.7"/>
  </svg>`;
}

export function fernSVG() {
  const leaf = (rot, fill) =>
    `<ellipse cx="50" cy="40" rx="11" ry="32" transform="rotate(${rot} 50 70)" fill="${fill}"/>`;
  return `<svg class="jungle-fern-art" viewBox="0 0 100 70" preserveAspectRatio="xMidYMax meet" aria-hidden="true" focusable="false">
    ${leaf(-58, "#3f9a4a")}${leaf(58, "#3f9a4a")}${leaf(-28, "#48a752")}${leaf(28, "#48a752")}${leaf(0, "#56b35c")}
  </svg>`;
}

/** Where the trees and ferns stand, as a share of the jungle's width. */
export const TREES = [
  { left: 0.02, kind: 0 },
  { left: 0.42, kind: 1 },
  { left: 0.8, kind: 2 }
];
export const FERNS = [0.1, 0.3, 0.55, 0.72, 0.92];

/* ---------------- names, in Hindi and English ---------------- */

/** Which languages to say the name in, in order, from Meadow Day's setting. */
export function nameOrder(lang) {
  if (lang === "hi") return ["hi"];
  if (lang === "en") return ["en"];
  return ["hi", "en"];
}

/** The lines to say for one dino, e.g. [{ lang: "hi", text: "लंबू डायनो" }, ...]. */
export function nameLines(id, lang) {
  const d = dinoById(id);
  if (!d) return [];
  return nameOrder(lang).map((l) => ({ lang: l, text: d[l] }));
}

/**
 * Only voices the phone says are its own: a voice it marks as working over
 * the internet (localService false, like some "Online" voices) is never
 * used here. A Hindi name is only said by a Hindi voice (an English voice
 * reading Devanagari mumbles or says nothing). With no voice for the
 * language, the dino just shows its name.
 */
export function onPhoneVoices(voices, lang) {
  return (voices || []).filter(
    (v) => v && v.localService !== false && (lang !== "hi" || /^hi/i.test(String(v.lang || "")))
  );
}

/* ---------------- soft happy sounds, made in code ----------------
   Same shape as Meadow Day's notes: { freq, to, start, dur, gain, wave, attack },
   kept inside Meadow Day's limits (quiet, round waves, friendly pitch). */

const DINO_SOUND = {
  // A slow, low, sleepy-happy "hmm-hoo".
  longneck: [
    { freq: 190, to: 240, start: 0, dur: 0.28, gain: 0.12, wave: "sine", attack: 0.05 },
    { freq: 250, to: 210, start: 0.3, dur: 0.34, gain: 0.1, wave: "sine", attack: 0.05 }
  ],
  // Three bouncy "bum-ba-bum" hops.
  threehorn: [
    { freq: 280, to: 330, start: 0, dur: 0.14, gain: 0.12, wave: "triangle", attack: 0.015 },
    { freq: 360, to: 420, start: 0.16, dur: 0.12, gain: 0.11, wave: "triangle", attack: 0.015 },
    { freq: 300, to: 360, start: 0.3, dur: 0.18, gain: 0.1, wave: "triangle", attack: 0.015 }
  ],
  // A quick, high, giggly trill up.
  little: [
    { freq: 560, to: 640, start: 0, dur: 0.08, gain: 0.1, wave: "sine", attack: 0.012 },
    { freq: 660, to: 760, start: 0.09, dur: 0.08, gain: 0.09, wave: "sine", attack: 0.012 },
    { freq: 760, to: 900, start: 0.18, dur: 0.08, gain: 0.08, wave: "sine", attack: 0.012 },
    { freq: 880, to: 1040, start: 0.27, dur: 0.12, gain: 0.07, wave: "sine", attack: 0.012 }
  ]
};

/** A dino's happy notes (a copy, so callers can't change the table). */
export function dinoNotes(id) {
  return (DINO_SOUND[id] || []).map((n) => ({ ...n }));
}
