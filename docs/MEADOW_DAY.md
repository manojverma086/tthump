# Meadow Day

A second game at `/meadow/` for toddlers aged 2 and up, played together with a grown-up. It is the first version from the "Toddler game plan".

## What's in it

- **Peekaboo Meadow:** 5 hiding spots, one animal at a time. Tapping the right spot pops the animal out with its sound and its name. Tapping it again gets its narrator line, like "Gaay kehti hai, moo moo!" / "The cow says moo moo!". After two empty taps, the hiding spot wiggles as a hint.
- **Feed the Friends:** a hungry animal shows the food it wants in a bubble. Tap the food, or drag it roughly towards the animal. A wrong food gets a playful head-shake and the animal names what it wants. There is no buzzer, score or timer on screen.
- **8 everyday animals:** cow, dog, cat, crow, parrot, monkey, elephant, hen, each with a Hindi and an English name and a favourite food.
- **Animated characters:** each animal is an original cartoon drawn in SVG (`meadow/js/characters.mjs`), built from parts so CSS (`meadow/characters.css`) can move them. They breathe, blink, wag and flap while idle, pop up surprised when found, move their mouths while a voice plays, chomp when eating, shake their heads at the wrong food, bounce with a happy squint, and fall asleep at sunset. Each animal blinks on its own rhythm (some double-blink), and has its own first-tap and second-tap move that starts the moment a finger lands and is over within a second: the cow flaps its ears then tilts its head, the dog hops then bounces with a fast wag, the cat stretches then shimmies, the crow and hen flap, the parrot sways then dances, the monkey springs, and the elephant lifts then swings its trunk. Taps take turns between the two moves (`tapMove()` in `characters.mjs`, `is-tap1` and `is-tap2` in `characters.css`). The found animal in Peekaboo, the hungry animal in Feed the Friends and the start-screen friends all react this way. No image files, so they stay sharp and work offline.
- **Language:** Hindi, English, or both (Hindi first).
- **Sunset ending:** play lasts 15 minutes by default (5 to 30). The sky turns golden in the last minute, then the animals go to sleep. If the page is reopened within 30 minutes, it opens on the sleeping meadow. A grown-up can hold the button for 3 seconds to play again.
- **Grown-ups panel:** hold the gear (or "Grown-ups: hold 3 sec") for 3 seconds. Set the child's name, language and play time, and record family voices.
- **Offline:** a service worker caches the game, and it can be added to the home screen.

## Voices

Each spoken line is played from the first source that exists:

1. **A family recording** made in the grown-ups panel. Recordings are stored in the browser's IndexedDB on that phone only. Nothing is uploaded, and the microphone is only on while a grown-up is recording.
2. **A shipped narrator clip** listed in `meadow/audio/narrator/manifest.json`. The manifest maps a line key to a file in the same folder, for example `{"animal:cow:hi": "cow-hi.mp3", "phrase:who:en": "who-en.mp3"}`. Keys are the same as the family recording keys (`recordableKeys()` in `data.mjs`). File names must be plain (letters, digits, `.`, `_`, `-`, ending in mp3, m4a, ogg or wav), so a manifest can never point off the site. It ships empty.
3. **A bundled clip:** the dog, cat, monkey and elephant sounds reuse the Pixabay clips in `sounds/`.
4. **The phone's own narrator** (Web Speech API). `rankVoices()` in `logic.mjs` picks the best voice the phone has: Hindi voices for Hindi (Indian English as a fallback), Indian English first for English, higher-quality "natural/enhanced" engines and gentle voices preferred, and novelty voices never used. It speaks a little slower and brighter than normal (`NARRATOR_RATE`, `NARRATOR_PITCH`). Grown-ups can pick a different voice in the panel and press "Try" to hear it.

### Narrator lines and how they should sound

Each animal has one line of its own (`ANIMAL_SAYS` in `meadow/js/data.mjs`, Devanagari in `scripts/meadow-voice-lines.mjs`):

| Animal | Hindi | English |
| --- | --- | --- |
| Cow | गाय कहती है, मू मू! | The cow says moo moo! |
| Dog | कुत्ता कहता है, भौं भौं! | The dog says woof woof! |
| Cat | बिल्ली कहती है, म्याऊँ म्याऊँ! | The cat says meow meow! |
| Crow | कौआ कहता है, काँव काँव! | The crow says caw caw! |
| Parrot | तोता कहता है, मिट्ठू मिट्ठू! | The parrot says mitthu mitthu! |
| Monkey | बंदर कहता है, ऊ ऊ आ आ! | The monkey says oo oo aa aa! |
| Elephant | हाथी कहता है, पाऊँ! | The elephant says paaoo! |
| Hen | मुर्गी कहती है, कुक कुक कुक! | The hen says cluck cluck! |

