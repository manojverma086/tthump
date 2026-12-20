# Meadow Day

A second game at `/meadow/` for toddlers aged 2 and up, played together with a grown-up. It is the first version from the "Toddler game plan".

## What's in it

- **Peekaboo Meadow:** 5 hiding spots, one animal at a time. Tapping the right spot pops the animal out with its sound and its name. Tapping it again gets its narrator line, like "Gaay kehti hai, moo moo!" / "The cow says moo moo!". After two empty taps, the hiding spot wiggles as a hint.
- **Hide and seek (Dec 20, 2026):** the first round of every visit, and every third round after it, is hide and seek (`meadow/js/hideseek.mjs`). The narrator names the friend who is hiding ("गाय कहाँ छुपी है?" / "Where is the cow hiding?") instead of "Who is hiding?", and the back end of its picture, where its tail is (its head stays hidden), peeks out just past the edge of its hiding place and wags now and then, so even the youngest can find it. It peeks out on the right, or on the left where the right has no room on screen, and a tap on the tail counts as a tap on its own hiding place, even over the gap. An unfound hide and seek friend stays hidden while the child feeds the friends, and the quiet-time nudge and the grown-up's line name it too; a visitor walking in doesn't cover that line. The grown-up's line says so: "पूँछ दिख रही है! पूछो: "गाय कहाँ छुपी है?"" / "A tail is peeking out! Ask: "Where's the cow?"". A tap on the right place pops the friend out with a giggle and "धप्पा!" / "Peekaboo, found you!", then its usual hello. Other places only rustle, as in every round. The first round's friend and place are never the same as last visit's (kept in `localStorage` as `meadowDay.hideSeek`, on the phone only), so Meadow Day starts a little differently each time. The new lines use the phone's voice until Bulbul clips are made for them.
- **Silly surprises:** now and then a found friend in Peekaboo does something silly after its hello: it sneezes ("aa... aa... chhoo!", and a leaf flies off), gets the hiccups (three little hops), has a sun hat drop onto its head with a soft "boing", or a second friend pops out of the same hiding place to say hi. They never come on the first two finds, never closer than 3 finds apart, always within 5, and never the same one twice in a row (`surpriseFor()` in `logic.mjs`). Each has a line for the grown-up ("Say \"Aaa-choo!\" together"). All drawn in CSS and made in code, quieter than a tap, and the friend stays for the whole surprise.
- **Bubbles:** a bubble wand lies in the grass at the bottom left. A tap blows five soft bubbles that drift up across the meadow, and the friend on screen looks up at them. A tap on a bubble pops it with a little "plip" (each pop a step of a small tune), and every third pop becomes a butterfly. Bubbles are big (48 to 76 px, with a wider catch area) and slow (5 to 8 seconds), never more than 12 on screen, and the ones nobody pops float away (`bubbleBatch()` in `logic.mjs`).
- **Rain and rainbow:** three quick taps on a cloud (within 5 seconds) make it stop, turn grey and rain gently for 4 seconds, with a soft pitter-patter. The narrator says "Here comes the rain!" ("Baarish aayi!"), the parent line invites everyone to make rain sounds, the friend on screen wiggles, and up to three flowers pop up in the grass. When the rain stops a rainbow arches over the meadow with a rising tune ("Look, a rainbow!" / "Dekho, indradhanush!") and fades after 5 seconds. A cloud can rain again only after a 12 second rest, and the grass keeps at most 9 rain flowers (`rainDue()` and `rainFlowers()` in `logic.mjs`).
- **Copy me moves:** now and then, after a find, the friend asks everyone to copy its big move: "Stomp like the elephant!" / "Haathi ki tarah dhamm dhamm!", "Jump like the monkey!", "Flap your wings like the parrot!" and so on, one move per animal. The grown-up gets a line to join in, the friend keeps doing its move for about 4.5 seconds while everyone copies, then it cheers ("Well done!"). The game never checks or judges whether the child did it. It never comes on the first find or together with a silly surprise, and comes every 4 to 6 finds (`copyDue()` in `logic.mjs`). The 8 invitations are new narrator lines in both languages, and a family can record their own in the grown-ups panel.
- **A fuller screen (Dec 17, 2026):** the hiding places (mango tree, haystack, house, sunflower, bush) are drawn in SVG in the animals' ink-outline style (`meadow/js/scenery.mjs`). A found friend springs up out of its hiding place into the open sky, much bigger (up to 240 px), standing on top of the scenery and below the grown-up's line, kept on screen at the sides (`friendLift()` in `logic.mjs`). Bubbles each get their own colour (`BUBBLE_HUES`). The top of the sky has a smiling sun, a kite that sways and loops with a soft "wheee" when tapped (`kiteNotes()` in `sounds.mjs`), and a few birds that glide past now and then (just to look at).
- **Help for grown-ups (Dec 17, 2026):** Hindi tips show in Devanagari, with the same words in English letters small underneath. The play-together card and the language choice show on every start, not only the first visit, and follow the language picked. If nobody has made rain after 30 seconds of play, one cloud bounces with a pointing hand and the grown-up's line says "Tap a cloud 3 times: rain!" (once more 2 minutes later, then never; `cloudHintDue()` in `logic.mjs`). The grown-ups panel opens with a big "Record your voice" button for the 6 lines a child hears most; the full list of lines is folded away under it.
- **Feed the Friends:** a hungry animal shows the food it wants in a bubble. Tap the food, or drag it roughly towards the animal. A wrong food gets a playful head-shake and the animal names what it wants. There is no buzzer, score or timer on screen.
- **8 everyday animals:** cow, dog, cat, crow, parrot, monkey, elephant, hen, each with a Hindi and an English name and a favourite food.
- **Animated characters:** each animal is an original cartoon drawn in SVG (`meadow/js/characters.mjs`), built from parts so CSS (`meadow/characters.css`) can move them. They breathe, blink, wag and flap while idle, pop up surprised when found, move their mouths while a voice plays, chomp when eating, shake their heads at the wrong food, bounce with a happy squint, and fall asleep at sunset. Each animal blinks on its own rhythm (some double-blink), and has its own first-tap and second-tap move that starts the moment a finger lands and is over within a second: the cow flaps its ears then tilts its head, the dog hops then bounces with a fast wag, the cat stretches then shimmies, the crow and hen flap, the parrot sways then dances, the monkey springs, and the elephant lifts then swings its trunk. Taps take turns between the two moves (`tapMove()` in `characters.mjs`, `is-tap1` and `is-tap2` in `characters.css`). The found animal in Peekaboo, the hungry animal in Feed the Friends and the start-screen friends all react this way. No image files, so they stay sharp and work offline.
- **Language:** Hindi, English, or both (Hindi first).
- **Sunset ending:** play lasts 15 minutes by default (5 to 30). The sky turns golden in the last minute, then the animals go to sleep. If the page is reopened within 30 minutes, it opens on the sleeping meadow. A grown-up can double tap the button to play again.
- **Grown-ups panel:** double tap the gear (or "Grown-ups: double tap"). Set the child's name, language and play time, and record family voices.
- **Offline:** a service worker caches the game, and it can be added to the home screen.

