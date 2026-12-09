# Handoff log

## 2026-12-09 Architect
- Changed: schema (`src/db.ts`), types (`src/core/types.ts`), plugin interfaces (`src/native/plugins.ts`), folder layout, DECISIONS.md.
- Spike: whisper.cpp v1.9.6 + ggml-base transcribes a Hindi-English clip on desktop when language is English (see DECISIONS.md). In-app run on a phone is still open (Native, Blocked on device).
- Next: Native builds the APK; QA runs DEVICE-TEST.md on a phone.

## 2026-12-09 Core
- Changed: `src/core/parse` (resume rules, column mapping, contact), `src/core/extract` (normalisers, marker windows, keyword fallback, form merge), `src/core/score`, `src/core/rank`, `src/core/note.ts`.
- Verify: `npm test` (19 tests).

## 2026-12-09 Frontend
- Changed: all screens in `src/ui/screens`, components in `src/ui/components`, theme in `src/index.css` (light and dark).
- Verify: `npm run dev`, open at phone width; `npm run e2e`.

## 2026-12-09 Native
- Changed: `CallPlugin`, `RecorderPlugin` + `RecorderService`, `WhisperPlugin` + `AudioDecoder` + JNI bridge, manifest permissions, `app/build.gradle` (CMake, signing), `.github/workflows/apk.yml`, `scripts/fetch-whisper.sh`.
- Verify: CI run produces `screening-desk-apk`; or local `./gradlew assembleDebug`.
- Next: compile check needs an Android SDK (not installed on the dev Mac) or a CI run.

## 2026-12-09 QA
- Changed: `tests/e2e/journey.spec.ts` (full journey with fakes), fixtures in `tests/fixtures`, `docs/DEVICE-TEST.md`.
- Verify: `npm run e2e` passes.

## 2026-12-09 Native (round 2)
- APK builds locally: `./gradlew assembleDebug` → `app-debug.apk` with `libwhisper_jni.so` (arm64-v8a, x86_64), all plugin classes and the section 6.1 permissions.
- Note for this Mac: Java needs `JAVA_TOOL_OPTIONS=-Djava.net.preferIPv4Stack=true` to download Gradle (IPv6 connect timeouts); wrapper network timeout raised to 120 s.
- Fixed review batch 2: findRecording no longer crashes on I/O errors, start timeout stops the service, a second start releases the old recorder, decoder progress throttled and extractor always released, `\r` stripped in JNI.

## 2026-12-09 Frontend (round 2)
- Light `--muted` #5e706a (4.51:1 on soft), focus ring #1f8f82 light / #2bb3a3 dark; five tap targets raised to 44 px (Retry, tag remove, "Use", transcript summary, upload preview row).
- Call button disabled while a call is starting; form fields save on blur only when typed into.

## 2026-12-09 QA (round 2)
- New `tests/e2e/edge-cases.spec.ts`: manual Attach recording, missed follow-up keeps score/rank, no-marker call. `fake:noRecording` switch added to the browser fakes.
- `npx playwright test --repeat-each=3`: 12/12 passed. One earlier failure coincided with a concurrent `npm run build` replacing `dist/` under the preview server.

## 2026-12-09 Native/QA (emulator)
- Verified on Android 16 emulator: in-app model download, offline transcription, dial → in-call screen → auto end on hang-up → call log duration → recording attached → transcription and scores; short call → On Hold.
- Re-run: boot an AVD, `adb install -r android/app/build/outputs/apk/debug/app-debug.apk`, forward `webview_devtools_remote_<pid>` to port 9222 and inspect at chrome://inspect.
- Next: real phone with a SIM (`docs/DEVICE-TEST.md`), especially Mode A recorder folders and Mode B audio quality.
- Manual add: Candidates tab › Add opens a form (name and phone required), same duplicate check as upload.
- The base speech model (ggml-base.bin, 142 MB) now ships inside the APK as an uncompressed asset; `scripts/fetch-model.sh` downloads it and checks its SHA-256 before the Gradle build (CI runs it). whisper.cpp reads it straight from the APK through a custom loader, so the phone never stores a second copy. APK is ~160 MB. Verified on a fresh install in airplane mode: both test clips transcribed with no download. tiny/small still download on demand.
- Call audio fix (user reported silent recordings): accessibility service + source fallback, see DECISIONS. Verified on the emulator: service binds, recorder picks voice_recognition when it is on, WAV records and transcribes through the new direct WAV path. Needs a real phone to confirm the call audio itself is captured.

