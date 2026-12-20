/* Home page: draws the play-area pictures with the same original SVG
   animals, rhyme pictures and dhol the games use. No image files, no emoji. */
import { characterSVG } from "../meadow/js/characters.mjs?v=3";
import { propSVG } from "../rhymes/js/props.mjs?v=1";
import { dholSVG } from "../dhol/js/art.mjs?v=1";
import { diggerSVG } from "../digger/js/art.mjs?v=1";

for (const art of document.querySelectorAll(".play-tile-art[data-digger]")) {
  art.innerHTML = `<span class="tile-digger">${diggerSVG()}</span>`;
}
for (const art of document.querySelectorAll(".play-tile-art[data-friends]")) {
  const friends = (art.dataset.friends || "").split(/\s+/).filter(Boolean);
  const props = (art.dataset.props || "").split(/\s+/).filter(Boolean);
  art.innerHTML =
    friends.map((id) => `<span class="tile-friend">${characterSVG(id)}</span>`).join("") +
    props.map((id) => `<span class="tile-prop">${propSVG(id)}</span>`).join("") +
    (art.dataset.dhol ? `<span class="tile-dhol">${dholSVG()}</span>` : "");
}
