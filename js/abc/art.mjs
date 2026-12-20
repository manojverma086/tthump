/* =========================================================
   A to Z: the pictures
   Original drawings in SVG, in the same chunky outlined style as the
   Meadow Day animals and the rhyme pictures. No image files, no emoji.

   Animals drawn here use the Meadow Day skeleton (g.bob > g.tail,
   g.body, g.head with eyes and a mouth), so the same CSS makes them
   breathe, blink and wag. Things (ice cream, umbrella...) get a small
   smiling face and a gentle bob.
   ========================================================= */

import { characterSVG } from "../../meadow/js/characters.mjs?v=3";
import { propSVG } from "../../rhymes/js/props.mjs?v=1";

const INK = "#3d2e5c";
const LINE = `stroke="${INK}" stroke-width="3" stroke-linejoin="round" stroke-linecap="round"`;
const THICK = `stroke="${INK}" stroke-width="4" stroke-linejoin="round" stroke-linecap="round"`;

function eyes({ y = 92, lx = 80, rx = 120, ring = false }) {
  const eye = (x) => `
    ${ring ? `<circle cx="${x}" cy="${y}" r="13" fill="#fff"/>` : ""}
    <ellipse cx="${x}" cy="${y}" rx="8" ry="10" fill="${INK}"/>
    <circle cx="${x + 3}" cy="${y - 4}" r="3.2" fill="#fff"/>
    <circle cx="${x - 3}" cy="${y + 4}" r="1.4" fill="#fff"/>`;
  const happy = (x) =>
    `<path d="M${x - 9} ${y + 3} Q${x} ${y - 9} ${x + 9} ${y + 3}" fill="none" stroke="${INK}" stroke-width="4.5" stroke-linecap="round"/>`;
  const sleep = (x) =>
    `<path d="M${x - 9} ${y} Q${x} ${y + 8} ${x + 9} ${y}" fill="none" stroke="${INK}" stroke-width="4" stroke-linecap="round"/>`;
  return `
    <g class="eyes part">${eye(lx)}${eye(rx)}</g>
    <g class="eyes-happy">${happy(lx)}${happy(rx)}</g>
    <g class="eyes-sleep">${sleep(lx)}${sleep(rx)}</g>`;
}

const cheeks = (y = 108, lx = 62, rx = 138) => `<g class="cheeks" opacity="0.55">
    <ellipse cx="${lx}" cy="${y}" rx="9" ry="6" fill="#ff8fab"/>
    <ellipse cx="${rx}" cy="${y}" rx="9" ry="6" fill="#ff8fab"/></g>`;

const legs = (fill, xs = [72, 90, 110, 128], y = 178) =>
  xs.map((x) => `<rect x="${x - 7}" y="${y}" width="14" height="16" rx="7" fill="${fill}" ${LINE}/>`).join("");

/** A small smile that opens when the thing "talks". */
const mouth = (x = 100, y = 120, w = 9) => `
  <g class="m-closed"><path d="M${x - w} ${y} Q${x} ${y + 8} ${x + w} ${y}" fill="none" ${LINE}/></g>
  <g class="m-open"><ellipse cx="${x}" cy="${y + 3}" rx="${w - 2}" ry="6" fill="#7a2f45"/><ellipse cx="${x}" cy="${y + 6}" rx="${w - 5}" ry="2.5" fill="#ff7a9a"/></g>`;

/** A little face for things: two dot eyes, rosy cheeks, a smile. */
const face = (x = 100, y = 100, gap = 14) => `
  <g class="eyes part">
    <ellipse cx="${x - gap}" cy="${y}" rx="5" ry="6.5" fill="${INK}"/><circle cx="${x - gap + 2}" cy="${y - 2.5}" r="2" fill="#fff"/>
    <ellipse cx="${x + gap}" cy="${y}" rx="5" ry="6.5" fill="${INK}"/><circle cx="${x + gap + 2}" cy="${y - 2.5}" r="2" fill="#fff"/>
  </g>
  <g opacity="0.55"><ellipse cx="${x - gap - 9}" cy="${y + 11}" rx="6" ry="4" fill="#ff8fab"/><ellipse cx="${x + gap + 9}" cy="${y + 11}" rx="6" ry="4" fill="#ff8fab"/></g>
  ${mouth(x, y + 13, 8)}`;

/* ---------------- animals ---------------- */

