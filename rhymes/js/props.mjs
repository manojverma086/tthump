/* =========================================================
   Rhymes: the picture for each rhyme
   Simple original drawings in SVG, in the same chunky outlined
   style as the Meadow Day animals. No image files, no emoji.
   ========================================================= */

const INK = "#3d2e5c";
const LINE = `stroke="${INK}" stroke-width="4" stroke-linejoin="round" stroke-linecap="round"`;
const SHINE = `fill="#fff" opacity="0.6"`;

const DRAW = {
  star: () => `
    <path d="M100 22 L122 74 L178 78 L135 114 L149 170 L100 140 L51 170 L65 114 L22 78 L78 74 Z" fill="#ffd34d" ${LINE}/>
    <ellipse cx="84" cy="82" rx="10" ry="6" ${SHINE}/>
    <circle cx="88" cy="108" r="5" fill="${INK}"/><circle cx="112" cy="108" r="5" fill="${INK}"/>
    <path d="M90 124 Q100 132 110 124" fill="none" ${LINE}/>`,
  moon: () => `
    <path d="M128 26 A78 78 0 1 0 172 140 A62 62 0 1 1 128 26 Z" fill="#fff3b0" ${LINE}/>
    <circle cx="72" cy="104" r="5" fill="${INK}"/>
    <path d="M64 128 Q76 136 88 128" fill="none" ${LINE}/>
    <circle cx="160" cy="44" r="5" fill="#ffd34d"/><circle cx="176" cy="78" r="3.5" fill="#ffd34d"/>`,
  fish: () => `
    <path d="M150 100 L186 70 L186 130 Z" fill="#ff9a3c" ${LINE}/>
    <ellipse cx="96" cy="100" rx="66" ry="44" fill="#ffb15c" ${LINE}/>
    <path d="M82 66 Q96 100 82 134" fill="none" ${LINE}/>
    <circle cx="56" cy="92" r="9" fill="#fff" ${LINE}/><circle cx="56" cy="92" r="4" fill="${INK}"/>
    <path d="M36 112 Q44 118 52 112" fill="none" ${LINE}/>
    <circle cx="30" cy="54" r="7" fill="#bfe9ff" ${LINE}/><circle cx="16" cy="30" r="5" fill="#bfe9ff" ${LINE}/>`,
  potato: () => `
    <path d="M44 92 Q40 46 96 44 Q160 40 164 92 Q170 150 104 156 Q40 160 44 92 Z" fill="#d9a066" ${LINE}/>
    <circle cx="70" cy="74" r="3.5" fill="#a86f3a"/><circle cx="136" cy="128" r="3.5" fill="#a86f3a"/><circle cx="148" cy="78" r="3" fill="#a86f3a"/>
    <circle cx="88" cy="98" r="6" fill="${INK}"/><circle cx="122" cy="98" r="6" fill="${INK}"/>
    <path d="M92 118 Q105 130 118 118" fill="none" ${LINE}/>
    <ellipse cx="78" cy="112" rx="8" ry="5" fill="#ff8fa3" opacity="0.7"/><ellipse cx="132" cy="112" rx="8" ry="5" fill="#ff8fa3" opacity="0.7"/>`,
  peacock: () => `
    <g ${LINE}>
      ${[-60, -36, -12, 12, 36, 60].map((a) => `<g transform="rotate(${a} 100 150)"><path d="M100 150 L100 50" fill="none"/><ellipse cx="100" cy="46" rx="16" ry="22" fill="#3fb6a8"/><ellipse cx="100" cy="48" rx="7" ry="10" fill="#2c4fa3"/></g>`).join("")}
    </g>
    <path d="M88 168 Q84 120 100 104 Q116 120 112 168 Z" fill="#2c6fd1" ${LINE}/>
    <circle cx="100" cy="96" r="14" fill="#2c6fd1" ${LINE}/>
    <circle cx="104" cy="93" r="3.5" fill="#fff"/>
    <path d="M112 98 L122 100 L112 104 Z" fill="#ffb703" ${LINE}/>`,
  pot: () => `
    <path d="M60 70 Q50 92 52 120 Q56 168 100 170 Q144 168 148 120 Q150 92 140 70 Z" fill="#d9774a" ${LINE}/>
    <rect x="64" y="52" width="72" height="22" rx="10" fill="#e98a5c" ${LINE}/>
    <path d="M62 112 Q100 124 138 112" fill="none" ${LINE}/>
    <circle cx="70" cy="24" r="8" fill="#9aa3ad" ${LINE}/><circle cx="96" cy="16" r="7" fill="#9aa3ad" ${LINE}/><circle cx="122" cy="26" r="8" fill="#9aa3ad" ${LINE}/>
    <path d="M100 52 L100 38" fill="none" stroke="#6cc4ff" stroke-width="6" stroke-linecap="round"/>`,
  egg: () => `
    <rect x="30" y="140" width="140" height="34" rx="6" fill="#e07b5a" ${LINE}/>
    <path d="M30 156 H170 M66 140 V174 M104 140 V174 M140 140 V174" fill="none" ${LINE}/>
    <ellipse cx="100" cy="94" rx="44" ry="54" fill="#fff6e0" ${LINE}/>
    <ellipse cx="82" cy="70" rx="9" ry="6" ${SHINE}/>
    <circle cx="86" cy="94" r="5" fill="${INK}"/><circle cx="114" cy="94" r="5" fill="${INK}"/>
    <path d="M88 112 Q100 122 112 112" fill="none" ${LINE}/>`,
  sheep: () => `
    <g fill="#fff" ${LINE}>
      <circle cx="70" cy="96" r="26"/><circle cx="104" cy="82" r="28"/><circle cx="138" cy="98" r="26"/>
      <circle cx="84" cy="122" r="26"/><circle cx="122" cy="124" r="26"/>
    </g>
    <rect x="76" y="140" width="12" height="30" rx="5" fill="${INK}"/><rect x="116" y="140" width="12" height="30" rx="5" fill="${INK}"/>
    <ellipse cx="46" cy="104" rx="22" ry="26" fill="#5b4a7a" ${LINE}/>
    <circle cx="40" cy="100" r="4" fill="#fff"/>
    <path d="M36 118 Q44 124 52 118" fill="none" stroke="#fff" stroke-width="3" stroke-linecap="round"/>`,
  boat: () => `
    <path d="M100 30 L100 128" fill="none" ${LINE}/>
    <path d="M104 36 L156 118 L104 118 Z" fill="#fffaf0" ${LINE}/>
    <path d="M96 52 L56 118 L96 118 Z" fill="#ff5f8f" ${LINE}/>
    <path d="M28 128 H172 L150 160 H50 Z" fill="#ff9a3c" ${LINE}/>
    <path d="M14 176 Q34 164 54 176 T94 176 T134 176 T174 176 T194 176" fill="none" stroke="#6cc4ff" stroke-width="6" stroke-linecap="round"/>`,
  spider: () => `
    <path d="M100 0 V56" fill="none" stroke="#9aa3ad" stroke-width="3"/>
    <g fill="none" ${LINE}>
      <path d="M74 96 Q44 80 34 100"/><path d="M72 112 Q40 112 32 132"/><path d="M76 126 Q50 140 48 162"/>
      <path d="M126 96 Q156 80 166 100"/><path d="M128 112 Q160 112 168 132"/><path d="M124 126 Q150 140 152 162"/>
    </g>
    <circle cx="100" cy="108" r="34" fill="#8f6ad6" ${LINE}/>
    <circle cx="88" cy="102" r="8" fill="#fff" ${LINE}/><circle cx="112" cy="102" r="8" fill="#fff" ${LINE}/>
    <circle cx="89" cy="103" r="3.5" fill="${INK}"/><circle cx="113" cy="103" r="3.5" fill="${INK}"/>
    <path d="M90 122 Q100 130 110 122" fill="none" ${LINE}/>`
};

export const PROP_IDS = Object.keys(DRAW);

/** The SVG markup for one rhyme picture, or "" for an unknown id. */
export function propSVG(id) {
  const draw = DRAW[id];
  if (!draw) return "";
  return `<svg class="prop prop-${id}" viewBox="0 0 200 200" aria-hidden="true" focusable="false">${draw()}</svg>`;
}
