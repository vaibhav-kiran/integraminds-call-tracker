# Screening Desk

Android app for Integraminds recruiters: upload candidates, call from your own SIM, record, transcribe on the phone, fill the screening form, score and rank. No paid services, no server. Spec: `Integraminds-Screening-App-Build-Spec.md`.

## Get the APK
Push to `main` (or run the **APK** workflow by hand). Download `screening-desk-apk` from the run's artifacts. The APK (~160 MB) includes the offline speech model, so nothing else needs downloading. For a local build run `./scripts/fetch-whisper.sh && ./scripts/fetch-model.sh` first. Tags `v*` also attach the APK to a GitHub Release. Add `KEYSTORE_BASE64`, `KEYSTORE_PASSWORD`, `KEY_ALIAS`, `KEY_PASSWORD` secrets to also get a signed release APK.

## Build locally
Needs Node 24+, JDK 21 and the Android SDK (with NDK and CMake; Android Studio installs them).
```sh
npm ci
npm test && npm run e2e         # unit + browser journey with fake call/transcript
npm run build && npx cap sync android
./scripts/fetch-whisper.sh      # whisper.cpp v1.9.6 source
cd android && ./gradlew assembleDebug
# APK: android/app/build/outputs/apk/debug/app-debug.apk
```
`npm run dev` runs the UI in a browser with a fake call, recorder and transcriber.

## Install on a phone
Copy the APK to the phone, open it from the file manager, and allow **Install unknown apps** for the file manager when asked.
