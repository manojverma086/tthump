/* =========================================================
   Meadow Day — animated characters
   Original cartoon animals drawn in SVG, built from parts so CSS can
   animate them: blink, tail wag, ear flap, talk, eat, happy, sleep.
   No image files: crisp on any screen, tiny, and works offline.

   Every character has the same skeleton:
     svg.ch.ch-<id>
       g.bob                 whole-body breathing / bounce
         g.tail.part         wags
         g.body.part
           g.wing.part       birds flap
         g.head.part         nods, shakes
           g.ear-l / g.ear-r (some animals)
           g.trunk.part      elephant only
           g.eyes / g.eyes-happy / g.eyes-sleep
           g.m-closed / g.m-open
   State classes go on the element that holds the svg:
     is-surprised, is-talk, is-happy, is-eat, is-no, is-sleep
   Tap moves (tapMove) go on the same element and sit on top of a state:
     is-tap1 on the first tap, then is-tap2, is-tap3, is-tap4, and round
     again (what each animal does on each is in TAP_REACTIONS)
   ========================================================= */

const INK = "#3d2e5c";
const LINE = `stroke="${INK}" stroke-width="3" stroke-linejoin="round" stroke-linecap="round"`;

/** Eyes in three moods. `ring` draws a white ring for dark faces. */
function eyes({ y = 92, lx = 80, rx = 120, ring = false }) {
  const eye = (x) => `
    ${ring ? `<circle cx="${x}" cy="${y}" r="13" fill="#fff"/>` : ""}
    <ellipse cx="${x}" cy="${y}" rx="8" ry="10" fill="${INK}"/>
    <circle cx="${x + 3}" cy="${y - 4}" r="3.2" fill="#fff"/>
    <circle cx="${x - 3}" cy="${y + 4}" r="1.4" fill="#fff"/>`;
  const happy = (x) =>
    `<path d="M${x - 9} ${y + 3} Q${x} ${y - 9} ${x + 9} ${y + 3}" fill="none" stroke="${ring ? "#fff" : INK}" stroke-width="4.5" stroke-linecap="round"/>`;
  const sleep = (x) =>
    `<path d="M${x - 9} ${y} Q${x} ${y + 8} ${x + 9} ${y}" fill="none" stroke="${ring ? "#fff" : INK}" stroke-width="4" stroke-linecap="round"/>`;
  return `
    <g class="eyes part">${eye(lx)}${eye(rx)}</g>
    <g class="eyes-happy">${happy(lx)}${happy(rx)}</g>
    <g class="eyes-sleep">${sleep(lx)}${sleep(rx)}</g>`;
}

function cheeks(y = 108, lx = 62, rx = 138, opacity = 0.55) {
  return `<g class="cheeks" opacity="${opacity}">
    <ellipse cx="${lx}" cy="${y}" rx="9" ry="6" fill="#ff8fab"/>
    <ellipse cx="${rx}" cy="${y}" rx="9" ry="6" fill="#ff8fab"/></g>`;
}

const legs = (fill, xs = [72, 90, 110, 128], y = 178) =>
  xs.map((x) => `<rect x="${x - 7}" y="${y}" width="14" height="16" rx="7" fill="${fill}" ${LINE}/>`).join("");