const ANIMALS = {
  ant() {
    return {
      tail: ``,
      body: `
        <g fill="none" stroke="${INK}" stroke-width="4" stroke-linecap="round">
          <path d="M96 150 L74 132 L62 140"/><path d="M100 156 L80 170 L70 184"/><path d="M106 156 L120 176 L118 190"/>
          <path d="M116 150 L140 160 L150 176"/><path d="M110 146 L136 130 L150 136"/>
        </g>
        <ellipse cx="150" cy="156" rx="34" ry="26" fill="#c2452d" ${LINE}/>
        <ellipse cx="142" cy="146" rx="10" ry="6" fill="#fff" opacity="0.35"/>
        <ellipse cx="104" cy="150" rx="18" ry="15" fill="#c2452d" ${LINE}/>`,
      head: `
        <path d="M80 62 Q70 30 52 24" fill="none" ${THICK}/><circle cx="50" cy="22" r="7" fill="#c2452d" ${LINE}/>
        <path d="M108 62 Q122 30 142 26" fill="none" ${THICK}/><circle cx="144" cy="24" r="7" fill="#c2452d" ${LINE}/>
        <circle cx="92" cy="98" r="44" fill="#d9563c" ${LINE}/>
        <ellipse cx="78" cy="72" rx="12" ry="7" fill="#fff" opacity="0.35"/>
        ${cheeks(110, 62, 122)}
        ${eyes({ y: 92, lx: 76, rx: 108 })}
        ${mouth(92, 116, 9)}`
    };
  },

  buffalo() {
    return {
      tail: `<path d="M140 160 Q160 152 160 130" fill="none" stroke="${INK}" stroke-width="4" stroke-linecap="round"/>
             <ellipse cx="160" cy="126" rx="6" ry="9" fill="#3d3d46"/>`,
      body: `${legs("#55525f")}
             <ellipse cx="100" cy="162" rx="48" ry="31" fill="#625e6e" ${LINE}/>`,
      head: `
        <path d="M60 64 Q26 64 22 34 Q40 50 64 50 Z" fill="#e9e1cf" ${LINE}/>
        <path d="M140 64 Q174 64 178 34 Q160 50 136 50 Z" fill="#e9e1cf" ${LINE}/>
        <g class="ear-l part"><ellipse cx="44" cy="86" rx="19" ry="9" transform="rotate(-15 44 86)" fill="#625e6e" ${LINE}/></g>
        <g class="ear-r part"><ellipse cx="156" cy="86" rx="19" ry="9" transform="rotate(15 156 86)" fill="#625e6e" ${LINE}/></g>
        <ellipse cx="100" cy="94" rx="50" ry="46" fill="#706b7d" ${LINE}/>
        <ellipse cx="100" cy="126" rx="34" ry="21" fill="#a59fb2" ${LINE}/>
        <ellipse cx="89" cy="122" rx="3.5" ry="5" fill="${INK}"/>
        <ellipse cx="111" cy="122" rx="3.5" ry="5" fill="${INK}"/>
        ${eyes({ y: 88, ring: true })}
        <g class="m-closed"><path d="M92 135 Q100 141 108 135" fill="none" stroke="${INK}" stroke-width="3" stroke-linecap="round"/></g>
        <g class="m-open"><ellipse cx="100" cy="137" rx="9" ry="6" fill="#3a1f2e"/><ellipse cx="100" cy="140" rx="5" ry="2.5" fill="#ff7a9a"/></g>`
    };
  },

  goat() {
    return {
      tail: `<path d="M142 150 Q156 140 154 128" fill="none" stroke="${INK}" stroke-width="5" stroke-linecap="round"/>`,
      body: `${legs("#f4ead8")}
             <ellipse cx="102" cy="160" rx="44" ry="28" fill="#f4ead8" ${LINE}/>
             <ellipse cx="120" cy="154" rx="12" ry="8" fill="#c79a6a"/>`,
      head: `
        <path d="M80 50 Q66 26 78 14 Q80 34 92 44 Z" fill="#b8a48a" ${LINE}/>
        <path d="M120 50 Q134 26 122 14 Q120 34 108 44 Z" fill="#b8a48a" ${LINE}/>
        <g class="ear-l part"><ellipse cx="50" cy="84" rx="22" ry="9" transform="rotate(25 50 84)" fill="#c79a6a" ${LINE}/></g>
        <g class="ear-r part"><ellipse cx="150" cy="84" rx="22" ry="9" transform="rotate(-25 150 84)" fill="#c79a6a" ${LINE}/></g>
        <path d="M58 80 Q58 44 100 44 Q142 44 142 80 Q142 140 100 146 Q58 140 58 80 Z" fill="#f4ead8" ${LINE}/>
        <path d="M90 144 Q100 172 110 144 Z" fill="#e3d3b8" ${LINE}/>
        ${cheeks(108, 70, 130)}
        <ellipse cx="93" cy="118" rx="3" ry="4.5" fill="#b35d73"/><ellipse cx="107" cy="118" rx="3" ry="4.5" fill="#b35d73"/>
        ${eyes({ y: 86, lx: 82, rx: 118 })}
        ${mouth(100, 128, 8)}`
    };
  },

  lion() {
    const mane = Array.from({ length: 14 }, (_, i) => {
      const a = (i / 14) * Math.PI * 2;
      const x = (100 + Math.cos(a) * 58).toFixed(1);
      const y = (94 + Math.sin(a) * 56).toFixed(1);
      return `<circle cx="${x}" cy="${y}" r="20"/>`;
    }).join("");
    return {
      tail: `<path d="M140 168 Q176 168 170 136" fill="none" stroke="${INK}" stroke-width="5" stroke-linecap="round"/>
             <ellipse cx="170" cy="130" rx="8" ry="10" fill="#c8661c" ${LINE}/>`,
      body: `${legs("#f2b544")}
             <ellipse cx="100" cy="166" rx="44" ry="26" fill="#f2b544" ${LINE}/>`,
      head: `
        <g fill="#d9772b" ${LINE}>${mane}</g>
        <g class="ear-l part"><circle cx="62" cy="58" r="13" fill="#f2b544" ${LINE}/></g>
        <g class="ear-r part"><circle cx="138" cy="58" r="13" fill="#f2b544" ${LINE}/></g>
        <circle cx="100" cy="96" r="46" fill="#f6c453" ${LINE}/>
        ${cheeks(110, 66, 134)}
        <ellipse cx="100" cy="122" rx="22" ry="15" fill="#fff3d6" ${LINE}/>
        <path d="M92 110 L108 110 L100 119 Z" fill="#7a3b2e" ${LINE}/>
        ${eyes({ y: 88, lx: 82, rx: 118 })}
        <g class="m-closed"><path d="M90 126 Q95 132 100 126 Q105 132 110 126" fill="none" ${LINE}/></g>
        <g class="m-open"><ellipse cx="100" cy="130" rx="9" ry="7" fill="#7a2f45"/><ellipse cx="100" cy="133" rx="5" ry="3" fill="#ff7a9a"/></g>`
    };
  },

  tiger() {
    return {
      tail: `<path d="M140 168 Q178 160 168 128" fill="none" stroke="#f08a24" stroke-width="10" stroke-linecap="round"/>
             <path d="M140 168 Q178 160 168 128" fill="none" stroke="${INK}" stroke-width="3" stroke-dasharray="6 8" stroke-linecap="round"/>`,
      body: `${legs("#f39a35")}
             <ellipse cx="100" cy="164" rx="46" ry="28" fill="#f39a35" ${LINE}/>
             <g fill="none" stroke="${INK}" stroke-width="4" stroke-linecap="round"><path d="M84 140 Q88 152 82 162"/><path d="M104 138 Q108 150 102 160"/><path d="M124 142 Q126 152 120 162"/></g>`,
      head: `
        <g class="ear-l part"><circle cx="56" cy="58" r="16" fill="#f39a35" ${LINE}/><circle cx="56" cy="58" r="7" fill="#ffd9b8"/></g>
        <g class="ear-r part"><circle cx="144" cy="58" r="16" fill="#f39a35" ${LINE}/><circle cx="144" cy="58" r="7" fill="#ffd9b8"/></g>
        <ellipse cx="100" cy="96" rx="54" ry="48" fill="#f39a35" ${LINE}/>
        <g fill="${INK}">
          <path d="M92 50 L100 70 L108 50 Z"/><path d="M50 84 L68 90 L50 98 Z"/><path d="M150 84 L132 90 L150 98 Z"/>
          <path d="M54 108 L68 110 L56 118 Z"/><path d="M146 108 L132 110 L144 118 Z"/>
        </g>
        <path d="M66 112 Q72 140 100 142 Q128 140 134 112 Q118 118 100 112 Q82 118 66 112 Z" fill="#fff8ee" ${LINE}/>
        <path d="M92 112 L108 112 L100 121 Z" fill="#7a3b2e" ${LINE}/>
        ${eyes({ y: 88, lx: 80, rx: 120 })}
        <g class="m-closed"><path d="M90 128 Q95 134 100 128 Q105 134 110 128" fill="none" ${LINE}/></g>
        <g class="m-open"><ellipse cx="100" cy="131" rx="9" ry="7" fill="#7a2f45"/><ellipse cx="100" cy="134" rx="5" ry="3" fill="#ff7a9a"/></g>`
    };
  },

  zebra() {
    return {
      tail: `<path d="M142 156 Q162 156 162 132" fill="none" stroke="${INK}" stroke-width="4" stroke-linecap="round"/>
             <ellipse cx="162" cy="128" rx="6" ry="9" fill="${INK}"/>`,
      body: `${legs("#fff")}
             <ellipse cx="100" cy="162" rx="46" ry="29" fill="#fff" ${LINE}/>
             <g fill="none" stroke="${INK}" stroke-width="6" stroke-linecap="round"><path d="M78 140 Q84 156 76 178"/><path d="M100 136 Q106 156 98 186"/><path d="M122 140 Q128 156 122 178"/></g>`,
      head: `
        <g fill="${INK}"><path d="M86 34 L92 18 L98 32 L104 16 L110 32 L116 20 L118 40 Z"/></g>
        <g class="ear-l part"><ellipse cx="68" cy="46" rx="9" ry="18" transform="rotate(-20 68 46)" fill="#fff" ${LINE}/></g>
        <g class="ear-r part"><ellipse cx="132" cy="46" rx="9" ry="18" transform="rotate(20 132 46)" fill="#fff" ${LINE}/></g>
        <path d="M62 84 Q62 44 100 44 Q138 44 138 84 L136 116 L64 116 Z" fill="#fff" ${LINE}/>
        <g fill="none" stroke="${INK}" stroke-width="5" stroke-linecap="round">
          <path d="M66 66 Q78 70 82 62"/><path d="M134 66 Q122 70 118 62"/><path d="M90 52 Q100 62 110 52"/>
        </g>
        <ellipse cx="100" cy="124" rx="38" ry="24" fill="#5b4a7a" ${LINE}/>
        <ellipse cx="88" cy="118" rx="4" ry="5" fill="#2b2240"/><ellipse cx="112" cy="118" rx="4" ry="5" fill="#2b2240"/>
        ${eyes({ y: 84, lx: 82, rx: 118 })}
        <g class="m-closed"><path d="M90 134 Q100 140 110 134" fill="none" stroke="#fff" stroke-width="3" stroke-linecap="round"/></g>
        <g class="m-open"><ellipse cx="100" cy="135" rx="9" ry="6" fill="#2b1a28"/><ellipse cx="100" cy="138" rx="5" ry="2.5" fill="#ff7a9a"/></g>`
    };
  },

  rabbit() {
    return {
      tail: `<circle cx="146" cy="160" r="12" fill="#fff" ${LINE}/>`,
      body: `${legs("#f1eef6", [80, 120], 180)}
             <ellipse cx="102" cy="160" rx="40" ry="30" fill="#f1eef6" ${LINE}/>
             <ellipse cx="100" cy="166" rx="20" ry="16" fill="#fff"/>`,
      head: `
        <g class="ear-l part"><ellipse cx="78" cy="38" rx="14" ry="36" transform="rotate(-10 78 38)" fill="#f1eef6" ${LINE}/><ellipse cx="78" cy="40" rx="6" ry="24" transform="rotate(-10 78 40)" fill="#ffc6d3"/></g>
        <g class="ear-r part"><ellipse cx="122" cy="38" rx="14" ry="36" transform="rotate(10 122 38)" fill="#f1eef6" ${LINE}/><ellipse cx="122" cy="40" rx="6" ry="24" transform="rotate(10 122 40)" fill="#ffc6d3"/></g>
        <circle cx="100" cy="100" r="44" fill="#f1eef6" ${LINE}/>
        ${cheeks(112, 68, 132)}
        <path d="M95 110 L105 110 L100 116 Z" fill="#ff7a9a" ${LINE}/>
        <g stroke="${INK}" stroke-width="2" stroke-linecap="round"><path d="M80 116 H62"/><path d="M80 121 L64 126"/><path d="M120 116 H138"/><path d="M120 121 L136 126"/></g>
        ${eyes({ y: 92, lx: 82, rx: 118 })}
        <g class="m-closed"><path d="M93 121 Q100 127 107 121" fill="none" ${LINE}/><rect x="96" y="123" width="8" height="7" rx="2" fill="#fff" ${LINE}/></g>
        <g class="m-open"><ellipse cx="100" cy="125" rx="7" ry="6" fill="#7a2f45"/><rect x="96" y="119" width="8" height="6" rx="2" fill="#fff" ${LINE}/></g>`
    };
  },

  owl() {
    return {
      tail: ``,
      body: `
        <g fill="#ffb703" ${LINE}><path d="M80 182 l-6 10 m6 -10 l0 11 m0 -11 l6 10"/><path d="M120 182 l-6 10 m6 -10 l0 11 m0 -11 l6 10"/></g>
        <ellipse cx="100" cy="138" rx="54" ry="50" fill="#9c6b45" ${LINE}/>
        <ellipse cx="100" cy="150" rx="32" ry="32" fill="#e7cfa6" ${LINE}/>
        <g fill="none" stroke="#b98b5e" stroke-width="3" stroke-linecap="round"><path d="M86 140 q4 4 8 0"/><path d="M106 140 q4 4 8 0"/><path d="M96 156 q4 4 8 0"/><path d="M86 170 q4 4 8 0"/><path d="M106 170 q4 4 8 0"/></g>
        <g class="wing part"><path d="M48 128 Q34 156 56 176 Q60 150 58 126 Z" fill="#7d5233" ${LINE}/><path d="M152 128 Q166 156 144 176 Q140 150 142 126 Z" fill="#7d5233" ${LINE}/></g>`,
      head: `
        <path d="M56 54 L64 24 L82 48 Z" fill="#9c6b45" ${LINE}/>
        <path d="M144 54 L136 24 L118 48 Z" fill="#9c6b45" ${LINE}/>
        <ellipse cx="100" cy="78" rx="52" ry="42" fill="#9c6b45" ${LINE}/>
        <circle cx="78" cy="80" r="22" fill="#fff6e0" ${LINE}/>
        <circle cx="122" cy="80" r="22" fill="#fff6e0" ${LINE}/>
        ${eyes({ y: 80, lx: 78, rx: 122 })}
        <g class="m-closed"><path d="M92 98 L108 98 L100 112 Z" fill="#ffb703" ${LINE}/></g>
        <g class="m-open"><path d="M92 96 L108 96 L100 104 Z" fill="#ffb703" ${LINE}/><ellipse cx="100" cy="107" rx="5" ry="3" fill="#6b2c3a"/><path d="M93 109 L107 109 L100 116 Z" fill="#ffb703" ${LINE}/></g>`
    };
  },

  nest() {
    const chick = (x, flip) => `
      <circle cx="${x}" cy="92" r="24" fill="#ffd34d" ${LINE}/>
      <path d="M${x - 4} 68 q4 -12 8 0" fill="#ffd34d" ${LINE}/>
      <g transform="${flip ? `translate(${2 * x} 0) scale(-1 1)` : "translate(0 0)"}"><path d="M${x - 8} 98 L${x + 8} 98 L${x} 110 Z" fill="#ff9a3c" ${LINE}/></g>`;
    const chickEyes = (x) => `
      <ellipse cx="${x - 8}" cy="88" rx="4" ry="5" fill="${INK}"/><ellipse cx="${x + 8}" cy="88" rx="4" ry="5" fill="${INK}"/>
      <circle cx="${x - 7}" cy="86" r="1.5" fill="#fff"/><circle cx="${x + 9}" cy="86" r="1.5" fill="#fff"/>`;
    return {
      tail: ``,
      body: `
        <path d="M30 118 Q36 176 100 178 Q164 176 170 118 Z" fill="#a86f3a" ${LINE}/>
        <g fill="none" stroke="#7b4f26" stroke-width="4" stroke-linecap="round">
          <path d="M38 132 Q100 150 162 132"/><path d="M44 148 Q100 166 156 148"/><path d="M60 164 Q100 174 140 164"/>
          <path d="M28 118 L14 108"/><path d="M172 118 L186 106"/><path d="M60 176 L48 190"/>
        </g>`,
      head: `
        ${chick(74, false)}${chick(126, true)}
        <g class="eyes part">${chickEyes(74)}${chickEyes(126)}</g>
        <g class="m-closed"></g><g class="m-open"></g>
        <path d="M26 118 Q100 104 174 118" fill="#c48a4e" ${LINE}/>`
    };
  }
};

