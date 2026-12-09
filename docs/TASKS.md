# Tasks

## Todo
- **Owner (human)** · Confirm the missed follow-up rule: spec 8.2 says a not-connected call is "always On Hold and unranked"; the app keeps an already-scored candidate's earlier rank (DECISIONS.md). Accept: keep, or tell Core to unrank.

## Doing
(none)

## Blocked
- **Native** · CI build on GitHub. Blocked: no GitHub remote yet. Accept: workflow run produces `screening-desk-apk`.
- **QA** · Run `docs/DEVICE-TEST.md` on one real Android phone, including whisper on-device speed. Blocked: needs a phone and the APK. Accept: every box ticked, notes filled in.

## Done
- **Architect** · Schema, layout, interfaces, DECISIONS.md. Whisper spike on desktop (Hinglish OK with English language). Accept: logged in DECISIONS.md.
- **Core** · Resume parsing, CSV/XLSX mapping, normalisers, marker windows, keyword fallback, scores, ranking, copy note. Accept: `npm test` 21/21.
- **Frontend** · Jobs, Job (Candidates/Ranking/Criteria), Candidate, In-call, Upload, Settings; light and dark. Accept: screenshots at phone width, e2e passes.
- **Native** · Call, Recorder (Mode A folder + Mode B service), Whisper (JNI + decoder + model download), manifest, CI workflow. Accept: code written; compile pending (see Blocked).
- **QA** · Playwright journey with fakes (upload all formats, duplicates, mapping, call, markers, scores, copy note, edits kept, not-connected, ranking, filter, dark mode, export/import). Accept: `npm run e2e` passes.
- **Reviewer** · Batch 1: 2 high, 6 medium, 9 low findings, all fixed (recorder on Android 8–11, JNI UTF-8, merge order, missed follow-ups, Q+A segments, recorder stop race, stuck Calling status, editing during processing).
- **Native** · Local APK build (`./gradlew assembleDebug`). Accept: APK contains plugins, native libs, permissions. Done.
- **Reviewer** · Batch 2: 2 high, 3 medium, 2 low + 2 minor, all fixed.
- **Frontend** · Contrast and tap-target audit; all text pairs ≥ 4.5:1, focus ring ≥ 3:1, tap targets ≥ 44 px.
- **QA** · Edge cases: manual attach, missed follow-up, no markers. `npx playwright test`: 4 tests, stable over 3 repeats.
- **Reviewer** · Batch 3 + Definition of Done audit: 1 medium, 2 low, unused code, all fixed. DoD items left: CI run (no remote), real-phone checklist.
- **Native/QA** · Emulator run (Pixel 7, Android 16, arm64): app opens offline; in-app model download with progress (90 s); `hinglish.m4a` → "My current CTC is 6.6 lakhs and notice period is 30 days." in ~1 s; transcription works in airplane mode; UI call → in-call checklist with Recording on → hang-up auto-detected → 27 s connected, 30 s recording attached → transcribed and scored on the device; 6 s call → Not connected, On Hold.