const DRAW = {
  cow() {
    return {
      tail: `<path d="M140 160 Q160 150 162 128" fill="none" stroke="${INK}" stroke-width="4" stroke-linecap="round"/>
             <ellipse cx="162" cy="124" rx="7" ry="9" fill="#3d3d46"/>`,
      body: `${legs("#fff")}
             <ellipse cx="100" cy="162" rx="46" ry="30" fill="#fff" ${LINE}/>
             <ellipse cx="84" cy="156" rx="13" ry="9" fill="#3d3d46"/>
             <ellipse cx="122" cy="170" rx="10" ry="7" fill="#3d3d46"/>`,
      head: `
        <g class="ear-l part"><ellipse cx="48" cy="80" rx="20" ry="10" transform="rotate(-20 48 80)" fill="#e9dfe9" ${LINE}/></g>
        <g class="ear-r part"><ellipse cx="152" cy="80" rx="20" ry="10" transform="rotate(20 152 80)" fill="#e9dfe9" ${LINE}/></g>
        <ellipse cx="72" cy="46" rx="6" ry="13" transform="rotate(-25 72 46)" fill="#f7e7b4" ${LINE}/>
        <ellipse cx="128" cy="46" rx="6" ry="13" transform="rotate(25 128 46)" fill="#f7e7b4" ${LINE}/>
        <ellipse cx="100" cy="92" rx="52" ry="48" fill="#fff" ${LINE}/>
        <path d="M118 50 Q148 50 148 80 Q130 84 118 70 Z" fill="#3d3d46"/>
        ${cheeks(104, 60, 140)}
        <ellipse cx="100" cy="124" rx="33" ry="21" fill="#ffc6d3" ${LINE}/>
        <ellipse cx="89" cy="120" rx="3.5" ry="5" fill="#b35d73"/>
        <ellipse cx="111" cy="120" rx="3.5" ry="5" fill="#b35d73"/>
        ${eyes({ y: 88 })}
        <g class="m-closed"><path d="M92 133 Q100 139 108 133" fill="none" stroke="#b35d73" stroke-width="3" stroke-linecap="round"/></g>
        <g class="m-open"><ellipse cx="100" cy="135" rx="9" ry="7" fill="#7a2f45"/><ellipse cx="100" cy="138" rx="5" ry="3" fill="#ff7a9a"/></g>`
    };
  },

  dog() {
    return {
      tail: `<path d="M140 158 Q158 150 164 126" fill="none" stroke="#c98a4b" stroke-width="10" stroke-linecap="round"/>`,
      body: `${legs("#e0a96d")}
             <ellipse cx="100" cy="163" rx="43" ry="29" fill="#e0a96d" ${LINE}/>
             <ellipse cx="100" cy="170" rx="24" ry="15" fill="#fbe3c4"/>`,
      head: `
        <ellipse cx="100" cy="92" rx="50" ry="46" fill="#e0a96d" ${LINE}/>
        <ellipse cx="121" cy="86" rx="16" ry="15" fill="#c98a4b"/>
        <g class="ear-l part"><ellipse cx="52" cy="98" rx="15" ry="29" transform="rotate(18 52 98)" fill="#9c6236" ${LINE}/></g>
        <g class="ear-r part"><ellipse cx="148" cy="98" rx="15" ry="29" transform="rotate(-18 148 98)" fill="#9c6236" ${LINE}/></g>
        ${cheeks(110, 66, 134)}
        <ellipse cx="100" cy="119" rx="26" ry="18" fill="#fbe3c4" ${LINE}/>
        <ellipse cx="100" cy="109" rx="9" ry="6.5" fill="${INK}"/>
        <circle cx="97" cy="107" r="2" fill="#fff"/>
        ${eyes({ y: 86, lx: 80, rx: 121 })}
        <g class="m-closed"><path d="M90 122 Q95 128 100 122 Q105 128 110 122" fill="none" stroke="${INK}" stroke-width="3" stroke-linecap="round"/></g>
        <g class="m-open"><ellipse cx="100" cy="128" rx="10" ry="8" fill="#6b2c3a"/><ellipse cx="100" cy="134" rx="6.5" ry="5" fill="#ff7a9a"/></g>`
    };
  },

  cat() {
    return {
      tail: `<path d="M138 170 Q170 166 160 140 Q154 126 166 116" fill="none" stroke="#f4a259" stroke-width="10" stroke-linecap="round"/>`,
      body: `${legs("#f4a259", [76, 92, 108, 124])}
             <ellipse cx="100" cy="164" rx="40" ry="28" fill="#f4a259" ${LINE}/>
             <path d="M84 146 L88 158 M100 142 L100 156 M116 146 L112 158" stroke="#d9823b" stroke-width="4" stroke-linecap="round"/>`,
      head: `
        <g class="ear-l part"><path d="M54 72 L60 28 L92 52 Z" fill="#f4a259" ${LINE}/><path d="M62 62 L65 40 L82 53 Z" fill="#ffc2cf"/></g>
        <g class="ear-r part"><path d="M146 72 L140 28 L108 52 Z" fill="#f4a259" ${LINE}/><path d="M138 62 L135 40 L118 53 Z" fill="#ffc2cf"/></g>
        <ellipse cx="100" cy="95" rx="51" ry="44" fill="#f4a259" ${LINE}/>
        <path d="M100 54 L100 68 M88 57 L90 68 M112 57 L110 68" stroke="#d9823b" stroke-width="4" stroke-linecap="round"/>
        ${cheeks(110, 64, 136)}
        <ellipse cx="92" cy="119" rx="12" ry="9" fill="#fff3e3"/>
        <ellipse cx="108" cy="119" rx="12" ry="9" fill="#fff3e3"/>
        <path d="M95 108 L105 108 L100 114 Z" fill="#ff8fab" ${LINE}/>
        <path d="M62 112 L82 115 M62 122 L82 120 M138 112 L118 115 M138 122 L118 120" stroke="${INK}" stroke-width="2" stroke-linecap="round" opacity="0.6"/>
        ${eyes({ y: 92 })}
        <g class="m-closed"><path d="M93 120 Q96.5 125 100 120 Q103.5 125 107 120" fill="none" stroke="${INK}" stroke-width="2.5" stroke-linecap="round"/></g>
        <g class="m-open"><ellipse cx="100" cy="125" rx="7" ry="6" fill="#6b2c3a"/><ellipse cx="100" cy="128" rx="4" ry="2.5" fill="#ff7a9a"/></g>`
    };
  },

  crow() {
    return {
      tail: `<path d="M138 162 L176 146 L170 176 Z" fill="#2a2d36" ${LINE}/>`,
      body: `<path d="M86 188 L82 198 M94 188 L94 198 M108 188 L108 198 M116 188 L120 198" stroke="#6d7380" stroke-width="4" stroke-linecap="round"/>
             <ellipse cx="100" cy="160" rx="44" ry="32" fill="#3b3f4a" ${LINE}/>
             <ellipse cx="100" cy="168" rx="22" ry="16" fill="#555b69"/>
             <g class="wing part"><ellipse cx="128" cy="158" rx="18" ry="26" transform="rotate(-20 128 158)" fill="#2a2d36" ${LINE}/></g>`,
      head: `
        <path d="M92 50 Q96 36 104 46 Q110 34 112 52" fill="#3b3f4a" ${LINE}/>
        <circle cx="100" cy="92" r="46" fill="#3b3f4a" ${LINE}/>
        ${cheeks(110, 66, 134, 0.35)}
        ${eyes({ y: 88, lx: 82, rx: 118, ring: true })}
        <g class="m-closed"><path d="M86 108 L100 104 L114 108 L100 128 Z" fill="#7b8291" ${LINE}/></g>
        <g class="m-open"><path d="M86 104 L114 104 L100 116 Z" fill="#7b8291" ${LINE}/>
          <ellipse cx="100" cy="119" rx="8" ry="4" fill="#6b2c3a"/>
          <path d="M90 122 L110 122 L100 134 Z" fill="#7b8291" ${LINE}/></g>`
    };
  },

  parrot() {
    return {
      tail: `<path d="M126 176 L150 198 L160 190 Z" fill="#3c8dde" ${LINE}/><path d="M118 180 L134 200 L144 196 Z" fill="#ef476f" ${LINE}/>`,
      body: `<path d="M90 188 L88 196 M110 188 L112 196" stroke="#7b8291" stroke-width="4" stroke-linecap="round"/>
             <ellipse cx="100" cy="160" rx="40" ry="32" fill="#4cbb5e" ${LINE}/>
             <ellipse cx="98" cy="168" rx="22" ry="18" fill="#b9ea77"/>
             <g class="wing part"><ellipse cx="128" cy="158" rx="17" ry="27" transform="rotate(-15 128 158)" fill="#2f9a46" ${LINE}/>
               <path d="M122 172 Q130 180 138 172" fill="none" stroke="#3c8dde" stroke-width="5" stroke-linecap="round"/></g>`,
      head: `
        <ellipse cx="92" cy="46" rx="6" ry="14" transform="rotate(-20 92 46)" fill="#2f9a46" ${LINE}/>
        <ellipse cx="106" cy="42" rx="6" ry="15" transform="rotate(10 106 42)" fill="#4cbb5e" ${LINE}/>
        <circle cx="100" cy="90" r="46" fill="#4cbb5e" ${LINE}/>
        <circle cx="122" cy="86" r="16" fill="#e8f7c4" opacity="0.8"/>
        <circle cx="78" cy="86" r="16" fill="#e8f7c4" opacity="0.8"/>
        ${cheeks(108, 64, 136)}
        ${eyes({ y: 86, lx: 78, rx: 122 })}
        <g class="m-closed"><path d="M86 104 Q100 92 114 104 Q114 122 101 130 Q97 116 86 104 Z" fill="#ff7a3c" ${LINE}/></g>
        <g class="m-open"><path d="M86 100 Q100 88 114 100 Q114 114 103 120 Q98 110 86 100 Z" fill="#ff7a3c" ${LINE}/>
          <ellipse cx="100" cy="122" rx="7" ry="4" fill="#6b2c3a"/>
          <path d="M92 124 Q100 138 108 124 Z" fill="#e0632a" ${LINE}/></g>`
    };
  },

  monkey() {
    return {
      tail: `<path d="M138 172 Q176 170 170 140 Q166 122 150 128 Q140 134 152 142" fill="none" stroke="#9c6b4a" stroke-width="8" stroke-linecap="round"/>`,
      body: `${legs("#9c6b4a", [78, 94, 106, 122])}
             <ellipse cx="100" cy="163" rx="40" ry="29" fill="#9c6b4a" ${LINE}/>
             <ellipse cx="100" cy="168" rx="23" ry="17" fill="#f3d2a8"/>`,
      head: `
        <g class="ear-l part"><circle cx="48" cy="94" r="19" fill="#9c6b4a" ${LINE}/><circle cx="48" cy="94" r="10" fill="#f3d2a8"/></g>
        <g class="ear-r part"><circle cx="152" cy="94" r="19" fill="#9c6b4a" ${LINE}/><circle cx="152" cy="94" r="10" fill="#f3d2a8"/></g>
        <circle cx="100" cy="92" r="49" fill="#9c6b4a" ${LINE}/>
        <path d="M92 46 Q100 32 104 46 Q112 36 112 50" fill="#9c6b4a" ${LINE}/>
        <circle cx="85" cy="88" r="21" fill="#f3d2a8"/>
        <circle cx="115" cy="88" r="21" fill="#f3d2a8"/>
        <ellipse cx="100" cy="114" rx="31" ry="23" fill="#f3d2a8"/>
        ${cheeks(110, 70, 130)}
        <circle cx="95" cy="106" r="2.5" fill="${INK}"/><circle cx="105" cy="106" r="2.5" fill="${INK}"/>
        ${eyes({ y: 88, lx: 85, rx: 115 })}
        <g class="m-closed"><path d="M86 118 Q100 130 114 118" fill="none" stroke="${INK}" stroke-width="3" stroke-linecap="round"/></g>
        <g class="m-open"><ellipse cx="100" cy="122" rx="12" ry="9" fill="#6b2c3a"/><ellipse cx="100" cy="126" rx="7" ry="4" fill="#ff7a9a"/></g>`
    };
  },

  elephant() {
    return {
      tail: `<path d="M144 162 Q156 162 160 174" fill="none" stroke="#8d97ad" stroke-width="4" stroke-linecap="round"/><ellipse cx="161" cy="177" rx="4" ry="5" fill="#5f6780"/>`,
      body: `${legs("#a7b1c7")}
             <ellipse cx="100" cy="163" rx="47" ry="30" fill="#a7b1c7" ${LINE}/>`,
      head: `
        <g class="ear-l part"><ellipse cx="44" cy="94" rx="30" ry="36" transform="rotate(-10 44 94)" fill="#a7b1c7" ${LINE}/>
          <ellipse cx="48" cy="96" rx="19" ry="25" transform="rotate(-10 48 96)" fill="#f2b8c6"/></g>
        <g class="ear-r part"><ellipse cx="156" cy="94" rx="30" ry="36" transform="rotate(10 156 94)" fill="#a7b1c7" ${LINE}/>
          <ellipse cx="152" cy="96" rx="19" ry="25" transform="rotate(10 152 96)" fill="#f2b8c6"/></g>
        <circle cx="100" cy="88" r="46" fill="#a7b1c7" ${LINE}/>
        <path d="M96 44 Q100 34 104 44" fill="none" stroke="${INK}" stroke-width="3" stroke-linecap="round"/>
        ${cheeks(104, 66, 134)}
        <ellipse cx="83" cy="120" rx="4" ry="9" transform="rotate(25 83 120)" fill="#fffaf0" ${LINE}/>
        <ellipse cx="117" cy="120" rx="4" ry="9" transform="rotate(-25 117 120)" fill="#fffaf0" ${LINE}/>
        <g class="m-closed"></g>
        <g class="m-open"><ellipse cx="114" cy="124" rx="6" ry="5" fill="#6b2c3a"/></g>
        <g class="trunk part">
          <path d="M100 104 Q96 140 108 152 Q120 160 124 146" fill="none" stroke="${INK}" stroke-width="21" stroke-linecap="round"/>
          <path d="M100 104 Q96 140 108 152 Q120 160 124 146" fill="none" stroke="#a7b1c7" stroke-width="15" stroke-linecap="round"/>
          <path d="M98 122 L106 122 M99 134 L107 133" stroke="#8d97ad" stroke-width="2.5" stroke-linecap="round"/>
        </g>
        ${eyes({ y: 84, lx: 80, rx: 120 })}`
    };
  },

  hen() {
    return {
      tail: `<ellipse cx="146" cy="138" rx="10" ry="20" transform="rotate(25 146 138)" fill="#fffaf0" ${LINE}/>
             <ellipse cx="154" cy="148" rx="9" ry="18" transform="rotate(45 154 148)" fill="#f1e4cf" ${LINE}/>`,
      body: `<path d="M90 186 L88 198 M84 198 L94 198 M110 186 L112 198 M106 198 L116 198" stroke="#ffb703" stroke-width="4" stroke-linecap="round"/>
             <ellipse cx="100" cy="156" rx="46" ry="34" fill="#fffaf0" ${LINE}/>
             <g class="wing part"><ellipse cx="122" cy="158" rx="22" ry="17" transform="rotate(-10 122 158)" fill="#f1e4cf" ${LINE}/></g>`,
      head: `
        <circle cx="88" cy="54" r="9" fill="#ef476f" ${LINE}/>
        <circle cx="100" cy="47" r="11" fill="#ef476f" ${LINE}/>
        <circle cx="112" cy="54" r="9" fill="#ef476f" ${LINE}/>
        <circle cx="100" cy="92" r="41" fill="#fffaf0" ${LINE}/>
        ${cheeks(104, 70, 130)}
        <ellipse cx="100" cy="124" rx="6" ry="9" fill="#ef476f" ${LINE}/>
        ${eyes({ y: 88, lx: 84, rx: 116 })}
        <g class="m-closed"><path d="M89 104 L111 104 L100 117 Z" fill="#ffb703" ${LINE}/></g>
        <g class="m-open"><path d="M89 101 L111 101 L100 109 Z" fill="#ffb703" ${LINE}/>
          <ellipse cx="100" cy="112" rx="6" ry="3" fill="#6b2c3a"/>
          <path d="M92 114 L108 114 L100 121 Z" fill="#ffb703" ${LINE}/></g>`
    };
  }
};

