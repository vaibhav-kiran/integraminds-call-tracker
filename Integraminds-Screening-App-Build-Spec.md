# Integraminds Screening Desk: Build Spec (Android APK, no paid APIs)

> Give this file to Claude Code. Read it fully, then run the **Agent Loop** (section 10) until every item in the **Definition of Done** (section 11) passes. Keep the code small and readable. Do not add features that are not listed here.

## 1. What we are building

An Android app (installed as an APK) for Integraminds recruiters to screen candidates, trainers first and any role later, by phone.

1. Create a **Job**: title, domain tag, job description, and simple criteria (must-have skills, minimum experience).
2. **Upload** candidates: CSV, Excel, PDF, DOC/DOCX resumes.
3. Each candidate gets a **profile page** with a description and a big **Call** button.
4. Press Call: the phone dials from **your own SIM and number**, the call is **recorded**, **transcribed on the phone**, and the **screening form is filled**.
5. The app **scores** fluency and job fit, suggests a **status**, and **ranks** candidates within the job.
6. One tap copies the finished note in our standard format (section 7).

**Hard rules**
- **No paid services.** No Claude/OpenAI API, no Twilio, no server, no subscription.
- **Everything runs on the phone.** Data stays on the device. No backend, no login.
- **No Vercel** is needed. The app is built to an APK by GitHub Actions (free) or locally.

## 2. Stack

| Need | Choice |
|---|---|
| App shell | **Capacitor** (Android) wrapping a React + TypeScript + Vite web UI |
| UI | Tailwind + shadcn/ui, fonts Sora and Poppins bundled locally (works offline) |
| Storage | Dexie (IndexedDB) for data; Capacitor Filesystem for resumes and audio |
| File parsing | `papaparse` (CSV), `xlsx` (Excel), `pdfjs-dist` (PDF), `mammoth` (DOCX) |
| Dialing | Native Kotlin plugin: `ACTION_CALL` from the phone's SIM |
| Call result | Same plugin reads Android **Call Log** for outcome and duration |
| Recording | Two modes, section 6.2 |
| Transcription | **whisper.cpp on-device** via a small Kotlin plugin (reuse the `whisper.android` example module). Optional fallback: Groq free-tier Whisper key in Settings |
| Extraction and scoring | **Rules and keyword matching**, no LLM (sections 7 and 8) |
| Tests | Vitest (logic), Playwright (UI with fake call and fake transcript) |
| Build | GitHub Actions workflow that outputs a downloadable APK |

## 3. Design: match integraminds.in

Look at the live site once with a browser and sample exact values; the ones below were measured. Design mobile-first.

- **Mood:** calm, clean, lots of white space, soft rounded shapes.
- **Background:** very light green-grey (about `#F4F6F3`). White cards with a thin border and a soft shadow.
- **Ink:** deep green-black `#0C1F1B` for text and primary buttons; muted text about `#6A7D77`.
- **Accent:** soft green-to-teal gradient from the logo and hero orb. Use sparingly: logo, score rings.
- **Type:** headings **Sora** (600, tight), body **Poppins**. Small eyebrow label above section titles. Numbered sections (01, 02, 03) where helpful.
- **Buttons:** pill-shaped. Primary is solid ink with white text. Secondary is outlined.
- **Header:** logo left, round icon buttons right, light/dark toggle.
- **Status chips (soft colors):** Shortlisted green, On Hold amber, Not Shortlisted red-grey, New neutral, Calling blue with pulse.
- Accessible: visible focus, labels, 4.5:1 contrast, tap targets at least 44px.

## 4. Screens

1. **Jobs** (home): job cards with candidate counts and status counts. "New job".
2. **Job page**, tabs:
   - **Candidates:** list with name, location, experience, status chip, score, rank. Filter by status. Upload button.
   - **Ranking:** candidates ordered by overall score, with the three score parts.
   - **Criteria:** job description, must-have skills (tags), nice-to-have skills, minimum years of experience.
