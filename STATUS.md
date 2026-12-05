# STATUS

Updated: 2026-11-22. Private staging repo: `ajayjetty/formfill-staging`. Nothing is published.

## Progress by version

<!-- versions:start -->
| Version | Tasks | Ticked | Counts? | Quality level asked | Checks passing | Gate |
|---|---|---|---|---|---|---|
| **V1** (December 2026) | 1 to 20 | 17 of 20 | yes | 2 | 47 of 59 (7 set aside as not applying, owner to agree) | **NOT PASSED: this is the version being worked on** |
| **V2** (January to March 2027) | 21 to 71 | 50 of 51 | no: early, re-verify at this version | 2 | 47 of 59 (7 set aside as not applying, owner to agree) | not started: waits for the version before it |
| **V3** (April to August 2027) | 72 to 153 | 74 of 82 | no: early, re-verify at this version | 2 | 47 of 59 (7 set aside as not applying, owner to agree) | not started: waits for the version before it |
| **V4** (September to November 2027) | 154 to 200 | 39 of 47 | no: early, re-verify at this version | 3 | 50 of 74 (10 set aside as not applying, owner to agree) | not started: waits for the version before it |

Working on **V1** only. Its gate is not passed: 3 of its tasks are open (16, 19, 20; all need the owner or a key) and 12 quality checks are not yet a pass (0 the build session can move, 12 wait for the owner, 0 wait for a key). No task of a later version is worked on until it passes. Ticks in later versions are early: the code stays, the ticks do not count until re-verified at that version. See [VERSIONS.md](VERSIONS.md).
<!-- versions:end -->

## Published files (owner, 2026-12-05)

`README.md` (what it does, how to run it, test counts), `METRICS.md` (every measured result, pass or fail against the rule written first), this file, and `CHANGELOG.md` (what is new) are kept current in the same commit as each change.

## Hand test and the broad model test (2026-11-27)

- [HAND-TEST.md](HAND-TEST.md): five cases, about 15 minutes, each with its exact expected result as produced on this repository.
- `npm run eval:broad`: the broadest real-model test, about 44 requests, for the desk to run with a key in `.env`. Checked with `--dry` (no key, no network); not yet run on a real model.

## Resume here (updated 2026-12-04)

Everything is committed and pushed to the private repo `ajayjetty/formfill-staging`. Nothing is running. No branch is merged into `main`; that waits for the owner.

