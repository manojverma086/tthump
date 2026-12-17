/* =========================================================
   Meadow Day — hiding places, drawn
   The tree, haystack, house, sunflower and bush that friends hide
   behind, drawn in SVG in the same style as the animals (soft flat
   colours, the same dark outline), so the meadow looks like one
   picture book instead of emoji next to drawings. Original art, no
   image files, works offline.

   Each drawing fills a 200 x 200 box with its base on the ground
   (y = 196). Their tops sit low enough that a friend peeking out
   (the hint) still shows its ears above them.
   ========================================================= */

const INK = "#3d2e5c";
const LINE = `stroke="${INK}" stroke-width="3" stroke-linejoin="round" stroke-linecap="round"`;

const DRAW = {
  // A round mango tree: a brown trunk, a big leafy top, a few mangoes.
  tree: () => `
    <path d="M88 196 L92 132 Q100 126 108 132 L112 196 Z" fill="#a8703f" ${LINE}/>
    <path d="M100 150 Q86 140 78 128" fill="none" ${LINE}/>
    <circle cx="62" cy="104" r="40" fill="#5fb548" ${LINE}/>
    <circle cx="138" cy="104" r="40" fill="#5fb548" ${LINE}/>
    <circle cx="100" cy="78" r="46" fill="#6cc451" ${LINE}/>
    <circle cx="100" cy="118" r="34" fill="#6cc451"/>
    <ellipse cx="84" cy="62" rx="16" ry="10" fill="#8fd96f" opacity="0.8"/>
    <ellipse cx="72" cy="112" rx="8" ry="10" fill="#ffb347" ${LINE}/>
    <ellipse cx="124" cy="92" rx="8" ry="10" fill="#ffb347" ${LINE}/>
    <ellipse cx="146" cy="122" rx="8" ry="10" fill="#ffb347" ${LINE}/>`,

  // A golden haystack, a soft dome with straw lines.
  hay: () => `
    <path d="M18 196 Q22 98 100 74 Q178 98 182 196 Z" fill="#f2c14e" ${LINE}/>
    <path d="M100 74 Q96 64 104 56 M100 74 Q110 66 116 70" fill="none" stroke="#d9a530" stroke-width="4" stroke-linecap="round"/>
    <path d="M52 186 Q56 140 76 112 M86 190 Q84 140 94 104 M118 190 Q118 140 110 104 M150 186 Q146 140 126 112"
          fill="none" stroke="#d9a530" stroke-width="4" stroke-linecap="round"/>
    <path d="M30 160 Q100 150 170 160" fill="none" stroke="#c98f22" stroke-width="5" stroke-linecap="round"/>`,

  // A little village house: warm walls, a tiled roof, a door and a window.
  house: () => `
    <rect x="34" y="96" width="132" height="100" rx="6" fill="#ffe7c2" ${LINE}/>
    <path d="M18 102 L100 34 L182 102 Z" fill="#e0715a" ${LINE}/>
    <path d="M46 84 L154 84 M70 64 L130 64" fill="none" stroke="#b8523f" stroke-width="3" stroke-linecap="round"/>
    <path d="M82 196 L82 152 Q100 134 118 152 L118 196 Z" fill="#9a6340" ${LINE}/>
    <circle cx="111" cy="172" r="3" fill="${INK}"/>
    <rect x="132" y="118" width="24" height="24" rx="4" fill="#9fdcff" ${LINE}/>
    <path d="M144 118 L144 142 M132 130 L156 130" stroke="${INK}" stroke-width="2.5"/>
    <rect x="44" y="118" width="24" height="24" rx="4" fill="#9fdcff" ${LINE}/>
    <path d="M56 118 L56 142 M44 130 L68 130" stroke="${INK}" stroke-width="2.5"/>`,

  // A tall sunflower with two leaves and a big round face of petals.
  flower: () => {
    const petals = Array.from({ length: 12 }, (_, i) =>
      `<ellipse cx="100" cy="48" rx="14" ry="26" transform="rotate(${i * 30} 100 92)" fill="#ffd23f" ${LINE}/>`).join("");
    return `
    <path d="M100 196 Q96 150 100 110" fill="none" stroke="#4e9a3e" stroke-width="10" stroke-linecap="round"/>
    <path d="M98 168 Q66 150 52 164 Q72 180 98 172 Z" fill="#6cc451" ${LINE}/>
    <path d="M102 150 Q134 130 150 144 Q128 162 102 156 Z" fill="#6cc451" ${LINE}/>
    ${petals}
    <circle cx="100" cy="92" r="30" fill="#9a5b2e" ${LINE}/>
    <circle cx="92" cy="84" r="4" fill="#6e3d1c"/><circle cx="108" cy="86" r="4" fill="#6e3d1c"/>
    <circle cx="100" cy="100" r="4" fill="#6e3d1c"/><circle cx="88" cy="100" r="3" fill="#6e3d1c"/>
    <circle cx="112" cy="100" r="3" fill="#6e3d1c"/>`;
  },

  // A round, leafy bush with a few pink flowers.
  bush: () => `
    <circle cx="56" cy="150" r="42" fill="#4fa043" ${LINE}/>
    <circle cx="144" cy="150" r="42" fill="#4fa043" ${LINE}/>
    <circle cx="100" cy="122" r="52" fill="#5cb44e" ${LINE}/>
    <path d="M20 196 L180 196 L176 168 L24 168 Z" fill="#4fa043"/>
    <path d="M18 196 L182 196" ${LINE}/>
    <ellipse cx="82" cy="100" rx="18" ry="10" fill="#7fcf68" opacity="0.8"/>
    <circle cx="70" cy="140" r="7" fill="#ff8fb8" ${LINE}/>
    <circle cx="122" cy="112" r="7" fill="#ff8fb8" ${LINE}/>
    <circle cx="146" cy="156" r="7" fill="#ff8fb8" ${LINE}/>
    <circle cx="100" cy="160" r="6" fill="#fff3a6" ${LINE}/>`
};