3. **Candidate page:**
   - Header: name, tap-to-call number, email, status dropdown.
   - **Description:** short summary built from the resume (section 8.1).
   - **Screening form** (section 7), every field editable.
   - **Call result:** audio player, transcript, three scores with a one-line reason each.
   - **Sticky bottom bar:** big **Call** button, plus **Copy note**.
4. **In-call screen:** timer, the screening questions as a tappable checklist (section 6.3), a notes box, End call.
5. **Upload dialog:** pick one or many files, preview what was parsed, confirm. Duplicate check on phone and email.
6. **Settings:** recording mode and folder, transcription model size (tiny, base, small) and language (auto, English, Hindi), question list editor, backup and restore.

## 5. Data model (Dexie tables)

```
jobs        id, title, domainTag, description, mustHave[], niceToHave[], minYears
candidates  id, jobId, name, phone, email, resumeFile, resumeText, profile{}, summary,
            status (new|calling|shortlisted|on_hold|not_shortlisted), statusLocked
calls       id, candidateId, startedAt, connectedAt, durationS,
            outcome (connected|not_connected), recordingFile, markers[], transcript{segments[]}
evaluations id, callId, form{}, fluency, jdAlignment, completeness, overall,
            rankInJob, suggestedStatus, reasons{}
```

`statusLocked` becomes true when the recruiter changes the status by hand. Automatic runs never overwrite a locked status or an edited field.

## 6. Calling and recording

### 6.1 Dial and outcome
- Permissions: `CALL_PHONE`, `READ_CALL_LOG`, `READ_PHONE_STATE`, `RECORD_AUDIO`, `POST_NOTIFICATIONS`. Ask only when first needed, with a plain explanation.
- Call button starts the call from the phone's own SIM. The call shows the recruiter's real number.
- When the call ends, read the latest outgoing Call Log entry for that number. Duration 0, or under 20 seconds, means **not connected**: set the candidate to **On Hold**, add the note "Call not connected", skip transcription.

### 6.2 Recording (Android blocks apps from recording call audio, so there are two modes)
- **Mode A, phone's own recorder (best quality).** The user turns on call recording in the phone's dialer once. In Settings the user picks the recorder's folder once (Android folder picker). After a connected call, the app finds the newest audio file created during the call and attaches it. Settings includes a short help card: where to find call recording on Google Phone, Samsung, Xiaomi, Oppo, Vivo and OnePlus.
- **Mode B, speakerphone (works on every phone).** The app turns on speaker and records the microphone with a foreground service while the call runs. Quality is lower and some phones restrict it. The in-call screen shows a "Recording on" indicator.
- If no file is found after a call, show "Attach recording" so the user can pick one manually.

### 6.3 Question markers
The in-call screen lists the screening questions (editable in Settings), one per form field: current organisation, total and relevant experience, qualification, current location, current and expected CTC, preferred location, notice period, work mode, WFO flexibility, reason for change. The recruiter **taps a question when asking it**. The app stores the time of each tap. This lets the app know which part of the transcript answers which field, and separates the candidate's speech from the recruiter's. This is what makes extraction work without an LLM.

## 7. Screening form and output format

Fields (all editable). Resume data prefills what it can; the call fills the rest.

```
*Candidate - {JOB DOMAIN TAG}*

*Name:*
*Contact Number:*
*Email ID:*
*Current Organization:*
*Total Experience:*
*Relevant Experience:*
*Qualification:*
*Current Location:*
*Current CTC:*
*Expected CTC:*
*Preferred Location:*
*Notice Period:*
*Work Mode:*
*Work Mode Flexibility (WFO):*
*Screening Comments:*
*Reason for Change:*
*Current Status:*   {PHONE SCREENED - SHORTLISTED | PHONE SCREENED - ON HOLD | PHONE SCREENED - NOT SHORTLISTED}
```

"Copy note" outputs exactly this text with `*bold*` markers, ready for WhatsApp, Slack and email.

