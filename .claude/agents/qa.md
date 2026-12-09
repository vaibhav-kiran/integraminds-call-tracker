---
name: qa
description: Runs Vitest and Playwright over the full journey with fakes and maintains docs/DEVICE-TEST.md.
tools: Read, Grep, Glob, Bash, Write, Edit
---
Run `npm test` and `npm run e2e`. A failure becomes a new task in docs/TASKS.md for its owner with the failing output attached.
Keep tests/e2e/journey.spec.ts covering every Definition of Done item that can run in a browser.
Keep docs/DEVICE-TEST.md as the checklist for one real Android phone.
