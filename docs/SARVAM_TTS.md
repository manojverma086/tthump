# Sarvam Bulbul TTS (Friendly Voice)

Bedtime stories use **Sarvam Bulbul v3** when this proxy is running. The API key stays on your machine — never in the browser. Family-voice cloning is unchanged (see [VOICE_API.md](./VOICE_API.md)).

Rhymes still play prerecorded MP3s. If the proxy is down, Friendly Voice falls back to browser TTS.

## One-time setup

1. Create an API key at [dashboard.sarvam.ai](https://dashboard.sarvam.ai).
2. In this repo:

```bash
cp .env.example .env
```

3. Put the key in `.env`:

```
SARVAM_API_KEY=your_key_here
```

## Run locally

```bash
# Terminal 1 — TTS proxy (port 8788)
npm run tts

# Terminal 2 — static site
python3 -m http.server 8765
```

Open `http://127.0.0.1:8765`. On localhost the app looks for `http://127.0.0.1:8788` automatically.

Full bedtime stories are still behind `STORIES_ENABLED` in `script.js`. Set that to `true` once you have the proxy running and want to hear narration.

To point at another host:

```js
localStorage.setItem("tapRoarSarvamTts", "http://127.0.0.1:8788");
```

## Voices

| Locale | Sarvam language | Speaker | Pace |
| --- | --- | --- | --- |
| Hindi | `hi-IN` | `roopa` | 0.82 |
| English | `en-IN` | `ritu` | 0.82 |

Override in `.env`:

```
SARVAM_SPEAKER_HI=tanya
SARVAM_SPEAKER_EN=ritu
SARVAM_PACE=0.82
```

Speakers must be lowercase Bulbul v3 ids (`roopa`, `ritu`, `tanya`, `shruti`, …).

## Notes

- Auth header is `api-subscription-key` (not Bearer).
- REST limit is 2,500 characters per request; the proxy splits longer lines.
- Generated audio is cached in `.cache/sarvam-tts/` (gitignored).
- Spanish / other catalog locales are not on Sarvam — those keep browser TTS.
