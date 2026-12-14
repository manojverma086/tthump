# Meadow Day

A second game at `/meadow/` for toddlers aged 2 and up, played together with a grown-up. It is the first version from the "Toddler game plan".

## What's in it

- **Peekaboo Meadow:** 5 hiding spots, one animal at a time. Tapping the right spot pops the animal out with its sound and its name. After two empty taps, the hiding spot wiggles as a hint.
- **Feed the Friends:** a hungry animal shows the food it wants in a bubble. Tap the food, or drag it roughly towards the animal. A wrong food gets a playful head-shake and the animal names what it wants. There is no buzzer, score or timer on screen.
- **8 everyday animals:** cow, dog, cat, crow, parrot, monkey, elephant, hen, each with a Hindi and an English name and a favourite food.
- **Language:** Hindi, English, or both (Hindi first).
- **Sunset ending:** play lasts 15 minutes by default (5 to 30). The sky turns golden in the last minute, then the animals go to sleep. If the page is reopened within 30 minutes, it opens on the sleeping meadow. A grown-up can hold the button for 3 seconds to play again.
- **Grown-ups panel:** hold the gear (or "Grown-ups: hold 3 sec") for 3 seconds. Set the child's name, language and play time, and record family voices.
- **Offline:** a service worker caches the game, and it can be added to the home screen.

## Voices

Each spoken line is played from the first source that exists:

1. **A family recording** made in the grown-ups panel. Recordings are stored in the browser's IndexedDB on that phone only. Nothing is uploaded, and the microphone is only on while a grown-up is recording.
2. **A bundled clip:** the dog, cat, monkey and elephant sounds reuse the Pixabay clips in `sounds/`.
3. **The phone's own narrator** (Web Speech API), using a Hindi voice when the phone has one.

To ship proper narrator clips or the missing animal sounds (cow, crow, parrot, hen) later, add files you recorded or licensed and point `sound` in `meadow/js/data.mjs` at them. Do not use film songs or voice cloning.

## Privacy

The meadow page has no analytics, no web fonts and no third-party scripts. The test `tests/meadow.test.mjs` checks this.

## Files

- `meadow/index.html`, `meadow/meadow.css`: the page
- `meadow/js/data.mjs`: animals, foods, hiding spots, phrases
- `meadow/js/logic.mjs`: game rules (tested under Node)
- `meadow/js/voice-store.mjs`: on-device recording and storage
- `meadow/js/app.mjs`: the page logic
- `meadow/sw.js`, `meadow/manifest.webmanifest`, icons: offline and install

Bump `CACHE` in `meadow/sw.js` and the `?v=` numbers in `meadow/index.html` after changing the game, so phones pick up the new version.