export const SCENERY_IDS = Object.keys(DRAW);

/** The drawn hiding place for a spot id, as an SVG string ("" for an unknown id). */
export function sceneryArt(id) {
  const draw = DRAW[id];
  if (!draw) return "";
  return `<svg class="scenery scenery-${id}" viewBox="0 0 200 200" aria-hidden="true" focusable="false">${draw()}</svg>`;
}

/* ---------------- life in the sky (Dec 17, 2026) ---------------- */

/**
 * The top half of the phone was empty sky. Now a patang (kite) bobs
 * there on its string (a tap sends it on a loop), a few birds glide
 * across now and then, and the sun has a sleepy-happy face.
 */
const SKY = {
  // A diamond kite in two colours, cross sticks, a bow tail and a string
  // that runs down out of the picture. viewBox 0 0 120 220.
  kite: () => `
    <path d="M60 128 Q36 176 14 240" fill="none" stroke="${INK}" stroke-width="2" stroke-linecap="round" opacity="0.6"/>
    <g class="kite-body">
      <path d="M60 10 L104 62 L60 128 Z" fill="#ff6f91" ${LINE}/>
      <path d="M60 10 L16 62 L60 128 Z" fill="#ffb347" ${LINE}/>
      <path d="M60 10 L60 128 M16 62 L104 62" stroke="${INK}" stroke-width="2.5" stroke-linecap="round"/>
      <circle cx="60" cy="62" r="5" fill="#fff3a6" ${LINE}/>
    </g>
    <g class="kite-tail">
      <path d="M60 128 Q70 146 58 162 Q46 178 60 194" fill="none" stroke="${INK}" stroke-width="2" stroke-linecap="round"/>
      <path d="M52 146 L68 140 L66 154 Z" fill="#7cc8ff" ${LINE}/>
      <path d="M50 176 L66 170 L64 184 Z" fill="#8fd96f" ${LINE}/>
    </g>`,
  // Three small birds in flight, simple wing curves. viewBox 0 0 120 60.
  birds: () => `
    <path class="bird" d="M8 26 Q18 14 28 26 Q38 14 48 26" fill="none" stroke="${INK}" stroke-width="3.5" stroke-linecap="round" stroke-linejoin="round"/>
    <path class="bird" d="M58 12 Q66 2 74 12 Q82 2 90 12" fill="none" stroke="${INK}" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/>
    <path class="bird" d="M78 44 Q85 36 92 44 Q99 36 106 44" fill="none" stroke="${INK}" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/>`,
  // A face for the sun: closed happy eyes, rosy cheeks, a smile. viewBox 0 0 100 100.
  sunface: () => `
    <path d="M30 44 Q37 36 44 44" fill="none" stroke="#8a4b12" stroke-width="4" stroke-linecap="round"/>
    <path d="M56 44 Q63 36 70 44" fill="none" stroke="#8a4b12" stroke-width="4" stroke-linecap="round"/>
    <ellipse cx="28" cy="58" rx="7" ry="5" fill="#ff8f6b" opacity="0.6"/>
    <ellipse cx="72" cy="58" rx="7" ry="5" fill="#ff8f6b" opacity="0.6"/>
    <path d="M38 60 Q50 72 62 60" fill="none" stroke="#8a4b12" stroke-width="4" stroke-linecap="round"/>`
};

const SKY_BOX = { kite: "0 0 120 240", birds: "0 0 120 60", sunface: "0 0 100 100" };

export const SKY_IDS = Object.keys(SKY);

/** A drawing for the sky ("kite", "birds", "sunface") as an SVG string, "" if unknown. */
export function skyArt(id) {
  const draw = SKY[id];
  if (!draw) return "";
  return `<svg class="sky-art sky-${id}" viewBox="${SKY_BOX[id]}" aria-hidden="true" focusable="false">${draw()}</svg>`;
}
