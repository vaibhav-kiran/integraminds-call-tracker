# Decisions

- 2026-12-09 Capacitor 9 requires JDK 21 (not 17 as the spec says); CI and README use JDK 21.
- 2026-12-09 Kotlin plugins live in package `integraminds.screener.plugins` because `in` (app id `in.integraminds.screener`) is a Kotlin keyword.
- 2026-12-09 whisper.cpp pinned to v1.9.6, fetched by `scripts/fetch-whisper.sh` (not vendored) and built with CMake in Release even for debug APKs; ABIs arm64-v8a and x86_64 (emulator).
- 2026-12-09 Spike (desktop, whisper.cpp v1.9.6, ggml-base): Hindi-English clip with `-l auto`/`-l hi` returns mixed Urdu/Latin script; with `-l en` it returns clean English ("My current CTC is 6.6 lakhs and notice period is 30 days."). Default language is therefore English. Base model: ~1 s for 7 s audio on M-series; phone speed to be measured in DEVICE-TEST.md. On-device in-app run still pending a real phone.
- 2026-12-09 Default model `base` (142 MB): tiny mishears numbers, small is slow on mid-range phones.
- 2026-12-09 Default recording mode B (speakerphone) because it works on every phone without setup; Mode B starts the call with `EXTRA_START_CALL_WITH_SPEAKERPHONE` and records the mic in a `microphone` foreground service started before dialing (Android 14 forbids starting it from the background).
- 2026-12-09 The form lives on each evaluation (`form.values`, `form.raw`, `form.edited`); a new call copies the previous evaluation's edited fields so manual edits survive.
- 2026-12-09 Recruiter vs candidate speech: within a marker window, leading segments that end in "?" or repeat the question's words without first-person words are treated as the recruiter.
- 2026-12-09 Fluency = 40% pace (110–160 wpm ideal) + 30% filler rate + 15% long pauses (>2 s) + 15% complete sentences; under 20 words or 10 s of speech is "not measured" and scores 0.
- 2026-12-09 Legacy .doc files are read by extracting printable text runs (no free library parses Word 97 in the browser); .docx uses mammoth.
- 2026-12-09 xlsx comes from the SheetJS CDN tarball (0.20.3) because the npm 0.18.5 build has known vulnerabilities.
- 2026-12-09 Backup exports JSON (all tables + settings) and a ranked CSV; recordings and resume files are not included.
- 2026-12-09 Settings live in localStorage; the Groq key is never overwritten by an imported backup.
- 2026-12-09 A missed follow-up call for an already-scored candidate sets On Hold but keeps the earlier score, form and rank (no new evaluation); first-call misses follow the spec (On Hold, unranked, "Call not connected").
- 2026-12-09 Form merge order per field: recruiter edit > this call's answer > earlier call answer > resume > "Not discussed".
- 2026-12-09 A connected call with no recording found, or a failed transcription, sets On Hold (never left as "Calling").
- 2026-12-09 Whisper segments holding "question? answer" are split at "?" before marker windows are read.
- 2026-12-09 Import asks for confirmation when data exists and never restores the "permission explained" flags, so a fresh install still explains permissions (spec 6.1).
- 2026-12-09 Copy note waits for any in-flight field save and reads the latest evaluation, so a just-typed edit is always in the note.
- 2026-12-09 Mode B recording path is saved on the call before the call-log check, so retrying End call never loses the recording.
- 2026-12-09 Emulator check: the emulator's simulated network drops `+91…` numbers instantly; a 10-digit number connects. Real SIMs accept +91, so numbers stay stored as +91XXXXXXXXXX. Re-check on a real phone (DEVICE-TEST.md).
- 2026-12-09 Spike done in-app on the emulator: whisper.cpp v1.9.6 base, language en, AAC m4a decoded by MediaCodec, ~1 s per 7 s clip, works offline. On-device default stays whisper (no Groq fallback needed).
- 2026-12-09 CI and local builds need Node 24 (Capacitor 9 CLI engine requirement).
- 2026-12-09 Mode B records only calls started from the app. Most Android 10+ phones give normal apps silence once a call is live, so the app ships an accessibility service ("Screening Desk call audio") that reads no screen content; with it enabled Android lets the app keep capturing, and the recorder uses VOICE_RECOGNITION plus a 1 px accessibility overlay while recording. Recording is now 16 kHz mono WAV via AudioRecord; after 3 s of digital silence (or `isClientSilenced`) it switches source (VOICE_RECOGNITION / MIC / CAMCORDER) inside the same file. If 60% or more of the connected time was silent the call is flagged `audioBlocked`, not transcribed, and set On Hold with a hint to enable call audio access. Rejected: Mode A auto-record (records every call on the phone).

