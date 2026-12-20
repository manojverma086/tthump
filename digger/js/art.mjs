/* =========================================================
   Digger yard: the pictures, drawn here in SVG
   Our own round, bright machines in the game's ink-outline style:
   a yellow digger, a blue truck, an orange mixer, a sand pile and a
   little house for the animals. No faces on the machines, no brand
   names, logos or look-alikes of any show's machines. No teeth on the
   bucket: its edge is round.

   The arm and the bucket are separate pictures, so the page can turn
   them as plain boxes (moving parts inside one SVG redraws it every
   frame and slows taps on a cheap phone).
   ========================================================= */

const INK = "#3d2e5c";
const LINE = `stroke="${INK}" stroke-width="3" stroke-linejoin="round" stroke-linecap="round"`;
const svg = (cls, box, body, extra = "") =>
  `<svg class="${cls}" viewBox="${box}" ${extra}aria-hidden="true" focusable="false">${body}</svg>`;

const wheel = (x, y, r) => `<circle cx="${x}" cy="${y}" r="${r}" fill="#4b4370" ${LINE}/><circle cx="${x}" cy="${y}" r="${Math.round(r * 0.42)}" fill="#ffd34d"/>`;

/** The digger's body: tracks, a round yellow body and a cab with a big window. No arm (see armSVG). */
export function diggerSVG() {
  return svg(
    "yard-art digger-art",
    "0 0 160 120",
    `<ellipse cx="80" cy="117" rx="70" ry="3.5" fill="rgba(61,46,92,0.16)"/>
    <rect x="10" y="88" width="140" height="26" rx="13" fill="#4b4370" ${LINE}/>
    ${[28, 56, 84, 112, 134].map((x) => `<circle cx="${x}" cy="101" r="7" fill="#6b62a0"/>`).join("")}
    <rect x="20" y="52" width="120" height="40" rx="14" fill="#ffc83d" ${LINE}/>
    <rect x="26" y="70" width="108" height="8" rx="4" fill="#ffe28a"/>
    <rect x="66" y="14" width="56" height="48" rx="12" fill="#ffc83d" ${LINE}/>
    <rect x="76" y="22" width="36" height="28" rx="7" fill="#e8f6ff" ${LINE}/>
    <rect x="62" y="9" width="64" height="10" rx="5" fill="#f4a21b" ${LINE}/>
    <circle cx="40" cy="62" r="7" fill="#f4a21b" ${LINE}/>`
  );
}

/** The arm: one long round bar, drawn standing up, turned about its foot. */
export function armSVG() {
  return svg(
    "yard-art arm-art",
    "0 0 20 100",
    `<rect x="4" y="2" width="12" height="96" rx="6" fill="#f4a21b" ${LINE}/>
    <circle cx="10" cy="92" r="4" fill="#4b4370"/><circle cx="10" cy="8" r="4" fill="#4b4370"/>`,
    'preserveAspectRatio="none" '
  );
}

/** The bucket: a round scoop with a smooth edge (no teeth). */
export function bucketSVG() {
  return svg(
    "yard-art bucket-art",
    "0 0 60 50",
    `<path d="M6 14 L54 14 Q52 46 30 46 Q8 46 6 14 Z" fill="#f4a21b" ${LINE}/>
    <rect x="22" y="2" width="16" height="12" rx="5" fill="#4b4370"/>`
  );
}

/** The sand heaped in a full bucket: a picture of its own, shown and hidden as a box. */
export function bucketLoadSVG() {
  return svg("yard-art bucket-load-art", "0 0 60 50", `<path d="M7 16 Q30 -2 53 16 Z" fill="#f2c46d" ${LINE}/>`);
}