**Field filling rules (no LLM)**
- Each question tap marks a window in the transcript. The text in that window is the raw answer.
- A small **normaliser** per field cleans it with regex and keyword lists: CTC (lakh, LPA, "k per month", numbers), notice period (immediate, 15 days, 1 month, serving, dates), experience (years and months), work mode (WFO, WFH, hybrid, contract, full-time, freelance), location (match against a bundled list of Indian cities), reason for change (first one or two sentences).
- If nothing usable is found, write `Not discussed`. **Never guess.** Keep the raw answer visible beside the field so the recruiter can fix it in one tap.
- **Screening Comments** are built from templates chosen by score band, for example: "Good fluency, confident delivery, strong domain match." The recruiter can edit.
- Without markers (the user forgot to tap), fall back to keyword rules over the full transcript.

## 8. Understanding resumes and scoring (no LLM)

### 8.1 Resume parsing
- CSV and Excel: map columns to fields by header name; show a mapping step only when headers are not recognised.
- PDF and DOCX: extract text, then rules: email and phone regex, section headings (Experience, Education, Skills, Certifications), experience years from date ranges, latest organisation from the first experience entry, qualification keywords (B.Com, M.A., MBA, B.Tech and similar).
- **Description:** a template sentence built from parsed facts, for example "7 years training students. Currently freelance communication trainer in Ahmedabad. M.A., B.Com Hons. Certified in Soft Skills and Train The Trainer." Always editable.

### 8.2 Scores (0 to 10, each with a one-line reason)

| Score | How it is calculated |
|---|---|
| **Fluency** | From transcript timing of the candidate's answers: words per minute (best around 110 to 160), filler-word rate (um, uh, like, you know, matlab, basically), long pauses, and sentence completeness. Reason text quotes the measured numbers |
| **JD alignment** | Share of must-have skills found in resume plus answers (weight 70%), nice-to-have skills (15%), and experience against the job's minimum years (15%). Reason lists matched and missing skills |
| **Completeness** | Share of the required questions that received a usable answer |

`overall = 0.45 × fluency + 0.45 × jdAlignment + 0.10 × completeness`

**Suggested status:** overall 7.5 or above is Shortlisted, 5.0 to 7.4 is On Hold, below 5.0 is Not Shortlisted. A call that did not connect is always On Hold and unranked. The thresholds live in one config object so they are easy to change.

**Rank** is by overall score within the job, highest first. Unranked candidates are listed last.

## 9. Project layout and build

```
/src
  /ui            screens and small components
  /core          parse/, extract/, score/, rank/ (pure TypeScript, fully unit tested)
  /native        thin TS wrappers around the Android plugins
  db.ts          Dexie schema
/android         Capacitor project + Kotlin plugins: CallPlugin, RecorderPlugin, WhisperPlugin
/tests           unit and e2e (e2e uses fake call and fake transcript)
/docs            TASKS.md, HANDOFF.md, DECISIONS.md
/.github/workflows/apk.yml
.claude/agents   agent definitions (section 10)
```

- **Web-only dev mode:** `npm run dev` runs the UI in a browser with `FakeCall`, `FakeRecorder` and `FakeTranscriber` so everything can be tested without a phone.
- **APK build in GitHub Actions:** on every push to main and on manual run: set up Node and JDK 17, `npm ci`, `npm run build`, `npx cap sync android`, `./gradlew assembleDebug` (and a signed `assembleRelease` when keystore secrets are set), then upload the APK as a downloadable artifact and attach it to a GitHub Release on tags.
- **Local build:** `README.md` has the same steps in under 20 lines, plus how to install the APK (enable "Install unknown apps" for the file manager).
- Whisper model files are downloaded once on first use (Settings shows size and progress) so the APK stays small. The app works offline after that.
- **Backup:** Settings has Export (JSON plus CSV of ranked candidates) and Import, because clearing app data deletes everything.

## 10. Agent Loop

Create these subagents in `.claude/agents/` (one short markdown file each, with role and tools). The **Orchestrator** is the main Claude session. Agents talk to each other only through shared files in `/docs`, so work is traceable.

