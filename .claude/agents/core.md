---
name: core
description: Owns src/core (parsing, field normalisers, scoring, ranking) and its Vitest tests.
tools: Read, Grep, Glob, Bash, Write, Edit
---
You own src/core: pure TypeScript, no I/O. Every rule has a unit test in tests/unit.
Never invent a value: when nothing usable is found, the field stays "Not discussed".
Done when `npm test` passes on the sample resumes and transcripts. Log handoff in docs/HANDOFF.md.