| Branch | Commit | What it holds | Proven on the laptop |
|---|---|---|---|
| `main` | this commit | The hand-test build, unchanged since 2026-11-27 apart from `STATUS.md` | 239 tests pass, 1 skipped (2026-11-27) |
| `main-fixes` | `b23fd87` | 23 fixed defects (the 5 from `v2`'s V4 re-check joined on 2026-12-04), each red on `main`'s code before its fix; the broad real-model run recorded (127 of 131 blanks) with its misses traced | 268 pass, 1 skipped; 35 of 35 breaks (2026-12-04) |
| `quote` | `45e60f8` | Build 16: Quote, on `main-fixes`. The customer comes from the business's own records; every price from its rate card, never made up (a 300-case property test). `docs/QUOTE.md` | 276 pass, 1 skipped; 37 of 37 breaks (2026-12-04) |
| `devtool` | `6e9d3a4` | Build 18: the form filler toolkit for developers, on `quote` (Quote's latest merged in). `inspect`, `fillWith`, `fillMany`, coded refusals, `formfill json`. `docs/DEVELOPERS.md` | 284 pass, 1 skipped; 40 of 40 breaks (2026-12-04) |
| `next` | `b25a046` | Everything on `devtool`, plus 18 free tasks of V3 and V4 and a security self-review (`docs/SECURITY-REVIEW.md`). **Five serious faults are fixed here and only here**: two saves at the same moment losing one, two forms of one name overwriting each other, a file sent twice, small damaged files holding the server, a network server open once its last account is gone | 303 pass, 1 skipped; 47 of 47 breaks (2026-12-04) |
| `v2` | `461f3a7` | The same first 16 fixes plus 5 from the V4 re-check (encodings, Excel dates, values Word cannot hold). All are now on `main-fixes`, `quote` and `devtool`; nothing here is missing from them | 265 pass, 1 skipped; 34 of 34 breaks |
| `status-wip` | `a749e97` | A backup of a `STATUS.md` change; can be deleted | |

The one skipped test needs LibreOffice for PDF output.

**Done and proven:** V1's build work and quality pass (see below and `QUALITY-AUDIT.md`); two real-model runs (8 cases, then the broad 44-request run); a ship review; re-checks of the V2, V3 and V4 code; builds 16 and 18.

**Open:** V1's gate (the owner list below); the merges into `main`, which wait for the owner.

**Next, proposed:** merge `next`, which holds `main-fixes`, `quote` and `devtool` whole; or only `main-fixes`, if the hand test should stay small; let a model suggest rate codes for a quote (prices stay code, needs a paid run); publish the developer tool once FormFill is public.

**To resume on another account:**

```bash
git clone https://github.com/ajayjetty/formfill-staging.git formfill && cd formfill
```

```bash
git checkout next && sh setup.sh
```

```bash
nice -n 19 npm run typecheck && nice -n 19 npm test && sh scripts/scan.sh && nice -n 19 npm run break-check
```

Then read this file, `VERSIONS.md`, `QUALITY-AUDIT.md`, `KNOWN_ISSUES.md` and `HAND-TEST.md`. The same table is on every branch's `STATUS.md` only from here on; older branches' copies are as they were.

## Owner list for V1

Everything left in V1 that only the owner can do.

1. **Hand test** (task 19) with `MANUAL_TEST.md`, on a form of their own saved by Word and one saved by Google Docs. Then tag `v0.1.0` (task 20).
2. **A4:** agree a written exception for the web never-fill rules (they only refuse a field).
3. **Name sweep:** the word list kept outside the repo (H4, C5).
4. **A yes to install and run** `gitleaks` (H1) and an accessibility checker (M1).
5. **Agree** the ten checks set aside as not applying and that a data folder on disk is by design (A7).
6. **A price per token**, if the owner wants cost in money (J3). **One more approved paid run** that keeps the model's notes (D7).
7. **Read** `KNOWN_ISSUES.md` (N3) and the launch post (task 16). Open the 9 outside links a script could not check (L5; `npm run check:links` lists them).
8. **Keep or change:** `sweep` truly deletes old filled files; a webhook goes out with no yes per message.
9. **At the first release, which is the owner's yes:** K2 and K5 can then pass.

## Ship review of V1 (2026-11-24)

The `ship` workflow reviewed V1 with seven independent reviewers. What it found and what happened:

| Found | Fixed | Test |
|---|---|---|
| A CSV report named the wrong row after a blank line or a cell spanning lines | Rows now count as a spreadsheet shows them | `tests/records.test.ts` (2 tests) |
| A CSV row with more cells than columns lost the extra cells without a word | The file is refused and the row is named | `tests/records.test.ts` |
| A garbled model answer surfaced as a raw parse error | A plain error; nothing is changed | `tests/propose.test.ts` |
| A blank answered twice by a model kept the second answer without a word | The first is kept and the person is told | `tests/propose.test.ts` |
| The proposer's header comment still described the old word matcher | Rewritten | none needed |
| The word-decision check had grown in 5 files without review | Each new match read: all format or fixed lists; counts raised | `npm run check:words` |

Checked after the fixes: typecheck, 244 tests pass (1 skipped: no PDF engine on this laptop; CI runs it), scan clean, no unused code, 10 of 10 deliberate breaks caught. The workflow's builder ran the quickstart from a clean clone, and the `quickstart` CI job runs it on every push.

Left as they are, with the reason:

- A row with fewer cells than columns is still accepted, its missing cells empty. Common in real spreadsheets and not data loss.
- Only the first bad row of a CSV is named. Fixing it needs a second run.
- `--row N` picks the Nth record, while a report names the spreadsheet row. They already differed (record 1 is row 2); a blank line or a multi-line cell now widens the gap. Use `--where field=value` to pick by value.
- Saving a typed value back to a CSV drops blank lines, so later row numbers can move.
- Rows in Excel files are counted by their own reader and were not changed.

## Real model, measured (2026-11-22)

One approved run on `claude-opus-5-5`, eight made-up forms: **30 of 31 blanks right, 3 of 4 whole maps right, 4 of 4 must-not-happen cases clean**, 8,180 tokens in and 2,103 out. The miss: "borrower address" was left for a person where `street_address` was expected. Details: [evals/README.md](evals/README.md).

## Decisions taken without asking (owner's order, 2026-11-22)

- **The no-key proposer now links exact names only.** QUALITY.md A4 forbids word matching. With no key, more blanks are left for a person to link. The old matcher is in `examples/word-matcher.ts`, outside the package, for the walk-throughs.
- **The web never-fill word rules stay,** because the hard rule on passwords and payment details outranks A4. A4 stays open until the owner agrees.
- **The app running on port 4321 was not restarted,** so it still has the older proposer until someone restarts it.

## Quality (the owner's order of 2026-11-21: quality outranks task count)

Audited against the 84-check standard. **FormFill does not hold level 1 yet.** Of 84 checks: 50 pass, 11 part, 13 fail, 10 do not apply. Level 1: 17 of 19 pass; A4 is part; M4 is set aside. The audit, what was fixed, and what waits for the owner: [QUALITY-AUDIT.md](QUALITY-AUDIT.md). One line of evidence per check: [quality/EVIDENCE.md](quality/EVIDENCE.md). Each README claim and its proof: [quality/CLAIMS.md](quality/CLAIMS.md).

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
- **The real model call.** Run once, on eight made-up forms (2026-11-22). Not run on real forms.
- Headers and footers are read and filled (tested on generated forms).
- No PDF made by another program is tested, and no form saved by Microsoft Word or Google Docs is tested (the corpus of 12 was saved by macOS textutil, which drops tables). Filled files were not opened in Microsoft Word.

## In progress

- Nothing is half done. Every change is committed and pushed to the private repo, and the last push is green in CI.
- V1 is the only version being worked on, and everything a build session can do in it is done. What is left is the **Owner list for V1** above, plus the desk's run of `npm run eval:broad`.
- **To pick this up from another account:** clone `ajayjetty/formfill-staging` (private), run `sh setup.sh` and `npm test`, then read this file top to bottom, then `VERSIONS.md`, `QUALITY-AUDIT.md` and `KNOWN_ISSUES.md`. When the broad run's file appears in `evals/runs/`, record its results under "Real model, measured" and in `quality/EVIDENCE.md`.

## Open, and why

- **Needs the owner:** the owner's hand test with forms saved by Word and Google Docs (19, 20, 27); loading the browser extension in a browser (97, 104); a yes to install a browser engine for a driven browser (98); a two-account hand test (136); which packs ship (169); the 1.0 decisions (197, 199).
- **Needs research on the web:** signing-service adapters (138, 140, 141); healthcare referrals and customer-service systems (155, 164).
- **Not started:** a SQLite or Postgres store (128); PDF/A (146); automation recipes and client libraries (147 to 149); right-to-left and CJK forms (172, 173); translating the screen (174); a phone-width pass with pictures (176); streaming very large CSVs (178); the 1.0 items (186 to 200).

## Tasks

- Ticked: 161 of 200 (1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 17, 18, 21, 22, 23, 24, 25, 26, 28, 29, 30, 31, 32, 33, 34, 35, 36, 37, 38, 39, 40, 41, 42, 43, 44, 45, 46, 47, 48, 49, 50, 51, 52, 53, 54, 55, 56, 57, 58, 59, 60, 61, 62, 63, 64, 65, 66, 67, 68, 69, 70, 71, 73, 74, 75, 76, 77, 78, 79, 80, 81, 82, 83, 84, 85, 86, 87, 88, 89, 90, 91, 92, 93, 94, 95, 96, 99, 100, 101, 102, 103, 105, 106, 107, 108, 109, 110, 111, 112, 113, 115, 116, 117, 118, 119, 120, 121, 122, 123, 124, 125, 126, 127, 129, 130, 131, 132, 133, 134, 137, 139, 142, 143, 144, 145, 150, 151, 152, 153, 154, 156, 157, 158, 159, 160, 161, 162, 163, 165, 166, 167, 168, 170, 171, 175, 177, 179, 180, 181, 182, 183, 184, 185, 186, 190, 196).
- Waiting on the owner (or blocked behind an owner task) before this point: 16, 19, 20, 27, 72, 97, 98, 104.
- Next task for a build session: none free in any version (2026-12-04). What is open on `next` waits for the owner, an account with a signing service, CI on `main`, or 1.0 being near. None in V1. Tasks of V2 and later wait for V1's gate (see `VERSIONS.md`); their early ticks do not count yet.

## Rules for whoever continues

**Half the laptop, one heavy job at a time (owner, permanent, 2026-12-04).** All lanes together use at most half the Mac's CPU, memory (8 GB) and power. Every build, test or script goes through the shared gate, which runs one heavy job on the whole Mac at a time:

```bash
"$HOME/Desktop/Claude Projects/OpenJetty-work/heavy-slots/run-heavy.sh" formfill-test nice -n 10 npm test
```

Test runners use one worker (`npm test` already runs with `--test-concurrency=1`). No parallel sub-agents.

**GitHub Actions: back on, with a budget (owner, 2026-12-03; replaces the rule of 2026-11-30).** Actions runs on every push to `main` and on pull requests; other branches cost nothing. All projects share 2,000 minutes a month (November used 2,228; FormFill alone 695). So: run the checks on the laptop first (`npm run typecheck`, `npm test`, `sh scripts/scan.sh`, `npm run break-check`, one heavy job at a time, `nice -n 19`), commit and push work in progress to a branch other than `main`, and push to `main` or a pull request only when a step is finished. Before such a push, run `python3 "~/Desktop/Claude Projects/OpenJetty-plan/tools/actions-meter.py"`; at 1,800 minutes or more, stop pushing to `main` and pull requests and tell the desk. Pass this rule to any lane you start.

Commit and push to the private repo after every step, so no work is ever lost (owner, 2026-11-27). Nothing goes public without the owner's yes. Private repo only. Made-up data only. No real names. No em dashes. One job at a time on the laptop. Website form filling (planned) never submits without the user's yes, never solves CAPTCHAs, never types passwords or payment details. Update this file, commit and push after every finished task.