export const CHARACTER_IDS = Object.keys(DRAW);

/** The SVG markup for one animal, or "" for an unknown id. */
export function characterSVG(id) {
  const draw = DRAW[id];
  if (!draw) return "";
  const p = draw();
  return `<svg class="ch ch-${id}" viewBox="0 0 200 200" aria-hidden="true" focusable="false">
  <g class="bob">
    <g class="tail part">${p.tail}</g>
    <g class="body part">${p.body}</g>
    <g class="head part">${p.head}</g>
  </g>
</svg>`;
}

export const STATES = ["is-surprised", "is-talk", "is-happy", "is-eat", "is-no", "is-sleep"];

/**
 * Put a character's holder into a state. With `ms`, it goes back to idle
 * afterwards (unless something else changed the state in the meantime).
 */
export function setState(holder, state, ms) {
  if (!holder) return;
  STATES.forEach((s) => holder.classList.remove(s));
  if (state) {
    void holder.offsetWidth; // restart CSS animations
    holder.classList.add(state);
  }
  if (ms && state) {
    const token = String(Math.random());
    holder.dataset.stateToken = token;
    setTimeout(() => {
      if (holder.dataset.stateToken === token) holder.classList.remove(state);
    }, ms);
  }
}

/** The tap moves, in turn order. Each animal's version is in characters.css. */
export const TAP_MOVES = ["is-tap1", "is-tap2", "is-tap3", "is-tap4"];
/** Longest tap move in ms; the class comes off after this. */
export const TAP_MOVE_MS = 1000;

