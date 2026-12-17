/* =========================================================
   Dhol dance party: the dhol and the manjira
   Original drawings in SVG, in the same chunky outlined style as
   the Meadow Day animals. No image files, no emoji.
   ========================================================= */

const INK = "#3d2e5c";
const LINE = `stroke="${INK}" stroke-width="4" stroke-linejoin="round" stroke-linecap="round"`;

/** A smiling dhol lying on its side: deep side on the left, bright side on the right. */
export function dholSVG() {
  const ropes = [70, 96, 122, 148, 174]
    .map((x) => `<path d="M${x} 44 L${x + 13} 116 L${x + 26} 44" fill="none" stroke="#fff3c4" stroke-width="5" stroke-linecap="round"/>`)
    .join("");
  return `<svg class="dhol-art" viewBox="0 0 240 170" aria-hidden="true" focusable="false">
  <path d="M46 40 Q120 4 194 40" fill="none" stroke="#ff5f8f" stroke-width="8" stroke-linecap="round"/>
  <g class="dhol-body">
    <path d="M50 38 Q120 22 190 38 L190 122 Q120 138 50 122 Z" fill="#e0703a" ${LINE}/>
    <g opacity="0.9">${ropes}</g>
    <path d="M50 38 Q120 22 190 38" fill="none" stroke="#ffd34d" stroke-width="7"/>
    <path d="M50 122 Q120 138 190 122" fill="none" stroke="#ffd34d" stroke-width="7"/>
    <circle cx="104" cy="78" r="6" fill="${INK}"/><circle cx="136" cy="78" r="6" fill="${INK}"/>
    <circle cx="106" cy="76" r="2" fill="#fff"/><circle cx="138" cy="76" r="2" fill="#fff"/>
    <path d="M108 94 Q120 106 132 94" fill="none" ${LINE}/>
    <ellipse cx="92" cy="92" rx="8" ry="5" fill="#ff8fab" opacity="0.7"/><ellipse cx="148" cy="92" rx="8" ry="5" fill="#ff8fab" opacity="0.7"/>
  </g>
  <g class="dhol-head dhol-head--dhum">
    <ellipse cx="48" cy="80" rx="26" ry="50" fill="#fff3d6" ${LINE}/>
    <ellipse cx="48" cy="80" rx="12" ry="24" fill="#c98a5a" opacity="0.55"/>
  </g>
  <g class="dhol-head dhol-head--tak">
    <ellipse cx="192" cy="80" rx="22" ry="44" fill="#fffaf0" ${LINE}/>
    <ellipse cx="192" cy="80" rx="8" ry="16" fill="#e8c9a8" opacity="0.6"/>
  </g>
</svg>`;
}

/** A pair of manjira: two little golden cymbals on a red string. */
export function manjiraSVG() {
  const cymbal = (cx, cy) => `
    <ellipse cx="${cx}" cy="${cy}" rx="34" ry="14" fill="#ffd34d" ${LINE}/>
    <ellipse cx="${cx}" cy="${cy - 6}" rx="12" ry="7" fill="#ffb703" ${LINE}/>
    <ellipse cx="${cx - 14}" cy="${cy + 2}" rx="8" ry="3" fill="#fff" opacity="0.6"/>`;
  return `<svg class="manjira-art" viewBox="0 0 120 120" aria-hidden="true" focusable="false">
  <path d="M40 30 Q60 6 80 30" fill="none" stroke="#ff5f8f" stroke-width="5" stroke-linecap="round"/>
  <g class="manjira-l">${cymbal(40, 52)}</g>
  <g class="manjira-r">${cymbal(80, 86)}</g>
</svg>`;
}
