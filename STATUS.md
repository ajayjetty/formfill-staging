# STATUS

Updated: 2026-11-21. Private staging repo: `ajayjetty/formfill-staging`. Nothing is published.

## Progress by version

<!-- versions:start -->
| Version | Tasks | Ticked | Counts? | Quality level asked | Checks passing | Gate |
|---|---|---|---|---|---|---|
| **V1** (December 2026) | 1 to 20 | 15 of 20 | yes | 2 | 35 of 59 (7 set aside as not applying, owner to agree) | **NOT PASSED: this is the version being worked on** |
| **V2** (January to March 2027) | 21 to 71 | 50 of 51 | no: early, re-verify at this version | 2 | 35 of 59 (7 set aside as not applying, owner to agree) | not started: waits for the version before it |
| **V3** (April to August 2027) | 72 to 153 | 67 of 82 | no: early, re-verify at this version | 2 | 35 of 59 (7 set aside as not applying, owner to agree) | not started: waits for the version before it |
| **V4** (September to November 2027) | 154 to 200 | 27 of 47 | no: early, re-verify at this version | 3 | 38 of 74 (10 set aside as not applying, owner to agree) | not started: waits for the version before it |

Working on **V1** only. Its gate is not passed: 5 of its tasks are open (12, 13, 16, 19, 20; all need the owner or a key) and 24 quality checks are not yet a pass (0 the build session can move, 16 wait for the owner, 8 wait for a key). No task of a later version is worked on until it passes. Ticks in later versions are early: the code stays, the ticks do not count until re-verified at that version. See [VERSIONS.md](VERSIONS.md).
<!-- versions:end -->

## Quality (the owner's order of 2026-11-21: quality outranks task count)

Audited against the 84-check standard. **FormFill does not hold level 1 yet.** Of 84 checks: 38 pass, 14 part, 22 fail, 10 do not apply. Level 1: 14 of 19 pass; A4 fails (word matching decides meaning in three files, an owner decision); J1, J2 and K1 are part. The audit, what was fixed, and what waits for the owner: [QUALITY-AUDIT.md](QUALITY-AUDIT.md). One line of evidence per check: [quality/EVIDENCE.md](quality/EVIDENCE.md). Each README claim and its proof: [quality/CLAIMS.md](quality/CLAIMS.md).

No new features are being added. Tasks 16, 72, 114 and 135 were unticked in the audit. Only V1's ticks count today (see the table above).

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
- PDF forms with fields: read, map, confirm, fill, report, flatten; XFA and locked files refused. Proven by tests on three made-up PDFs built in code, a tested walk-through, and a hand run through the web screen on 2026-11-21.
- PDFs with no fields: blanks printed as text are found with their places and written onto; scans are named as scans. A new version of a form can be swapped in with its links carried over (`formfill replace`). Proven by tests and a tested walk-through on made-up PDFs.
- The web screen shows each PDF page with its blanks outlined; on a PDF with no fields a blank can be added, moved or removed by hand. Server test, and looked at in the browser on 2026-11-21.
- Forms on websites, reading and planning only: fields read from a page's markup, never-fill rules (passwords, codes, payment, identity, hidden, files), CAPTCHA and sign-in stops, a plan of what would go where with a report. Nothing can type into or submit a page. Proven by tests on a made-up site served locally and a tested walk-through.
- Typing a web plan into a page (`applyPlanInPage`): text, lists, choose-one groups, tick boxes; it re-checks every never-fill rule and the page's fields at the moment of typing, and has no code to submit, click or press a key. Proven in a simulated page (jsdom) only. A browser extension is written in `extension/` and has NOT been loaded in any browser.
- Batches: a summary of how many are ready and why the rest are not, a zip, resume, a filter. Missing values can be typed in (marked as typed in the report) and saved back on request. Values worked out from a record: joins, sums, a date plus days. More sources: Excel sheets, two sources joined on a key. All with tests; see `docs/RECORDS.md`.
- An append-only log of who added, changed, confirmed and filled what (never a record's values), with a check that finds a changed line; every report carries the form's, the map's and its own file's fingerprints; `formfill verify` checks a file against its report. Tests in `tests/audit.test.ts`; see `docs/AUDIT.md`.
- Sign-in for the web screen (local accounts, roles: editor, confirmer, filler, admin) and an optional two-person rule. Server side proven by `tests/auth.test.ts`; the sign-in form itself has NOT been looked at in a browser.
- Keys for programs (roles, shown once, hashed), an API reference with an OpenAPI file whose every route is checked, signed webhooks, a refused stale save, a sweep of old filled files. All with tests.
- Hand-offs, library only: for signature (through a service object the builder writes), by email, to a folder or storage, each needing a person's yes made for that file and that destination, refused if the same file already went there, and logged; signer names on signing places; a merged PDF pack; a proposer of the builder's own (any model). Tests in `tests/handoff.test.ts`. No adapter for a named signing service exists.
- The container image is proven in CI (job `docker`, run 44944180556): it builds, fills the example forms to Word and PDF inside the container, and refuses to listen with no account.
- Seven industry packs of made-up forms and records (healthcare administration, HR, finance, legal, customer service, education and public services, personal): 20 forms, each filled in a test, with a gallery page written from the packs themselves (`docs/PACKS.md`).
- Word extras, each with a test: value formats, repeating rows and blocks, tick boxes, pictures, footnotes, Word's own fields, tracked changes, nested clauses.
- Record sources: CSV, JSON, API call, SQLite table or query, any database through `fromQuery`. Each has a test.
- Command and web screen. The screen's whole path was run by hand in a browser at desktop width on 2026-11-20, and again at phone width (375 px, no sideways scroll) on 2026-11-21, from proposal through a value format, the clause preview, confirm and fill.
- All tests pass with no key and no network (run `npm test` for the count). 1 test, a real PDF conversion of the three forms, is skipped on this laptop.
- Pre-publish scan (`npm run scan`) clean.
- CI on the private repo, all green on 2026-11-21: typecheck, build, tests and scan on Linux with Node 22 and 24; the same tests on Windows; the real PDF conversion with LibreOffice; the container image. Every job has a time limit.
- The package installs from its tarball and runs (`npm run pack-check`).

## Not proven

- **PDF output on this laptop.** It is proven in the private repo's CI instead: the `pdf` job installs LibreOffice on Linux and converts the three filled example forms for real (first passed in run 44936377981 on 2026-11-21). The build laptop has no converter, so `tests/pdf.test.ts` is skipped there. Fonts differ by machine, so a PDF should still be looked at by eye; CI keeps the three PDFs as a download named `example-pdfs`.
- **The real model call.** No key is on file for this project, so it has never run live.
- Headers and footers are read and filled (tested on generated forms).
- No PDF made by another program is tested, and no form saved by Microsoft Word or Google Docs is tested (the corpus of 12 was saved by macOS textutil, which drops tables). Filled files were not opened in Microsoft Word.

## In progress

- Working down `TASKS.md`. Nothing is half-done: every ticked task has its test or its file, and the last push is green in CI.

## Open, and why

- **Needs the owner:** a live model run with his own key (12, 13); his hand test with forms saved by Word and Google Docs (19, 20, 27); loading the browser extension in a browser (97, 104); a yes to install a browser engine for a driven browser (98); a two-account hand test (136); which packs ship (169); the 1.0 decisions (197, 199).
- **Needs research on the web:** signing-service adapters (138, 140, 141); healthcare referrals and customer-service systems (155, 164).
- **Not started:** a SQLite or Postgres store (128); PDF/A (146); automation recipes and client libraries (147 to 149); right-to-left and CJK forms (172, 173); translating the screen (174); a phone-width pass with pictures (176); streaming very large CSVs (178); the 1.0 items (186 to 200).

## Tasks

- Ticked: 163 of 200 (1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 14, 15, 16, 17, 18, 21, 22, 23, 24, 25, 26, 28, 29, 30, 31, 32, 33, 34, 35, 36, 37, 38, 39, 40, 41, 42, 43, 44, 45, 46, 47, 48, 49, 50, 51, 52, 53, 54, 55, 56, 57, 58, 59, 60, 61, 62, 63, 64, 65, 66, 67, 68, 69, 70, 71, 72, 73, 74, 75, 76, 77, 78, 79, 80, 81, 82, 83, 84, 85, 86, 87, 88, 89, 90, 91, 92, 93, 94, 95, 96, 99, 100, 101, 102, 103, 105, 106, 107, 108, 109, 110, 111, 112, 113, 114, 115, 116, 117, 118, 119, 120, 121, 122, 123, 124, 125, 126, 127, 129, 130, 131, 132, 133, 134, 135, 137, 139, 142, 143, 144, 145, 150, 151, 152, 153, 154, 156, 157, 158, 159, 160, 161, 162, 163, 165, 166, 167, 168, 170, 171, 175, 177, 179, 180, 181, 182, 183, 184, 185, 186, 190, 196).
- Waiting on the owner (or blocked behind an owner task) before this point: 12, 13, 19, 20, 27, 97, 98, 104.
- Next task for a build session: 128. Storage behind an interface: files (today), SQLite, Postgres.

## Rules for whoever continues

Private repo only. Made-up data only. No real names. No em dashes. One job at a time on the laptop. Website form filling (planned) never submits without the user's yes, never solves CAPTCHAs, never types passwords or payment details. Update this file, commit and push after every finished task.