/* ---------------- familiar things ---------------- */

const THINGS = {
  icecream: () => `
    <path d="M66 104 L100 190 L134 104 Z" fill="#e8b06a" ${LINE}/>
    <g stroke="#c48a4e" stroke-width="3" fill="none"><path d="M74 120 L120 166"/><path d="M84 106 L128 150"/><path d="M126 120 L80 166"/><path d="M116 106 L72 150"/></g>
    <circle cx="100" cy="98" r="40" fill="#ffc6d8" ${LINE}/>
    <path d="M62 104 Q70 120 80 106 Q90 122 100 106 Q110 122 120 106 Q130 120 138 104" fill="#ffc6d8" ${LINE}/>
    <circle cx="100" cy="52" r="10" fill="#e63946" ${LINE}/><path d="M100 42 Q104 30 114 26" fill="none" ${LINE}/>
    <ellipse cx="84" cy="80" rx="9" ry="5" fill="#fff" opacity="0.6"/>
    ${face(100, 96, 13)}`,
  jalebi: () => `
    <ellipse cx="100" cy="160" rx="82" ry="22" fill="#e9f2fb" ${LINE}/>
    <ellipse cx="100" cy="156" rx="64" ry="14" fill="#fff" opacity="0.6"/>
    <g fill="none" stroke-linecap="round">
      <path d="M100 104 m0 -6 a6 6 0 1 1 -6 6 a14 14 0 1 1 14 14 a22 22 0 1 1 -22 -22 a30 30 0 1 1 30 30 a38 38 0 1 1 -40 -40" stroke="${INK}" stroke-width="18"/>
      <path d="M100 104 m0 -6 a6 6 0 1 1 -6 6 a14 14 0 1 1 14 14 a22 22 0 1 1 -22 -22 a30 30 0 1 1 30 30 a38 38 0 1 1 -40 -40" stroke="#ff9a1f" stroke-width="12"/>
      <path d="M100 104 m0 -6 a6 6 0 1 1 -6 6 a14 14 0 1 1 14 14 a22 22 0 1 1 -22 -22 a30 30 0 1 1 30 30 a38 38 0 1 1 -40 -40" stroke="#ffc861" stroke-width="3" opacity="0.8"/>
    </g>
    ${face(100, 98, 12)}`,
  quilt: () => `
    <path d="M28 70 H172 V160 Q100 178 28 160 Z" fill="#ff8fab" ${LINE}/>
    <g ${LINE}>
      <rect x="28" y="70" width="48" height="30" fill="#ffd34d"/><rect x="76" y="70" width="48" height="30" fill="#6cc4ff"/><rect x="124" y="70" width="48" height="30" fill="#8ed473"/>
      <rect x="28" y="100" width="48" height="30" fill="#8ed473"/><rect x="76" y="100" width="48" height="30" fill="#ffd34d"/><rect x="124" y="100" width="48" height="30" fill="#ff8fab"/>
    </g>
    <g fill="none" stroke="#fff" stroke-width="2" stroke-dasharray="4 5"><rect x="34" y="76" width="36" height="18"/><rect x="82" y="106" width="36" height="18"/><rect x="130" y="76" width="36" height="18"/></g>
    <path d="M28 62 Q100 50 172 62 L172 74 Q100 64 28 74 Z" fill="#fffaf0" ${LINE}/>
    <g class="eyes part"><path d="M86 140 q5 5 10 0" fill="none" ${LINE}/><path d="M104 140 q5 5 10 0" fill="none" ${LINE}/></g>
    <g opacity="0.55"><ellipse cx="80" cy="150" rx="6" ry="4" fill="#ff5f8f"/><ellipse cx="120" cy="150" rx="6" ry="4" fill="#ff5f8f"/></g>
    ${mouth(100, 152, 6)}
    <g fill="${INK}" font-family="sans-serif" font-weight="800"><text x="150" y="40" font-size="20">z</text><text x="166" y="24" font-size="14">z</text></g>`,
  umbrella: () => `
    <path d="M100 96 V168 Q100 184 86 184 Q74 184 74 172" fill="none" stroke="${INK}" stroke-width="7" stroke-linecap="round"/>
    <path d="M100 96 V168 Q100 184 86 184 Q74 184 74 172" fill="none" stroke="#9c6b45" stroke-width="3" stroke-linecap="round"/>
    <path d="M20 100 Q24 30 100 26 Q176 30 180 100 Q160 86 140 100 Q120 86 100 100 Q80 86 60 100 Q40 86 20 100 Z" fill="#e63946" ${LINE}/>
    <path d="M60 100 Q62 44 100 26 Q80 50 80 96 Z" fill="#ffd34d"/>
    <path d="M140 100 Q138 44 100 26 Q120 50 120 96 Z" fill="#ffd34d"/>
    <path d="M20 100 Q24 30 100 26 Q176 30 180 100 Q160 86 140 100 Q120 86 100 100 Q80 86 60 100 Q40 86 20 100 Z" fill="none" ${LINE}/>
    <circle cx="100" cy="22" r="6" fill="${INK}"/>
    <g fill="#6cc4ff" ${LINE}><path d="M30 128 q6 10 0 14 q-6 -4 0 -14 Z"/><path d="M164 132 q6 10 0 14 q-6 -4 0 -14 Z"/><path d="M146 160 q6 10 0 14 q-6 -4 0 -14 Z"/></g>
    ${face(100, 64, 14)}`,
  van: () => `
    <path d="M22 140 V84 Q22 64 42 64 H128 Q146 64 156 82 L176 112 Q182 120 182 132 V140 Z" fill="#ffd34d" ${LINE}/>
    <path d="M36 80 H74 V110 H36 Z" fill="#bfe9ff" ${LINE}/>
    <path d="M84 80 H122 V110 H84 Z" fill="#bfe9ff" ${LINE}/>
    <path d="M132 80 H148 L164 110 H132 Z" fill="#bfe9ff" ${LINE}/>
    <rect x="22" y="124" width="160" height="16" rx="4" fill="#ff9a3c" ${LINE}/>
    <circle cx="176" cy="122" r="5" fill="#fff6c2" ${LINE}/>
    <g ${LINE}><circle cx="58" cy="146" r="18" fill="#4a4458"/><circle cx="146" cy="146" r="18" fill="#4a4458"/></g>
    <circle cx="58" cy="146" r="7" fill="#d9d4e3"/><circle cx="146" cy="146" r="7" fill="#d9d4e3"/>
    <path d="M14 176 H190" fill="none" stroke="#8ed473" stroke-width="6" stroke-linecap="round"/>
    ${face(103, 92, 10)}`,
  watermelon: () => `
    <path d="M18 84 A82 82 0 0 0 182 84 Z" fill="#3a9e4f" ${LINE}/>
    <path d="M30 84 A70 70 0 0 0 170 84 Z" fill="#dff5c9"/>
    <path d="M38 84 A62 62 0 0 0 162 84 Z" fill="#ff5f6d" ${LINE}/>
    <path d="M18 84 H182" fill="none" ${LINE}/>
    <g fill="${INK}"><ellipse cx="62" cy="104" rx="3.5" ry="6" transform="rotate(-30 62 104)"/><ellipse cx="138" cy="104" rx="3.5" ry="6" transform="rotate(30 138 104)"/>
      <ellipse cx="80" cy="128" rx="3.5" ry="6" transform="rotate(-20 80 128)"/><ellipse cx="120" cy="128" rx="3.5" ry="6" transform="rotate(20 120 128)"/></g>
    ${face(100, 102, 13)}`,
  xylophone: () => `
    <g ${LINE}>
      <rect x="20" y="58" width="22" height="104" rx="6" fill="#e63946"/>
      <rect x="48" y="64" width="22" height="92" rx="6" fill="#ff9a3c"/>
      <rect x="76" y="70" width="22" height="80" rx="6" fill="#ffd34d"/>
      <rect x="104" y="76" width="22" height="68" rx="6" fill="#8ed473"/>
      <rect x="132" y="82" width="22" height="56" rx="6" fill="#6cc4ff"/>
      <rect x="160" y="88" width="22" height="44" rx="6" fill="#8f6ad6"/>
    </g>
    <g fill="#fff">${[31, 59, 87, 115, 143, 171].map((x, i) => `<circle cx="${x}" cy="${66 + i * 6}" r="3"/><circle cx="${x}" cy="${154 - i * 6}" r="3"/>`).join("")}</g>
    <g class="eyes part"><ellipse cx="80" cy="108" rx="4" ry="5" fill="${INK}"/><ellipse cx="94" cy="108" rx="4" ry="5" fill="${INK}"/></g>
    ${mouth(87, 118, 6)}
    <g class="mallet"><path d="M150 24 L118 62" fill="none" stroke="#9c6b45" stroke-width="6" stroke-linecap="round"/><circle cx="114" cy="66" r="10" fill="#ff5f8f" ${LINE}/></g>`,
  yogurt: () => `
    <path d="M30 96 Q34 176 100 178 Q166 176 170 96 Z" fill="#c8693c" ${LINE}/>
    <path d="M38 120 Q100 136 162 120" fill="none" stroke="#a85a32" stroke-width="4" stroke-linecap="round"/>
    <ellipse cx="100" cy="96" rx="70" ry="18" fill="#fffdf6" ${LINE}/>
    <path d="M56 92 Q76 82 96 92 Q116 82 140 92" fill="none" stroke="#e9e1cf" stroke-width="4" stroke-linecap="round"/>
    <path d="M128 92 L164 30" fill="none" stroke="${INK}" stroke-width="9" stroke-linecap="round"/>
    <path d="M128 92 L164 30" fill="none" stroke="#d9d4e3" stroke-width="4" stroke-linecap="round"/>
    <ellipse cx="166" cy="26" rx="9" ry="12" transform="rotate(30 166 26)" fill="#d9d4e3" ${LINE}/>
    ${face(100, 140, 14)}`,
  flower: () => `
    <path d="M100 110 V192" fill="none" stroke="#3a9e4f" stroke-width="8" stroke-linecap="round"/>
    <path d="M100 160 Q70 140 60 156 Q78 172 100 166 Z" fill="#5bbf5a" ${LINE}/>
    <path d="M100 150 Q130 130 140 146 Q122 162 100 156 Z" fill="#5bbf5a" ${LINE}/>
    <g fill="#ffd34d" ${LINE}>${Array.from({ length: 12 }, (_, i) => `<ellipse cx="100" cy="42" rx="13" ry="26" transform="rotate(${i * 30} 100 78)"/>`).join("")}</g>
    <circle cx="100" cy="78" r="28" fill="#9c6b45" ${LINE}/>
    ${face(100, 74, 10)}`
};

