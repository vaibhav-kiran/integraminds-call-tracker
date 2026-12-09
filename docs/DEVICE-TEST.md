# Device test checklist (one real Android phone)

Phone model / Android version: ____________  Date: ________  Tester: ________

## Setup
- [ ] APK installs (Install unknown apps allowed for the file manager).
- [ ] App opens offline; fonts look right; dark mode toggle works.
- [ ] Fresh install, airplane mode on: Settings shows the base model as "built in", and a recorded call still transcribes (the model ships inside the APK).

## Jobs and upload
- [ ] Create a job with must-have skills and minimum years.
- [ ] Upload one each: CSV, XLSX, PDF, DOCX (from Downloads or Drive). Preview shows names, phones, emails.
- [ ] Uploading the same CSV again marks every row as a duplicate.

## Calling (Mode B, speakerphone)
- [ ] First Call shows the explanation, then Android asks for phone, call log, microphone and notification permissions.
- [ ] Call goes out from your SIM; the candidate sees your number; speaker turns on.
- [ ] "Recording call on speaker" notification shows during the call.
- [ ] Switch back to the app during the call; tap questions as you ask them.
- [ ] Hang up: the app ends the call by itself (or tap End call), progress shows, then the form fills.
- [ ] The audio player plays the recording; the transcript is readable (English and Hindi-English).

## Calling (Mode A, phone's recorder)
- [ ] Turn on auto call recording in the dialer (see Settings help card for your brand).
- [ ] Settings › Mode A › Choose folder: pick the recorder's folder.
- [ ] After a connected call, the recording is attached automatically.
- [ ] If not found, "Attach recording" lets you pick the file manually and processing starts.

## Outcomes
- [ ] Call a number that does not answer (or hang up under 20 s): status becomes On Hold, comments say "Call not connected", no transcription.
- [ ] Edit a field and set the status by hand, call again: your edits and status stay.
- [ ] Ranking tab orders candidates by overall score; unconnected candidates are last.
- [ ] Copy note and paste into WhatsApp: bold renders, layout matches the spec.

## Backup
- [ ] Settings › Export saves JSON and CSV (path shown). Import the JSON after clearing app data: jobs and candidates return.

Emulator note: the emulator drops +91 numbers; on a real SIM they must connect. Check this first.

Notes on this phone's recorder folder and Mode B quality:
