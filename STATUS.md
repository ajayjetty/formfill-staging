# STATUS

Updated: 2026-11-21. Private staging repo: `ajayjetty/formfill-staging`. Nothing is published.

## How to run it

```bash
sh setup.sh
```

Installs, builds and runs the demo (three made-up forms from a made-up CSV, no key). Then `npm run web` for the screen at `http://127.0.0.1:4173`, `npm run cli -- help` for the command, `npm test` for the tests.

## Done and proven

- Read a Word form and find its blanks from the layout (no model). Proven by tests and the demo.
- Stand-in map proposer (no key). Proven by tests.
- Confirm the map once; fills are refused until then and after any change. Proven by tests.
- Fill from a record with no model call; optional clauses by rule; report of every blank and its source. Proven by tests, the demo, and reading the filled files back.
- Record sources: CSV, JSON, API call, SQLite table or query, any database through `fromQuery`. Each has a test.
- Command and web screen. The screen's whole path was run by hand in a browser at desktop width on 2026-11-20, and its layout checked at phone width (375 px, no sideways scroll).
- All tests pass with no key and no network (run `npm test` for the count). 1 test, a real PDF conversion of the three forms, is skipped on this laptop.
- Pre-publish scan (`npm run scan`) clean.

## Not proven

- **PDF output.** No converter on the build laptop (no LibreOffice, no Docker). Two tries to get one were stopped by the session's permission rules (driving the Pages app; running a downloaded LibreOffice-in-WebAssembly package). The conversion code is tested against a stand-in converter only. `tests/pdf.test.ts` runs the real conversion on the three forms as soon as LibreOffice is installed or `GOTENBERG_URL` is set. **Needs the owner:** install LibreOffice, then run `npm test`.
- **The real model call.** No key is on file for this project, so it has never run live.
- Headers and footers are read and filled (tested on generated forms).
- No form saved by Microsoft Word or Google Docs is tested (the corpus of 12 was saved by macOS textutil, which drops tables). Filled files were not opened in Microsoft Word.
- The fill flow was not re-run by hand at phone width (layout only).

## In progress

- Working down `TASKS.md` from task 1. Planning files are done: `docs/STATE-OF-THE-ART.md`, `ROADMAP.md`, `TASKS.md`.

## Tasks

- Ticked: 15 of 200 (1, 2, 3, 4, 5, 6, 7, 8, 9, 14, 15, 16, 17, 18, 21).
- Waiting on the owner (or blocked behind an owner task) before this point: 10, 11, 12, 13, 19, 20.
- Next task for a build session: 22. Repeat a table row for each item of a list field (`[[each:items]]` row marker).

## Rules for whoever continues

Private repo only. Made-up data only. No real names. No em dashes. One job at a time on the laptop. Website form filling (planned) never submits without the user's yes, never solves CAPTCHAs, never types passwords or payment details. Update this file, commit and push after every finished task.