/** The truck: a blue cab and an open bed, with three heaps of sand that show as it fills. */
export function truckSVG() {
  const heap = (n, d) => `<path class="load load-${n}" d="${d}" fill="#f2c46d" ${LINE}/>`;
  return svg(
    "yard-art truck-art",
    "0 0 170 110",
    `<ellipse cx="85" cy="107" rx="76" ry="3.5" fill="rgba(61,46,92,0.16)"/>
    ${heap(1, "M14 50 Q40 40 66 50 Z")}
    ${heap(2, "M12 50 Q46 22 82 50 Z")}
    ${heap(3, "M10 50 Q52 4 100 50 Z")}
    <rect x="6" y="46" width="100" height="38" rx="10" fill="#5aa9e6" ${LINE}/>
    <rect x="14" y="58" width="84" height="8" rx="4" fill="#b8ddf7"/>
    <rect x="104" y="30" width="54" height="54" rx="12" fill="#3f78b5" ${LINE}/>
    <rect x="114" y="38" width="32" height="22" rx="6" fill="#e8f6ff" ${LINE}/>
    <circle cx="156" cy="76" r="5" fill="#fff6b8" ${LINE}/>
    <rect x="2" y="80" width="160" height="10" rx="5" fill="#4b4370" ${LINE}/>
    ${wheel(36, 94, 12)}${wheel(76, 94, 12)}${wheel(136, 94, 12)}`
  );
}

/** The mixer: a round orange drum on a little truck; the drum turns as a box of its own. */
export function mixerSVG() {
  return svg(
    "yard-art mixer-art",
    "0 0 120 90",
    `<ellipse cx="60" cy="88" rx="54" ry="3" fill="rgba(61,46,92,0.16)"/>
    <rect x="6" y="56" width="108" height="14" rx="7" fill="#4b4370" ${LINE}/>
    <rect x="80" y="28" width="34" height="34" rx="9" fill="#7cc576" ${LINE}/>
    <rect x="88" y="34" width="20" height="14" rx="4" fill="#e8f6ff" ${LINE}/>
    ${wheel(26, 76, 10)}${wheel(58, 76, 10)}${wheel(98, 76, 10)}`
  );
}
export function drumSVG() {
  return svg(
    "yard-art drum-art",
    "0 0 80 56",
    `<ellipse cx="40" cy="28" rx="36" ry="25" fill="#f4a259" ${LINE}/>
    <path d="M14 12 Q40 30 22 50 M40 4 Q60 28 40 52 M62 8 Q48 30 66 46" fill="none" stroke="#fff3c4" stroke-width="5" stroke-linecap="round"/>`
  );
}

/** The sand pile the digger scoops from. */
export function sandSVG() {
  return svg(
    "yard-art sand-art",
    "0 0 140 80",
    `<path d="M4 78 Q30 10 70 8 Q112 10 136 78 Z" fill="#f2c46d" ${LINE}/>
    <circle cx="50" cy="40" r="3" fill="#d9a44a"/><circle cx="86" cy="30" r="3" fill="#d9a44a"/><circle cx="96" cy="56" r="3" fill="#d9a44a"/><circle cx="36" cy="62" r="3" fill="#d9a44a"/>`
  );
}

/**
 * The animals' house, built in three stages: 1 the floor, 2 the walls
 * with three windows, 3 the roof and a door. Each stage is its own group,
 * so the page shows them one by one. The windows are where the friends
 * look out (HTML boxes laid over them by the page).
 */
export function houseSVG(colour) {
  const wall = colour?.wall || "#ffe8b8";
  const roof = colour?.roof || "#ef6f6c";
  return svg(
    "yard-art house-art",
    "0 0 160 140",
    `<g class="plot"><rect x="14" y="124" width="132" height="10" rx="5" fill="none" stroke="${INK}" stroke-width="2.5" stroke-dasharray="6 7" opacity="0.5"/></g>
    <g class="stage stage-1"><rect x="10" y="120" width="140" height="16" rx="6" fill="#c98a4b" ${LINE}/></g>
    <g class="stage stage-2"><rect x="20" y="64" width="120" height="58" rx="6" fill="${wall}" ${LINE}/>
      ${[30, 66, 102].map((x) => `<rect x="${x}" y="74" width="28" height="26" rx="6" fill="#e8f6ff" ${LINE}/>`).join("")}</g>
    <g class="stage stage-3"><path d="M8 70 Q80 4 152 70 Q80 58 8 70 Z" fill="${roof}" ${LINE}/>
      <rect x="66" y="100" width="28" height="22" rx="8" fill="#9c6b45" ${LINE}/></g>`
  );
}