/**
 * What each animal does on each tap move, in turn order, so repeated taps
 * keep surprising: move 1 is a quick hello, move 2 a sillier one, then a
 * twirl, a happy wiggle or a sleepy yawn. Each animal gets its own mix and
 * order. The names are for tests and for picking the sound; the moves
 * themselves are in characters.css (.is-tapN .ch-<id> ...).
 */
export const TAP_REACTIONS = {
  cow:      ["hop",     "shimmy",      "twirl",  "yawn"],
  dog:      ["hop",     "double-hop",  "twirl",  "wiggle"],
  cat:      ["stretch", "tilt",        "yawn",   "twirl"],
  crow:     ["flap",    "double-hop",  "wiggle", "twirl"],
  parrot:   ["sway",    "double-hop",  "twirl",  "wiggle"],
  monkey:   ["spring",  "shimmy",      "twirl",  "wiggle"],
  elephant: ["trunk-up", "trunk-swing", "wiggle", "yawn"],
  hen:      ["flap",    "peck",        "wiggle", "twirl"]
};

/**
 * The sound each reaction makes, all made in code (sounds.mjs): a soft boop
 * for the quick hello, a giggle for the silly move, a "wheee" for a twirl,
 * a little trill for a happy wiggle and a soft "aah-mm" for a yawn.
 */
