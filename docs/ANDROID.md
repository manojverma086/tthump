# Tap & Roar for Android

The Android app is the same game as toddlerclicks.com, carried inside the
app so it plays with no internet at all.

## How it works

- `android/` is a small Android project (Java, no framework). One screen,
  `MainActivity`, shows the game full screen in a WebView.
- `scripts/build-android-web.mjs` copies the site's own files into the app
  (`android/app/src/main/assets/www/`, ignored by git) before every build. It
  changes only the copies: each page gets a policy that allows the app's own
  files and nothing else, and loads `android/web/app-mode.js` first.
- The pages are served from `https://appassets.androidplatform.net/`, an
  address Android keeps for an app's own files. Nothing goes over the network.
- The app has **no internet permission**. Any request for another address is
  refused, and links never open a browser or another app.
- Android's WebView has no text-to-speech, so `app-mode.js` hands each spoken
  line to `SpeechBridge`, which uses Android's own text-to-speech with voices
  installed on the phone only.
- The microphone permission is asked for only when a grown-up records a
  family voice. Family recordings, the child's name and settings stay on the
  phone and are left out of backups.
- The offline service worker and the website's feedback form are switched off
  inside the app (`app-mode.js`).

## Checks

The "Android app" workflow runs on every pull request:

1. `testDebugUnitTest`, `lintDebug` and `assembleDebug` (the test APK, kept as
   the `tap-roar-test-apk` download for 30 days).
2. The website's browser check on the app's copy of the game
   (`tests/browser/page-check.mjs --root app-www`).
3. `tests/android/app-check.mjs` installs the APK on an Android 14 emulator and
   plays it with real taps: every home tile, a few taps in each play area,
   the back button, sound, the phone voice, and that nothing asks for an
   address outside the app. Its pictures are kept as `app-pictures`.
   A to Z is not played there: starting it stops the CI emulator itself
   (a second sound channel beside the dinos'), with no crash in the app.
   Check A to Z on a real phone, or run the check with `--with-abc`.

`npm test` also runs `tests/android-app.test.mjs` (what goes into the app,
the policy, the manifest and `app-mode.js`).

## Building it yourself

Needs Node 18+, JDK 17 and the Android SDK.

```
cd android
./gradlew assembleDebug
```

The test APK is `android/app/build/outputs/apk/debug/app-debug.apk`. It
installs as "Tap & Roar (test)" (`com.toddlerclicks.taproar.test`), next to
any Play Store copy.

## Installing the test APK on a phone

1. Open the latest "Android app" run on the pull request, scroll to
   Artifacts and download `tap-roar-test-apk` on the phone (or download it on a
   computer and send the file to the phone).
2. Open the zip and tap the `.apk` file inside.
3. If Android asks, allow installing apps from that app (Chrome or Files),
   then tap Install.
4. Open "Tap & Roar (test)".

Each test build is signed with a throwaway key made on the build machine, so
a newer test build may ask you to uninstall the old one first.

## Releasing to Google Play (waits for the owner's yes)

A Play release needs a Play Console account, an upload key kept by the owner
(never in this repo), and an Android App Bundle (`./gradlew bundleRelease`)
signed with that key. None of this is set up yet.