| Agent | Owns | Done when |
|---|---|---|
| **Architect** | Schema, folder layout, interfaces, `DECISIONS.md`. First task: a **spike** proving whisper.cpp transcribes a sample Hindi-English clip inside the Android app | Spike result logged; task list written in `TASKS.md` |
| **Core** | `/src/core`: parsing, field normalisers, scoring, ranking | Unit tests pass on sample resumes and sample transcripts |
| **Native** | Kotlin plugins: dialing, call-log outcome, recorder (modes A and B), whisper; permissions; APK workflow | APK builds in CI; runs on an Android emulator |
| **Frontend** | All screens in section 4 and the design in section 3 | Matches the design, works at phone width, accessible |
| **QA** | Vitest and Playwright over the full journey with fakes; writes a short manual checklist for a real phone | Full journey passes; checklist is in `/docs/DEVICE-TEST.md` |
| **Reviewer** | Read-only review: bugs, permissions, data loss, dead code, over-engineering | No open findings |

**Shared files**
- `docs/TASKS.md`: board with Todo, Doing, Done, Blocked. Each task has an owner and an acceptance check.
- `docs/HANDOFF.md`: when an agent finishes, it appends what changed, how to verify, and what the next agent needs.
- `docs/DECISIONS.md`: one line per decision.

**The loop**
1. Orchestrator reads this spec and asks Architect for the plan and the spike.
2. Core, Native and Frontend work in parallel against the interfaces in `/src/native` and `/src/core`.
3. A finished task goes to QA. Failures return to the owner as a new task in `TASKS.md` with the failing output attached.
4. Reviewer checks every merged batch. Findings go back to the owner the same way.
5. Repeat until nothing is Todo, Doing or Blocked and section 11 passes.
6. If the whisper spike fails on-device, switch the default to the Groq free-tier option, log it in `DECISIONS.md`, and continue. Stop and ask the human only for something this spec does not decide.

**Code rules for all agents:** small files, no unused code, no speculative abstractions, no comments that restate the code, one way to do each thing. Prefer a library over hand-written code. Errors show a clear message with a retry.

## 11. Definition of Done

- [ ] Upload CSV, XLSX, PDF and DOCX; candidates appear with correct fields; duplicates are caught.
- [ ] Job criteria (must-have skills, minimum years) can be set and drive JD alignment.
- [ ] Call button dials from the phone's own number; call outcome is read from the call log.
- [ ] Not-connected and under-20-second calls set **On Hold** with the note "Call not connected".
- [ ] Recording attaches in Mode A (chosen folder) and Mode B (speaker); manual attach works.
- [ ] Transcription runs on the phone with progress, and works offline after the model download.
- [ ] Question markers fill the form fields; missing answers show `Not discussed`; nothing is invented.
- [ ] Scores, suggested status and ranking appear after each call; manual edits and status are never overwritten.
- [ ] "Copy note" matches section 7 exactly.
- [ ] Ranking tab orders candidates by overall score.
- [ ] Export and Import backup work.
- [ ] Unit and Playwright tests pass in CI; the CI run produces a downloadable APK.
- [ ] `docs/DEVICE-TEST.md` checklist completed on one real Android phone.
- [ ] Works at phone width, dark mode works, no network needed after setup.

## 12. Notes and out of scope

- **Accuracy:** rules and keyword matching are less flexible than an AI model. The raw answer is always shown beside each field, and edits take one tap. Extraction and scoring sit behind small interfaces (`Extractor`, `Scorer`) so a free-tier AI option can be added later without touching the screens.
- **Recording consent:** tell the candidate the call is recorded (add a line to the opening script on the in-call screen). Check current Indian recording and privacy rules.
- **Phone differences:** call-recorder folders and Mode B quality vary by phone brand. This is why `DEVICE-TEST.md` exists.
- **Out of scope for v1:** iPhone, multi-user sync, WhatsApp or email sending, auto-dialing, video interviews, cloud backup.