const SOUND_OF = { twirl: "whee", wiggle: "trill", yawn: "yawn" };
export function reactionSound(name, moveIndex) {
  return SOUND_OF[name] || (moveIndex === 0 ? "boop" : "giggle");
}

/** Which move a tap gets: tap 1 → is-tap1, tap 2 → is-tap2 ... then round again. */
export function tapMoveFor(tapCount) {
  const n = Math.max(1, Math.floor(Number(tapCount) || 1));
  return TAP_MOVES[(n - 1) % TAP_MOVES.length];
}

/** The animal's reaction to a move: { name, sound }. Unknown ids get the first animal's mix. */
export function tapReaction(id, move) {
  const list = TAP_REACTIONS[id] || TAP_REACTIONS.cow;
  const i = Math.max(0, TAP_MOVES.indexOf(move));
  const name = list[i % list.length];
  return { name, sound: reactionSound(name, i) };
}

/**
 * Play the animal's next tap move straight away. Counts taps on the holder;
 * pass `first` to start the count again (a newly found animal).
 * Returns the class it used.
 */
export function tapMove(holder, { first = false } = {}) {
  if (!holder) return null;
  const count = first ? 1 : (Number(holder.dataset.taps) || 0) + 1;
  holder.dataset.taps = String(count);
  const move = tapMoveFor(count);
  TAP_MOVES.forEach((m) => holder.classList.remove(m));
  void holder.offsetWidth; // restart the CSS animation on every tap
  holder.classList.add(move);
  const token = String(Math.random());
  holder.dataset.tapToken = token;
  setTimeout(() => {
    if (holder.dataset.tapToken === token) holder.classList.remove(move);
  }, TAP_MOVE_MS);
  return move;
}