export const ABC_ANIMAL_IDS = Object.keys(ANIMALS);
export const ABC_THING_IDS = Object.keys(THINGS);

function animalSVG(id) {
  const p = ANIMALS[id]();
  return `<svg class="ch ch-${id} abc-ch" viewBox="0 0 200 200" aria-hidden="true" focusable="false">
  <g class="bob">
    <g class="tail part">${p.tail}</g>
    <g class="body part">${p.body}</g>
    <g class="head part">${p.head}</g>
  </g>
</svg>`;
}

function thingSVG(id) {
  return `<svg class="ch abc-thing abc-thing-${id}" viewBox="0 0 200 200" aria-hidden="true" focusable="false"><g class="bob">${THINGS[id]()}</g></svg>`;
}

/** SVG markup for an art reference from letters.mjs, or "" if unknown. */
export function artSVG(art) {
  if (!art) return "";
  if (art.ch) return characterSVG(art.ch);
  if (art.prop) {
    // Rhymes' drawings, given the same gentle breathing as the friends.
    const svg = propSVG(art.prop).trim();
    if (!svg) return "";
    return svg
      .replace(/^<svg class="/, '<svg class="ch abc-prop ')
      .replace(/^(<svg[^>]*>)/, '$1<g class="bob">')
      .replace(/<\/svg>$/, "</g></svg>");
  }
  if (art.abc && ANIMALS[art.abc]) return animalSVG(art.abc);
  if (art.abc && THINGS[art.abc]) return thingSVG(art.abc);
  return "";
}