They use the "X says Y" pattern on purpose: it is what grown-ups already say to 2-year-olds, every word is one she hears daily, and the sound at the end is an easy place for the child or the grown-up to join in.

Tone and pace for the narrator, whether Bulbul or a family member recording in the grown-ups panel:

- **Warm and smiling,** like Mama reading a picture book on the bed, not a TV presenter. Soft, never loud or excited.
- **Slow:** about pace 0.8 for Bulbul (the script's default is 0.82). Clear, separate words.
- **A small pause before the sound** ("Gaay kehti hai, ... moo moo!"), then say the sound playfully, a little higher and longer.
- **Short:** each line is under 2 seconds. Nothing asks the child a question she has to answer, and nothing needs reading.
- **Playtest check:** read each line aloud to Kashvi while the animal is on screen. It works if she looks at the animal.

### Making the narrator clips with Sarvam Bulbul

`scripts/make-meadow-voices.mjs` records every narrator line with Sarvam's Bulbul v3 voices (Hindi: `roopa`, English: `ritu`, pace 0.82) and writes the clips and `manifest.json` into `meadow/audio/narrator/`. It uses `lib/sarvam-tts.mjs`, brought over from the `cursor/stories-locale-family-voices` branch.

```bash
cp .env.example .env                    # add SARVAM_API_KEY from dashboard.sarvam.ai
npm run meadow-voices -- --dry-run      # list the 66 lines, nothing is sent
npm run meadow-voices                   # make the clips (skips ones that exist)
git add meadow/audio/narrator && git commit -m "Meadow Day: Bulbul narrator clips"
```

- Run it on your own computer. The key is read from `.env` (gitignored) or the environment, and never goes into the site.
- Hindi lines are sent in Devanagari so they sound natural. The lines are in `scripts/meadow-voice-lines.mjs`.
- Lines with the child's name ("Shabaash {name}!") are recorded without the name, and the game only uses those clips when no name is set, so the name is still spoken by the phone. A child's name is never sent to Sarvam.
- Animal calls are only recorded for the cow, crow, parrot and hen; the other four keep their real recorded sounds.
- Change the voice or pace with `SARVAM_SPEAKER_HI`, `SARVAM_SPEAKER_EN` and `SARVAM_PACE` in `.env`, then run again with `--force`.

Narrator clips should be a consenting adult's voice, recorded or generated with a service you have rights to use. Never record or upload a child's voice for this, and do not use film songs or clone anyone's voice without permission. To add the missing animal sounds (cow, crow, parrot, hen), add files you recorded or licensed and point `sound` in `meadow/js/data.mjs` at them.

## Sounds

Besides the voices, every animal has two sounds of its own, made in code in `meadow/js/sounds.mjs` and played with the Web Audio API:

- **A soft tap sound:** one short, rounded "boop" that glides up, pitched for the animal (elephant and cow low, birds and cat high). It plays on the first tap of a move.
- **A giggle:** five quick, soft "hee" notes that step down and fade, like a happy toddler laugh. It plays on the second tap, and the narrator waits for it to finish.

Licence record: these sounds were written for this game as code. No recordings or downloaded files are used, so there is no outside licence to track. The rustle and munch effects in `app.mjs` are made the same way.

Tests keep them gentle: only sine or triangle waves, peak loudness at most 0.16 (quieter than the voices), a fade-in on every note so nothing clicks, pitches between 150 and 1600 Hz, taps under a quarter second and giggles under half a second. Mute silences them like everything else.

## Privacy

The meadow page has no analytics, no web fonts and no third-party scripts. The test `tests/meadow.test.mjs` checks this.

## Files

- `meadow/index.html`, `meadow/meadow.css`: the page
- `meadow/js/characters.mjs`, `meadow/characters.css`: the animated animals
- `meadow/audio/narrator/`: optional shipped narrator clips and their manifest
- `meadow/js/data.mjs`: animals, foods, hiding spots, phrases
- `meadow/js/logic.mjs`: game rules (tested under Node)
- `meadow/js/voice-store.mjs`: on-device recording and storage
- `meadow/js/app.mjs`: the page logic
- `meadow/sw.js`, `meadow/manifest.webmanifest`, icons: offline and install

Bump `CACHE` in `meadow/sw.js` and the `?v=` numbers in `meadow/index.html` and in `app.mjs`'s imports after changing the game, so phones pick up the new version. A test checks that `sw.js` precaches the same versions the page asks for.