## Voices

Each spoken line is played from the first source that exists. (An animal's own call, its moo or woof, is not a spoken line: see "Animal voices and moods" below.)

1. **A family recording** made in the grown-ups panel. Recordings are stored in the browser's IndexedDB on that phone only. Nothing is uploaded, and the microphone is only on while a grown-up is recording.
2. **A shipped narrator clip** listed in `meadow/audio/narrator/manifest.json`. The manifest maps a line key to a file in the same folder, for example `{"animal:cow:hi": "cow-hi.mp3", "phrase:who:en": "who-en.mp3"}`. Keys are the same as the family recording keys (`recordableKeys()` in `data.mjs`). File names must be plain (letters, digits, `.`, `_`, `-`, ending in mp3, m4a, ogg or wav), so a manifest can never point off the site. It ships empty.
3. **The phone's own narrator** (Web Speech API). `rankVoices()` in `logic.mjs` picks the best voice the phone has: Hindi voices for Hindi (Indian English as a fallback), Indian English first for English, higher-quality "natural/enhanced" engines and gentle voices preferred, and novelty voices never used. It speaks a little slower and brighter than normal (`NARRATOR_RATE`, `NARRATOR_PITCH`). Grown-ups can pick a different voice in the panel and press "Try" to hear it.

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
npm run meadow-voices -- --dry-run      # list the 84 lines, nothing is sent
npm run meadow-voices                   # make the clips (skips ones that exist)
git add meadow/audio/narrator && git commit -m "Meadow Day: Bulbul narrator clips"
```

- Run it on your own computer. The key is read from `.env` (gitignored) or the environment, and never goes into the site.
- Hindi lines are sent in Devanagari so they sound natural. The lines are in `scripts/meadow-voice-lines.mjs`.
- Lines with the child's name ("Shabaash {name}!") are recorded without the name, and the game only uses those clips when no name is set, so the name is still spoken by the phone. A child's name is never sent to Sarvam.
- Animal calls (moo, woof...) are not narrator lines and are never recorded by the narrator: each animal makes its own sound (see below).
- Change the voice or pace with `SARVAM_SPEAKER_HI`, `SARVAM_SPEAKER_EN` and `SARVAM_PACE` in `.env`, then run again with `--force`.

Narrator clips should be a consenting adult's voice, recorded or generated with a service you have rights to use. Never record or upload a child's voice for this, and do not use film songs or clone anyone's voice without permission. To give an animal a real recorded call, add a file you recorded or licensed, point `sound` in `meadow/js/data.mjs` at it, add it to `meadow/sw.js`, and write its source and licence in the table below.

## Sounds

Besides the voices, every animal has two sounds of its own, made in code in `meadow/js/sounds.mjs` and played with the Web Audio API:

- **A soft tap sound:** one short, rounded "boop" that glides up, pitched for the animal (elephant and cow low, birds and cat high). It plays on the first tap of a move.
- **A giggle:** five quick, soft "hee" notes that step down and fade, like a happy toddler laugh. It plays on the second tap, and the narrator waits for it to finish.

## Animal voices and moods

Every animal has its own call: a moo, a bhow bhow, a meow, a kaa kaa, a mitthu whistle, oo oo aa aa, a soft trumpet and a kuk kuk. It is played from the first source that exists:

1. **A family recording** of the call ("Animal sounds" in the grown-ups panel).
2. **A bundled clip** (`sound` in `data.mjs`): real recordings for every animal. The cow, crow, parrot and hen use public-domain clips in `meadow/audio/animals/`; the dog, cat, monkey and elephant use clips in `sounds/`.
3. **A call made in code** (`ANIMAL_CALLS` in `meadow/js/sounds.mjs`), for every animal, used if its clip can't load. Each call is a few shaped tones: a pitch path, a soft low-pass filter that makes the vowel ("m-oo", "mee-ow"), and sometimes a small wobble or a breath.

The narrator and the phone's voice never say an animal's call.

The call plays in three moods:

| Mood | When | How it sounds |
| --- | --- | --- |
| hello | the animal arrives to be fed, or is found in Peekaboo | its plain call |
| happy | it gets the food it likes, after the munch, with a dance and then a giggle | a little higher and quicker, lifting at the end |
| notThis | it is offered another food, with a head shake; then the narrator names the food it wants | only the first part, slower, a little lower and quieter, ending on a small lift like "hmm?" |

A recording (family or bundled) is played in the same moods by speed: happy at 1.1x, "not this one" at 0.88x and softer, each faded out if it runs long. Tests keep every call under 1.4 seconds, rounded off (a sawtooth only behind a low-pass filter at or below 2600 Hz), never louder than a voice, and "not this one" always ends on a lift, never on a sad fall.

### Sound sources and licences

| Sound | Source | Licence |
| --- | --- | --- |
| Calls made in code (all 8 animals), taps, giggles, rustle, munch | Written for this game in `meadow/js/sounds.mjs` and `meadow/js/app.mjs` | Our own; no outside licence |
| `meadow/audio/animals/cow.mp3` | [Cow Moos #1](https://bigsoundbank.com/cow-moos-s0546.html) by Joseph Sardin, BigSoundBank no. 546: the third of five moos (6.2 to 7.9 s) | CC0 (public domain) |
| `meadow/audio/animals/crow.mp3` | [Carrion Crow #3](https://bigsoundbank.com/carrion-crow-3-s3463.html), BigSoundBank no. 3463: the second and third caws (0.62 to 1.95 s), softened above 6 kHz | CC0 (public domain) |
| `meadow/audio/animals/parrot.mp3` | [Cockatiel parakeet #2](https://bigsoundbank.com/cockatiel-parakeet-2-s2770.html) by Joseph Sardin, BigSoundBank no. 2770: the whole soft call (0.10 to 1.22 s); a cockatiel is a small parrot | CC0 (public domain) |
| `meadow/audio/animals/hen.mp3` | [Hens worried](https://bigsoundbank.com/hens-worried-s1039.html) by Joseph Sardin, BigSoundBank no. 1039: four soft clucks (1.0 to 2.6 s) | CC0 (public domain) |
| `sounds/d-dog.mp3`, `c-cat.mp3`, `m-monkey.mp3`, `e-elephant.mp3` | Pixabay (the A to Z board's old clips); the exact Pixabay pages were not recorded | Pixabay Content License (as stated; not re-checked) |
| A to Z board: calls for 22 letters | Written for this game in `js/abc/sounds.mjs`, plus Meadow Day's own code-made calls for dog, cat, monkey and elephant | Our own; no outside licence |
| A to Z board: cow, hen and parrot | The same three BigSoundBank clips above | CC0 (public domain) |

BigSoundBank's licence page says its "Free and Royalty Free" sounds are CC0: no credit is required, and they may be copied, changed and used commercially. We credit them here anyway. Each clip was cut to one short call, faded in and out so it never clicks, low-cut at 80 Hz, set to the same loudness (about -17 dBFS while sounding, peaks under -1 dBFS) and saved as 96 kbps mono MP3. The game also evens out loudness when a clip plays.

The A to Z board no longer plays any Pixabay clip; its other 22 old clips were removed. Before a paid release, replace the four Pixabay clips that Meadow Day still uses with recordings whose source page and licence are written here.

Licence record for the taps and giggles: these sounds were written for this game as code. No recordings or downloaded files are used, so there is no outside licence to track. The rustle and munch effects in `app.mjs` are made the same way.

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
