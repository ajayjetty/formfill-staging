# Quality audit

Date: 2026-11-21. The owner's order: the code must stand up to a CTO reading it before adopting it. Quality outranks task count.

This is the audit of FormFill against the 84-check quality standard (`QUALITY.md`, kept in the plan repository). Three files go together:

- [quality/EVIDENCE.md](quality/EVIDENCE.md): one line per check, with the command and what it printed, or the CI run.
- [quality/CLAIMS.md](quality/CLAIMS.md): each README claim and the test that proves it.
- [KNOWN_ISSUES.md](KNOWN_ISSUES.md): every check that is not a full pass, by its id.

A test (`tests/quality.test.ts`) fails if the evidence file is missing a check, names a test that does not exist, or has a failing check that is not in `KNOWN_ISSUES.md`.

## The short answer

**FormFill does not hold level 1 yet.** It holds no level. Work goes version by version ([VERSIONS.md](VERSIONS.md)); the version being worked on is V1, whose gate asks for level 2.

| Level | Checks | Pass | Part | Fail | Does not apply |
|---|---|---|---|---|---|
| 1. Private build | 19 | 17 | 1 | 0 | 1 |
| 2. Public release | 47 | 30 | 8 | 3 | 6 |
| 3. Enterprise ready | 18 | 3 | 2 | 10 | 3 |
| All | 84 | 50 | 11 | 13 | 10 |

A "part" is not counted as a pass. "Does not apply" is the build session's reading (no walled-off accounts, no model tools, no phone app) and needs the owner's agreement.

What stands between today and level 1: **A4 only.** The proposer no longer matches words (decided 2026-11-22 under the owner's order to decide by the hard rules). The web never-fill rules still read words such as "password". They only refuse, and removing them would break a hard rule, so they stay until the owner agrees a written exception. M4 is set aside as not applying, which also needs the owner's agreement.

**Measured with a real model, 2026-11-22** (`claude-opus-5-5`, one run, eight made-up forms): 30 of 31 blanks right, 3 of 4 whole maps right, 4 of 4 must-not-happen cases clean, 8,180 tokens in and 2,103 out. The miss: the model left "borrower address" for a person where `street_address` was expected. See [evals/README.md](evals/README.md). This shows the path works; it does not measure accuracy on real forms.

## How the audit was done

1. Every ticked task in the task list (now kept in the private plan) was re-checked. A tick now needs evidence that a script can resolve: a named test, a file, or a CI job (`npm run evidence`, run in CI). Four ticks had none and were unticked.
2. Every sentence of the README that makes a claim was either turned into a test, corrected, or removed.
3. Tests that only mirrored the code were replaced by tests of the outcome.
4. The code was broken on purpose in ten places to see whether a test goes red (`npm run break-check`, run in CI).
5. Each of the 84 checks was run or reviewed, worst first, and the result written down with its command.

## What was wrong, and is fixed

Each of these was found by the audit, fixed, and is held by a named test.

| What was wrong | Now | Held by |
|---|---|---|
| A hand-off could be approved with a bare name: nothing tied the yes to the file or the destination | A yes is made for one file and one destination and checked against both. The name-only path is gone | `tests/quality.test.ts`, F4 |
| Nothing stopped the same file going to the same place twice | Every hand-off needs a ledger; a repeat is refused unless a person approves again | `tests/quality.test.ts`, F5 |
| Removing a form deleted its folder | It is moved aside whole and can be brought back | `tests/quality.test.ts`, K3 |
| The log said a map changed, not what changed | Each line lists every link that changed, from what to what | `tests/quality.test.ts`, J1 |
| A model call left no record | Each call is logged: which model, size of request and answer, time taken | `tests/quality.test.ts`, J2 |
| A typed value over the limit was cut short without a word | It is refused whole, with the length and the limit | `tests/quality.test.ts`, J4 and B5 |
| A stored form was read back from disk on trust | Its shape is checked on every read; one that is not in shape is refused in words | `tests/quality.test.ts`, B3 |
| A PDF converter that failed gave the same answer as "no converter set up", and the web page always said the second | A failed conversion is an error that says why; the page shows it | `tests/server.test.ts`, PDF |
| Two failures were swallowed (merging PDFs, counting pages) | They are raised | No test of its own: the two catches are gone from the code |
| Settings were read from the environment in several files | One file reads them, and a test compares it with `.env.example` | `tests/quality.test.ts`, A6 and L4 |
| Odd bytes in a web page or a Word file could crash the reader | Read or refused in words (found by fuzzing) | `tests/hardening.test.ts` |
| The accessibility test read the page's source, and passed while a control had no name | Replaced by tests that drive the real page in a DOM; the control is named | `tests/page.test.ts` |
| Nothing tested that a password field is refused by its type alone | Tested (found by the deliberate breaks) | `tests/web.test.ts`, `tests/inpage.test.ts` |
| The README's library example did not run as written | It runs, and a test runs it | `tests/claims.test.ts` |
| The README gave the wrong Node version, three dependencies for four, and overstated web forms and sign-in | Corrected; each bullet now has a row in `quality/CLAIMS.md` | `tests/claims.test.ts`, L1 |
| A request body of `null`, a list or a bare word made the server answer 500 | Refused with a 400 and a sentence. Every published route now faces over 150 wrong requests in a test | `tests/routes.test.ts` |
| A clause rule that was not in shape was dropped without a word, which would change what a form prints | The whole request is refused and nothing is saved | `tests/routes.test.ts` |
| A row number sent as text, or typed values of the wrong kind, were coerced or ignored | Refused, with what is wanted | `tests/routes.test.ts` |
| A model call had no time limit of its own, and the SDK would retry a failed call twice without saying | One try, stopped at two minutes, with a clear message | `tests/propose.test.ts`, J5 |
| There were no written success criteria for the model's one task | `evals/README.md`, eight graded cases and a runner. Not yet run against a real model | `tests/quality.test.ts`, D1 |
| CI actions were named by tag | Pinned by commit; a tool proposes updates | `quality/EVIDENCE.md`, I8 |
| There was no architecture page, conduct page or licence list | `ARCHITECTURE.md`, `CODE_OF_CONDUCT.md`, `THIRD_PARTY_NOTICES.md` (checked in CI) | A1, L6, I2 |

## Tasks unticked

| Task | Why |
|---|---|
| 16 | Marked done on the build session's own reading of the docs; a review of plain language is the owner's |
| 72 | Same: an owner review |
| 135 | Same: an owner review |
| 114 | Filling part of a field was never built |

Ten more ticked tasks (18, 89, 90, 91, 95, 99, 134, 152, 157, 175) had their wording brought down to what was built and is tested.

## What is still not proven

- **Real forms saved by Microsoft Word or Google Docs.** None has been tested. Getting public-domain samples means downloading files, which needs the owner's yes; none was downloaded. The tests use forms built by this project's code and twelve made-up forms saved by a different writer (macOS `textutil`, which drops tables).
- **A real model on real forms.** One run on eight made-up forms has been made. Nothing else has.
- **The web screen in a real browser.** Its tests drive it in a simulated page. It was looked at by hand in a browser once, on 2026-11-21; the sign-in form was not. No accessibility checker has been run on it.
- **PDF output** is proven in CI with LibreOffice on Linux only.
- **The compose file** in `docs/DEPLOY.md` has not been run. The container image is built and started in CI.
- **Tools that were not run** because running them was not permitted or they are not installed on the build machine: `gitleaks` (a project script scans the history instead, for 11 kinds of secret), `axe` (accessibility, M1), a mutation tester (C4 at level 3).

## For the owner

1. **A4.** Agree a written exception for the web never-fill rules. The proposer is already cut to exact names.
2. **`sweep` truly deletes** filled files older than a number of days, at the operator's command, and logs it. The rule says nothing is wiped. Keep as a stated exception, or change it to move files aside.
3. **A webhook**, when the operator sets one, is told of each fill without a yes per message. Keep as a standing yes, or remove.
4. **The ten checks marked "does not apply"** (C7, F2, F6, F8, G1 to G4, M4, N4): agree or not.
6. **Read `KNOWN_ISSUES.md`** (N3).
7. **Real Word and Google Docs forms**: a yes to download public-domain samples, or a few of your own made-up forms saved from each.
8. **Three update proposals** were opened in the private repository by the dependency tool the moment it was switched on (new major versions of three CI actions). They are yours to merge or close.

## The reviewed lists

### Every limit in the code (J4)

None of these cuts a value short or stops work part way. Each refuses the whole request and says why.

| Limit | Where | What happens at the limit |
|---|---|---|
| An upload or request body: 25 MB | `src/server.ts` | Refused whole |
| A Word file that unpacks to far more than its size | `src/form.ts` | Refused before it is opened |
| A value typed by a person: 2,000 letters | `src/server.ts` | Refused whole, with the length |
| The name of the person typing, and a blank's name: 80 letters | `src/server.ts`, `src/pdfform.ts` | Refused |
| A join of fields: 2 to 12 fields. A date offset: up to 36,600 days | `src/form.ts` | The link is refused when the map is set |
| A PDF conversion: 90 seconds | `src/pdf.ts` | An error that says the PDF was not made; the filled Word file stands |
| An API read: 30 seconds unless set | `src/records.ts` | An error |
| A model call: two minutes, one try | `src/propose.ts` | An error that says it was stopped; nothing is changed |
| Sign-in: five wrong tries for one name in ten minutes; a session lasts eight hours | `src/auth.ts` | A wait; a new sign-in |
| A value too long for a flat PDF's line | `src/pdfform.ts` | Made smaller to a floor, then refused and reported, never clipped |

Shortening for display only (a line of the form shown in the report or the map, to about 80 letters) changes nothing that is stored or filled.

### Every remaining `catch` (B5)

There is no empty `catch`. The 33 that remain:

| Where | What it does |
|---|---|
| `src/server.ts` (10) | Turns a failure into an HTTP error with a status and plain words, or passes one on. One puts a failed PDF conversion into the answer beside the fill that succeeded. The last one answers the request with the error |
| `src/cli.ts` (2) | Prints the error and exits non-zero; a failed PDF conversion is printed beside the file it belongs to |
| `src/form.ts` (3) | `checkFile` returns the failure, in words, as a problem the caller is shown |
| `src/pdfform.ts` (6) | Three re-raise "that PDF could not be read"; two record on the report that a field would not take its value; one re-raises a failed save with the likely cause |
| `src/pdf.ts` (4) | Two re-raise a failed conversion as `PdfFailed`; one says on standard error that a temp folder would not go; one keeps the queue of conversions moving after a failure, which still reaches its own caller |
| `src/audit.ts` (2) | One keeps the queue of log writes moving after a failure, which still reaches its own caller; one returns "the log is broken at this line" |
| `src/clauses.ts` (1), `src/repeat.ts` (1) | Answers "is this text a list?" with no. The value is then treated as the plain text it is |
| `src/web.ts` (2) | A frame whose address cannot be read is not followed (the page's frames are still counted and said); an address that is not a URL is used as given in the page's fingerprint |
| `src/demo.ts` (1) | Prints a failed PDF conversion and goes on |
| `src/propose.ts` (1) | Re-raises a model call that timed out or could not connect, in plain words; anything else is passed on as it is |

### Every delete (K3)

| Where | What goes |
|---|---|
| `src/auth.ts` (4) | Sign-in sessions and failed-try counts, held in memory only |
| `src/pdf.ts` (1) | The converter's own temp folder |
| `src/store.ts`, `sweep` (1) | Filled files and reports older than the number of days the operator gives. Logged. This is the one true delete of something a user made; see "For the owner" |

Forms, maps and the log are never deleted by any code path. A removed form is moved to `removed/`.

## Evidence for each ticked task

Written by `npm run evidence -- --write`. A tick with no row here cannot pass CI.

<!-- evidence:start -->
| Task | What | Evidence | Strongest kind |
|---|---|---|---|
| 1 | Make `.docx` example output byte-stable and add a test that two builds of each example form are identical | test "same bytes every time" in `tests/form.test.ts`; test "same bytes every time" in `tests/pdfform.test.ts` | a test or a CI job |
| 2 | Add `--date-locale` to the command and a date-style setting on the web screen | test "written in the style asked for" in `tests/form.test.ts`; test "used as a person uses it" in `tests/page.test.ts` | a test or a CI job |
| 3 | Turn a value's line breaks into Word line breaks | test "line breaks prints on separate lines" in `tests/form.test.ts` | a test or a CI job |
| 4 | Read and fill blanks in headers and footers | test "blanks in a header and a footer" in `tests/form.test.ts` | a test or a CI job |
| 5 | Stop treating an empty spacer cell as a blank when its row has no label text to its left, and add a per-blank ... | test "only the cell straight after a label is a blank" in `tests/form.test.ts` | a test or a CI job |
| 6 | Add `formfill check <form>`: lists every blank, its place, and anything that blocks a confirm | test "checkFile: the three examples are clean" in `tests/form.test.ts`; test "PDF-FORMS.md" in `tests/walkthrough.test.ts` | a test or a CI job |
| 7 | Add `formfill demo` so the installed package can run the demo without the repo | test "the demo runs anywhere" in `tests/propose.test.ts`; CI job `docker` | a test or a CI job |
| 8 | Write `docs/HOW-BLANKS-ARE-FOUND.md` with one example per blank style | test "the blank styles page has examples" in `tests/docs.test.ts`; test "the names the page promises" in `tests/docs.test.ts` | a test or a CI job |
| 9 | Build a corpus of 12 made-up forms saved as `.docx` by a writer other than this project's own builder, under `... | test "the corpus has twelve forms" in `tests/docs.test.ts`; `examples/corpus/manifest.json` | a test or a CI job |
| 10 | Prove PDF output with a real engine on the three example forms (done in the private repo's CI with LibreOffice... | CI job `pdf` | a test or a CI job |
| 11 | Compare each PDF's text with the Word text for the three forms | CI job `pdf`; test "convert with a real engine" in `tests/pdf.test.ts` | a test or a CI job |
| 12 | OWNER: put a key in `.env` and run one live proposal on the loan agreement | `docs/proof/live-proposal.json`; `evals/runs/2026-11-22-claude-opus-5-5.json` | a file exists (a draft, a decision, a note) |
| 13 | BLOCKED on task 12: add a recorded-answer test for the model path from that live run | test "recorded answer of a real model replays" in `tests/propose.test.ts` | a test or a CI job |
| 14 | Add `docs/USE-CASES.md`: letters, contracts, applications, each a short walk-through with the commands | test "USE-CASES.md" in `tests/walkthrough.test.ts` | a test or a CI job |
| 15 | Add `docs/FOR-BUILDERS.md`, `docs/FOR-STARTUPS.md`, `docs/FOR-ENTERPRISES.md` | test "its example runs and says what the page says" in `tests/walkthrough.test.ts` | a test or a CI job |
| 17 | Add a GitHub Actions workflow file: typecheck, tests, scan, on Node 22 and 24 (runs when the repo has Actions) | CI job `test`; `.github/workflows/ci.yml` | a test or a CI job |
| 18 | Add an `npm pack` check: the packed files install and `formfill help` runs. It passed on the build laptop once... | `scripts/pack-check.sh`; npm run pack-check passed on the build laptop on 2026-11-21; it is not part of CI | a file exists (a draft, a decision, a note) |
| 21 | Format values by rule on the link: date style, money, number, upper or lower case | test "formats: dates, money, numbers and case" in `tests/form.test.ts`; test "formats never guess" in `tests/form.test.ts` | a test or a CI job |
| 22 | Repeat a table row for each item of a list field (`[[each:items]]` row marker) | test "a table row repeats for each item" in `tests/form.test.ts` | a test or a CI job |
| 23 | Repeat a paragraph block for each item of a list field | test "a table row repeats for each item" in `tests/form.test.ts`; test "repeating block that never closes" in `tests/form.test.ts` | a test or a CI job |
| 24 | Place an image (a signature or logo file) into a blank marked for an image | test "a picture is set where its blank stood" in `tests/form.test.ts`; test "convert with a real engine" in `tests/pdf.test.ts` | a test or a CI job |
| 25 | Tick-box blanks: `[ ]` beside words becomes `[x]` by rule | test "tick boxes: ticked by rule" in `tests/form.test.ts` | a test or a CI job |
| 26 | Choose-one blanks ("Mr / Mrs / Ms" style, strike the others) left for hand with a clear report line | test "a line that offers a choice is left for hand" in `tests/form.test.ts` | a test or a CI job |
| 28 | Read blanks in footnotes and endnotes | test "a blank in a footnote" in `tests/form.test.ts` | a test or a CI job |
| 29 | Handle Word content controls (structured document tags) as blanks | test "Word's own fields are blanks" in `tests/form.test.ts` | a test or a CI job |
| 30 | Handle Word legacy form fields (FORMTEXT) as blanks | test "Word's own fields are blanks" in `tests/form.test.ts` | a test or a CI job |
| 31 | Handle Word mail-merge fields (MERGEFIELD) as blanks | test "Word's own fields are blanks" in `tests/form.test.ts` | a test or a CI job |
| 32 | Accept tracked changes before reading, and say so in the report | test "tracked changes are accepted" in `tests/form.test.ts` | a test or a CI job |
| 33 | Clause rules: `any of` groups and `contains` on list fields | test "clause rules: one-is-enough rules and list fields" in `tests/form.test.ts` | a test or a CI job |
| 34 | Nested optional clauses | test "a clause inside a clause" in `tests/form.test.ts` | a test or a CI job |
| 35 | Clause preview on the web screen: show which paragraphs each clause covers | test "the web screen's whole path" in `tests/server.test.ts`; the clause preview was opened in a real browser on 2026-11-21 | a test or a CI job |
| 36 | Refuse a `.doc`, `.rtf` or `.odt` upload with advice on saving as `.docx` | test "refused by what it is, with what to do" in `tests/form.test.ts` | a test or a CI job |
| 37 | Research task: check Word mail merge, content controls and Google Docs merge add-ons; update `docs/STATE-OF-TH... | `docs/STATE-OF-THE-ART.md` | a file exists (a draft, a decision, a note) |
| 38 | Blog draft: "Your Word file is the template" at `docs/blog/` | `docs/blog/your-word-file-is-the-template.md` | a file exists (a draft, a decision, a note) |
| 39 | Research task: verify the licences of pdf-lib, pypdf, PDFBox and pdfcpu at their repositories; record in the s... | `docs/STATE-OF-THE-ART.md` | a file exists (a draft, a decision, a note) |
| 40 | Choose the PDF library and write the decision in `docs/DECISIONS.md` | `docs/DECISIONS.md` | a file exists (a draft, a decision, a note) |
| 41 | Read an AcroForm PDF: list every field with its name, tooltip, kind, page, options and length limit (the words... | test "are read: fields in order, kind, page, options, limits" in `tests/pdfform.test.ts` | a test or a CI job |
| 42 | Map PDF fields the same way as Word blanks (propose, correct, confirm) | test "goes through the same steps as a Word form" in `tests/pdfform.test.ts` | a test or a CI job |
| 43 | Fill text fields | test "goes through the same steps as a Word form" in `tests/pdfform.test.ts` | a test or a CI job |
| 44 | Fill check boxes and radio groups by rule | test "a field takes only what it can take" in `tests/pdfform.test.ts` | a test or a CI job |
| 45 | Fill choice lists, refusing a value the list does not offer | test "a field takes only what it can take" in `tests/pdfform.test.ts` | a test or a CI job |
| 46 | Regenerate appearances so values show in every viewer | test "values show in any viewer" in `tests/pdfform.test.ts` | a test or a CI job |
| 47 | Optional flatten on output | test "flatten: the values stay on the page" in `tests/pdfform.test.ts` | a test or a CI job |
| 48 | Report for PDF fills, same shape as Word | test "goes through the same steps as a Word form" in `tests/pdfform.test.ts` | a test or a CI job |
| 49 | Detect an XFA form and refuse it in plain words | test "what cannot be read is refused in plain words" in `tests/pdfform.test.ts` | a test or a CI job |
| 50 | Detect an encrypted or signed PDF and refuse or warn | test "what cannot be read is refused in plain words" in `tests/pdfform.test.ts`; test "already signed" in `tests/pdfform.test.ts` | a test or a CI job |
| 51 | Made-up PDF examples: a tax-style form, an insurance-style application, a consent form | test "same bytes every time" in `tests/pdfform.test.ts`; `examples/pdf/consent-form.pdf` | a test or a CI job |
| 52 | Web screen: upload a PDF form and walk the same four steps | test "takes a fillable PDF through the same path" in `tests/server.test.ts`; a PDF form was taken through the screen in a real browser on 2026-11-21 | a test or a CI job |
| 53 | Command: `formfill add form.pdf` and `fill` | test "PDF-FORMS.md" in `tests/walkthrough.test.ts` | a test or a CI job |
| 54 | Docs: `docs/PDF-FORMS.md` with a walk-through | test "PDF-FORMS.md" in `tests/walkthrough.test.ts` | a test or a CI job |
| 55 | Blog draft: "PDF forms without retyping" | `docs/blog/pdf-forms-without-retyping.md` | a file exists (a draft, a decision, a note) |
| 56 | Read a PDF with no fields: find blanks printed as text (underscores, dotted runs, bracket boxes) with their pa... | test "printed lines, dots and boxes are found with their places" in `tests/pdfform.test.ts` | a test or a CI job |
| 57 | Label each flat blank from the words beside or above it | test "printed lines, dots and boxes are found with their places" in `tests/pdfform.test.ts` | a test or a CI job |
| 58 | Write a value at a blank's position, sized to fit its line | test "filled by writing on its lines" in `tests/pdfform.test.ts` | a test or a CI job |
| 59 | Shrink a value that is too long for its line, refuse one that still does not fit, and say so in the report | test "filled by writing on its lines" in `tests/pdfform.test.ts` | a test or a CI job |
| 60 | Tick boxes on flat PDFs | test "filled by writing on its lines" in `tests/pdfform.test.ts` | a test or a CI job |
| 61 | Place a signature image on a flat PDF | test "takes a signature picture on its line" in `tests/pdfform.test.ts` | a test or a CI job |
| 62 | Blank finder for comb fields (one box per letter) | test "takes a signature picture on its line" in `tests/pdfform.test.ts` | a test or a CI job |
| 63 | A page-image review step on the web screen: show each blank outlined on the page before confirming | test "the page view of a PDF" in `tests/page.test.ts`; test "the page view: each blank with its box" in `tests/server.test.ts` | a test or a CI job |
| 64 | Let the person add, move or delete a blank on that page view | test "the page view: each blank with its box" in `tests/server.test.ts`; test "the page view of a PDF" in `tests/page.test.ts` | a test or a CI job |
| 65 | Scanned forms: detect that a page is an image and say what is needed (OCR is not built in) | test "only a picture is called a scan" in `tests/pdfform.test.ts` | a test or a CI job |
| 66 | Optional OCR hook: a function the builder supplies, with one worked example | test "a scan can be read when the builder supplies an OCR function" in `tests/pdfform.test.ts` | a test or a CI job |
| 67 | Yearly form versions: compare a new version of a form with the confirmed one and carry over links that still m... | test "next year's form: links carry over" in `tests/pdfform.test.ts` | a test or a CI job |
| 68 | Refuse a fill when the form file's hash differs, with the carry-over offer | test "next year's form: links carry over" in `tests/pdfform.test.ts`; test "FLAT-PDFS.md" in `tests/walkthrough.test.ts` | a test or a CI job |
| 69 | Made-up examples: a certificate form in two yearly versions | test "next year's form: links carry over" in `tests/pdfform.test.ts`; `examples/pdf/certificate-2027.pdf` | a test or a CI job |
| 70 | Docs: `docs/FLAT-PDFS.md` | test "FLAT-PDFS.md" in `tests/walkthrough.test.ts` | a test or a CI job |
| 71 | Blog draft: "The form changed again this year" | `docs/blog/the-form-changed-again.md` | a file exists (a draft, a decision, a note) |
| 73 | Research task: read the licences of browser-use, Stagehand and Skyvern first-hand and record what to reuse and... | `docs/STATE-OF-THE-ART.md` | a file exists (a draft, a decision, a note) |
| 74 | Decide the approach (a browser extension, a driven browser, or both) in `docs/DECISIONS.md` | `docs/DECISIONS.md` | a file exists (a draft, a decision, a note) |
| 75 | Read a web page's form: every input with its label, kind, options and whether it is required | test "a contact form is read from its markup" in `tests/web.test.ts` | a test or a CI job |
| 76 | Classify fields that must never be filled: password, card number, security code, one-time code, CAPTCHA | test "passwords, one-time codes, card details and identity numbers are never planned for" in `tests/web.test.ts` | a test or a CI job |
| 77 | Map web fields to record fields with the same propose, correct, confirm flow | test "the same steps as a file: propose, confirm, then a plan" in `tests/web.test.ts` | a test or a CI job |
| 78 | A form signature per page (address plus field set) so a changed page needs a new yes | test "a changed page needs a new yes" in `tests/web.test.ts` | a test or a CI job |
| 79 | Dry run: show what would go into each field without touching the page | test "the same steps as a file: propose, confirm, then a plan" in `tests/web.test.ts`; test "there is no way to submit" in `tests/web.test.ts` | a test or a CI job |
| 80 | Made-up local test site: contact form, sign-up form, multi-step application, a form inside a frame | test "a contact form is read from its markup" in `tests/web.test.ts`; test "a form inside a frame on the same site is read" in `tests/web.test.ts` | a test or a CI job |
| 81 | Handle selects, radios, check boxes and date pickers in the reading step | test "a multi-step page is one form per step" in `tests/web.test.ts` | a test or a CI job |
| 82 | Handle multi-step forms in the reading step: one map per step | test "a multi-step page is one form per step" in `tests/web.test.ts` | a test or a CI job |
| 83 | Detect a CAPTCHA or bot check and stop with a plain message | test "a sign-in form and a page with a CAPTCHA stop FormFill" in `tests/web.test.ts` | a test or a CI job |
| 84 | Detect a sign-in wall and stop: the person signs in themself | test "a sign-in form and a page with a CAPTCHA stop FormFill" in `tests/web.test.ts` | a test or a CI job |
| 85 | Report shape for web fills: each field, value, source, and what was skipped and why | test "the same steps as a file: propose, confirm, then a plan" in `tests/web.test.ts`; test "a value a field cannot take is refused in the plan" in `tests/web.test.ts` | a test or a CI job |
| 86 | Docs: `docs/WEB-FORMS.md` (reading and mapping only) | test "WEB-FORMS.md" in `tests/walkthrough.test.ts` | a test or a CI job |
| 87 | Security review of the reading step against hostile pages (hidden fields, instructions in the page text) | test "a page that gives orders changes nothing" in `tests/web.test.ts`; test "a page that gives orders, hides fields with a style sheet" in `tests/inpage.test.ts`; `SECURITY.md` | a test or a CI job |
| 88 | Blog draft: "A form filler that will not press submit" | `docs/blog/a-form-filler-that-will-not-press-submit.md` | a file exists (a draft, a decision, a note) |
| 89 | Type text, list, choose-one, tick box and date values into a page from a confirmed plan (proven in a simulated... | test "a plan is typed into the page" in `tests/inpage.test.ts`; test "radio groups and date and number boxes" in `tests/inpage.test.ts` | a test or a CI job |
| 90 | The typing code cannot submit, click or press a key: the code for those is not in it | test "nothing in the typing code can submit, click or press a key" in `tests/inpage.test.ts`; test "a plan is typed into the page" in `tests/inpage.test.ts` | a test or a CI job |
| 91 | Nothing on a page can stand in for the person: a page that prints an instruction to submit, or names a hidden ... | test "a page that gives orders, hides fields with a style sheet" in `tests/inpage.test.ts`; test "a page that gives orders changes nothing" in `tests/web.test.ts` | a test or a CI job |
| 92 | Hidden and honeypot fields are never filled | test "a plan is typed into the page" in `tests/inpage.test.ts`; test "a page that gives orders, hides fields with a style sheet" in `tests/inpage.test.ts` | a test or a CI job |
| 93 | Fields the map did not cover are left alone and listed | test "radio groups and date and number boxes" in `tests/inpage.test.ts`; test "the same steps as a file" in `tests/web.test.ts` | a test or a CI job |
| 94 | File upload fields: left for the person, listed in the report | test "checked again at the moment of typing" in `tests/inpage.test.ts`; test "a multi-step page is one form per step" in `tests/web.test.ts` | a test or a CI job |
| 95 | Multi-step forms: each step is its own form with its own map and its own plan; FormFill never moves from one s... | test "a multi-step page is one form per step" in `tests/web.test.ts`; test "radio groups and date and number boxes" in `tests/inpage.test.ts` | a test or a CI job |
| 96 | Validation errors on the page are read back into the report | test "what the page itself says is wrong is read back" in `tests/inpage.test.ts` | a test or a CI job |
| 99 | Plans for many records at once: one plan per record and a summary of how many need a look; nothing is typed or... | test "a batch is a plan per record with a summary" in `tests/web.test.ts` | a test or a CI job |
| 100 | Rate limit and politeness: a delay between pages, and respect for a site's terms noted in the docs | test "a pause is kept between requests to one site" in `tests/web.test.ts`; `docs/WEB-FORMS-SAFETY.md` | a test or a CI job |
| 101 | Never store what was typed into a refused field kind, and never log page content with personal data | test "nothing a refused field would have held is kept" in `tests/web.test.ts` | a test or a CI job |
| 102 | Made-up examples: a supplier registration, a job application, a change-of-address form | test "two more made-up pages" in `tests/web.test.ts`; test "a multi-step page is one form per step" in `tests/web.test.ts` | a test or a CI job |
| 103 | Docs: update `docs/WEB-FORMS.md` with filling and the yes | test "WEB-FORMS.md" in `tests/walkthrough.test.ts` | a test or a CI job |
| 105 | Blog draft: "Fill, show, wait" | `docs/blog/fill-show-wait.md` | a file exists (a draft, a decision, a note) |
| 106 | When a linked field is empty, ask the person for the value instead of only reporting it | test "can be typed in by a person" in `tests/form.test.ts`; test "used as a person uses it" in `tests/page.test.ts`; test "the command takes typed answers" in `tests/walkthrough.test.ts` | a test or a CI job |
| 107 | Values a person typed are marked as typed by them in the report, with the time | test "can be typed in by a person" in `tests/form.test.ts` | a test or a CI job |
| 108 | Offer to save a typed value back to a CSV or JSON source, never silently | test "saved back into the records" in `tests/records.test.ts`; test "the command takes typed answers" in `tests/walkthrough.test.ts` | a test or a CI job |
| 109 | Simple guided questions for a form: one page of the missing values in the form's order | test "used as a person uses it" in `tests/page.test.ts`; test "the screen asks for what the record lacks" in `tests/server.test.ts` | a test or a CI job |
| 110 | Batch fill with a summary: how many ready, how many need a look, and why | test "a batch of fifty" in `tests/batch.test.ts` | a test or a CI job |
| 111 | One zip of a batch: files, reports and the summary | test "one zip holds every filled file" in `tests/batch.test.ts` | a test or a CI job |
| 112 | Resume a batch after a stop | test "a batch can be resumed, and narrowed" in `tests/batch.test.ts` | a test or a CI job |
| 113 | Record filters: fill only the rows that match a rule | test "a batch can be resumed, and narrowed" in `tests/batch.test.ts` | a test or a CI job |
| 114 | Field transforms in the map: join fields, and take part of a field (a first name from a full name, the last fo... | test "part of a field: the first word" in `tests/v3.test.ts` | a test or a CI job |
| 115 | Computed values with a stated formula (a total, a date plus days) | test "values worked out from the record" in `tests/form.test.ts` | a test or a CI job |
| 116 | A record made from several sources joined on a key | test "records from two sources are joined on a key" in `tests/batch.test.ts`; test "RECORDS.md: its commands run" in `tests/walkthrough.test.ts` | a test or a CI job |
| 117 | More sources: Excel sheets | test "an Excel sheet is read" in `tests/batch.test.ts` | a test or a CI job |
| 118 | More sources: Postgres and MySQL through their drivers, as documented examples | test "examples/${file}.ts runs" in `tests/walkthrough.test.ts` | a test or a CI job |
| 119 | More sources: a Google Sheet through a builder-supplied fetch, documented | test "examples/${file}.ts runs" in `tests/walkthrough.test.ts` | a test or a CI job |
| 120 | Docs: `docs/RECORDS.md` covering every source | test "RECORDS.md: its commands run" in `tests/walkthrough.test.ts`; test "examples/${file}.ts runs" in `tests/walkthrough.test.ts` | a test or a CI job |
| 121 | Blog draft: "One form, five hundred rows, one page to check" | `docs/blog/one-form-five-hundred-rows.md` | a file exists (a draft, a decision, a note) |
| 122 | An append-only log: who added a form, who confirmed which map, who filled what, when | test "the log says who added a form" in `tests/audit.test.ts`; test "a line changed or taken out later is found" in `tests/audit.test.ts`; test "lets the log be read and has no way to change it" in `tests/audit.test.ts` | a test or a CI job |
| 123 | Each report carries the map version and the form's hash | test "every report carries the form's and the map's versions" in `tests/audit.test.ts` | a test or a CI job |
| 124 | Verify command: given a filled file and its report, say whether they still match | test "every report carries the form's and the map's versions" in `tests/audit.test.ts`; test "AUDIT.md: the log is written as the page says" in `tests/walkthrough.test.ts` | a test or a CI job |
| 125 | Sign-in for the web screen (local accounts first) | test "accounts: only a salted hash is stored" in `tests/auth.test.ts`; test "the web screen needs a sign-in" in `tests/auth.test.ts`; test "the page with accounts" in `tests/page.test.ts` | a test or a CI job |
| 126 | Roles: who may upload, who may confirm a map, who may fill | test "each role does only its own work" in `tests/auth.test.ts` | a test or a CI job |
| 127 | Two-person rule option: one person proposes a map change, another confirms | test "the two-person rule" in `tests/auth.test.ts` | a test or a CI job |
| 128 | Storage behind an interface: files and SQLite are built; Postgres is for a builder to write against the interf... | test "are kept and read back" in `tests/storage.test.ts` | a test or a CI job |
| 129 | File locking so two people cannot lose each other's change | test "two people cannot lose each other's change" in `tests/audit.test.ts` | a test or a CI job |
| 130 | A REST API with keys for builders | test "a program's key: shown once" in `tests/auth.test.ts`; `docs/openapi.json` | a test or a CI job |
| 131 | Webhooks: form filled, map changed | test "another program is told when a form is filled" in `tests/audit.test.ts` | a test or a CI job |
| 132 | Retention settings: delete filled files after a set time | test "old filled files can be swept away" in `tests/audit.test.ts` | a test or a CI job |
| 133 | Docker image and compose file (not run on the build laptop; proven in CI run 44944180556) | CI job `docker`; `Dockerfile` | a test or a CI job |
| 134 | Docs: `docs/DEPLOY.md` and `docs/AUDIT.md`. Every command in AUDIT.md runs in a test. In DEPLOY.md the image b... | test "AUDIT.md: the log is written as the page says" in `tests/walkthrough.test.ts`; test "AUDIT.md: what its log table shows" in `tests/walkthrough.test.ts`; CI job `docker`; `docs/DEPLOY.md` | a test or a CI job |
| 137 | Blog draft: "Who filled this, and from what" | `docs/blog/who-filled-this.md` | a file exists (a draft, a decision, a note) |
| 138 | Research task: read the DocuSeal and Documenso API docs and licences first-hand | `docs/STATE-OF-THE-ART.md` | a file exists (a draft, a decision, a note) |
| 139 | E-signature hand-off interface: send a filled file with signer details, get a status back | test "sending for signature needs a person's yes" in `tests/handoff.test.ts` | a test or a CI job |
| 142 | Signature places in the map: a signing blank can name who signs | test "signing places name who signs" in `tests/handoff.test.ts` | a test or a CI job |
| 143 | Email hand-off through the builder's own mail function, never sent without a yes | test "email and storage hand-offs go through the builder's own functions" in `tests/handoff.test.ts` | a test or a CI job |
| 144 | Save-to hand-offs: a folder, S3-style storage | test "email and storage hand-offs go through the builder's own functions" in `tests/handoff.test.ts` | a test or a CI job |
| 145 | A print-ready PDF pack: several filled forms merged in order | test "several filled PDFs become one pack" in `tests/handoff.test.ts` | a test or a CI job |
| 146 | PDF/A output option where the engine supports it | test "a plain PDF sent back instead is refused" in `tests/pdf.test.ts` | a test or a CI job |
| 147 | Zapier, Make and n8n recipes as docs (calls to the REST API) | test "recipe's two requests fill a form" in `tests/client.test.ts` | a test or a CI job |
| 148 | A small JavaScript client for the REST API | test "the JavaScript client" in `tests/client.test.ts` | a test or a CI job |
| 149 | A Python client for the REST API | test "the Python client" in `tests/client.test.ts` | a test or a CI job |
| 150 | Model choice: allow other model providers for the proposal step behind one interface | test "a proposer of your own" in `tests/handoff.test.ts` | a test or a CI job |
| 151 | A local-model option for the proposal step, documented | test "a proposer of your own" in `tests/handoff.test.ts`; `docs/HANDOFFS.md` | a test or a CI job |
| 152 | Docs: `docs/HANDOFFS.md`. Its code blocks are illustrations, not run as written; the same calls are exercised ... | `docs/HANDOFFS.md`; test "sending for signature needs a person's yes" in `tests/handoff.test.ts` | a test or a CI job |
| 153 | Blog draft: "From a row to a signed PDF" | `docs/blog/from-a-row-to-a-signed-pdf.md` | a file exists (a draft, a decision, a note) |
| 154 | Healthcare pack: a referral letter, a prior-authorization request form and a consent form, all made up | test "fills from its record with nothing left to explain" in `tests/packs.test.ts`; test "the clauses go the way the record says" in `tests/packs.test.ts` | a test or a CI job |
| 155 | Research task: healthcare referrals and prior-authorization forms; what Da Vinci PAS covers and what stays on ... | `docs/STATE-OF-THE-ART.md` | a file exists (a draft, a decision, a note) |
| 156 | FHIR input: read a Patient and Coverage bundle (synthetic data) as a record | test "a FHIR bundle of synthetic data" in `tests/batch.test.ts` | a test or a CI job |
| 157 | A plain note with the healthcare examples that FormFill is not certified for anything and is not a payer's aut... | test "the gallery page lists every pack" in `tests/packs.test.ts`; `docs/PACKS.md` | a test or a CI job |
| 158 | HR pack: offer letter, contract with optional clauses, new-starter form | test "fills from its record with nothing left to explain" in `tests/packs.test.ts` | a test or a CI job |
| 159 | HR docs: what an electronic I-9 system must do by rule, and what FormFill does and does not cover | `docs/HR-NOTES.md` | a file exists (a draft, a decision, a note) |
| 160 | Finance pack: account opening form, direct debit style mandate, loan application | test "fills from its record with nothing left to explain" in `tests/packs.test.ts` | a test or a CI job |
| 161 | Insurance pack: a certificate-style form in two yearly versions (made up, not ACORD's own): done as the flat P... | test "next year's form: links carry over" in `tests/pdfform.test.ts` | a test or a CI job |
| 162 | Legal pack: an engagement letter, a court-style form, a notice with optional clauses | test "fills from its record with nothing left to explain" in `tests/packs.test.ts` | a test or a CI job |
| 163 | Customer service pack: complaint reply, refund confirmation, account change letter | test "fills from its record with nothing left to explain" in `tests/packs.test.ts` | a test or a CI job |
| 164 | Research task: customer-service letters and case systems | `docs/STATE-OF-THE-ART.md` | a file exists (a draft, a decision, a note) |
| 165 | Education and public-sector pack: enrolment form, permit application | test "fills from its record with nothing left to explain" in `tests/packs.test.ts` | a test or a CI job |
| 166 | Consumer pack: a personal set (job application, club membership, change of address) | test "fills from its record with nothing left to explain" in `tests/packs.test.ts` | a test or a CI job |
| 167 | A gallery page in the docs listing every example with its report | test "the gallery page lists every pack" in `tests/packs.test.ts` | a test or a CI job |
| 168 | Use-case pages for each pack, with the enterprise and the consumer angle | test "the gallery page lists every pack" in `tests/packs.test.ts`; `docs/PACKS.md` | a test or a CI job |
| 170 | Blog drafts: one per pack (six files) | test "each pack has a draft post" in `tests/packs.test.ts` | a test or a CI job |
| 171 | Stand-in proposer for Spanish, French, German, Portuguese and Hindi labels | test "Spanish, French, German, Portuguese or Hindi" in `tests/propose.test.ts` | a test or a CI job |
| 172 | Right-to-left forms (Arabic, Hebrew): read and fill | test "Arabic and Hebrew" in `tests/languages.test.ts` | a test or a CI job |
| 173 | CJK forms: read and fill, with the font limits stated | test "Japanese, Chinese and Korean" in `tests/languages.test.ts` | a test or a CI job |
| 174 | Translate the web screen's wording: a strings file and two languages | test "no wording on the page is hard-coded" in `tests/page.test.ts`; test "a person picks Spanish" in `tests/page.test.ts` | a test or a CI job |
| 175 | Web screen accessibility, first pass: every control named, changes announced, the PDF page view reachable by k... | test "used as a person uses it" in `tests/page.test.ts`; test "the page view of a PDF" in `tests/page.test.ts`; `docs/ACCESSIBILITY.md` | a test or a CI job |
| 176 | Phone-width pass on every screen, including the page view | `docs/proof/phone-2-map.png`; `scripts/phone-pictures.ts` | a file exists (a draft, a decision, a note) |
| 177 | Speed: a 200-page form and a 10,000-row CSV, measured | `docs/PERFORMANCE.md`; `examples/measure.ts` | a file exists (a draft, a decision, a note) |
| 178 | Stream large CSV files instead of reading them whole | test "a large CSV is read one record at a time" in `tests/records.test.ts`; test "wherever a piece ends" in `tests/records.test.ts` | a test or a CI job |
| 179 | Memory and time limits on uploads, with a zip-bomb test | test "built to swell on unpacking is refused" in `tests/hardening.test.ts` | a test or a CI job |
| 180 | Fuzz the Word reader with broken files | test "three hundred damaged Word files" in `tests/hardening.test.ts`; test "damaged Word XML inside a sound zip" in `tests/hardening.test.ts` | a test or a CI job |
| 181 | Fuzz the PDF reader with broken files | test "two hundred damaged PDFs" in `tests/hardening.test.ts` | a test or a CI job |
| 182 | Property tests: a fill never changes a paragraph that holds no blank | test "every paragraph that holds no blank comes back byte for byte" in `tests/hardening.test.ts` | a test or a CI job |
| 183 | Windows and Linux runs of the full test suite in CI | CI job `windows`; CI job `test` | a test or a CI job |
| 184 | Docs: `docs/LANGUAGES.md` and `docs/ACCESSIBILITY.md` | `docs/LANGUAGES.md`; `docs/ACCESSIBILITY.md` | a file exists (a draft, a decision, a note) |
| 185 | Blog draft: "Forms are not only in English" | `docs/blog/forms-are-not-only-in-english.md` | a file exists (a draft, a decision, a note) |
| 186 | Write the library reference (`docs/LIBRARY.md`) from the code, every exported name with a sentence (the freeze... | test "the library reference lists every exported name" in `tests/docs.test.ts` | a test or a CI job |
| 187 | A stability promise: what will not change within 1.x | `README.md` | a file exists (a draft, a decision, a note) |
| 188 | Outside security review, or a written self-review if none is arranged | `docs/SECURITY-REVIEW.md` | a file exists (a draft, a decision, a note) |
| 189 | Fix every finding marked high | test "two people saving one form" in `tests/hardening.test.ts`; test "a file sent twice" in `tests/hardening.test.ts`; test "files and pages built to hold" in `tests/hardening.test.ts`; test "answers nobody once its last account is gone" in `tests/hardening.test.ts` | a test or a CI job |
| 190 | Dependency and licence audit, with an SBOM file | CI job `test`; the licence list in the README was read from `npm sbom` on 2026-11-21 | a test or a CI job |
| 194 | A recorded demo script (the steps, for the owner to record) | `docs/DEMO-SCRIPT.md` | a file exists (a draft, a decision, a note) |
| 195 | Compare again with the state of the art and update the file | `docs/STATE-OF-THE-ART.md` | a file exists (a draft, a decision, a note) |
| 196 | Contributor guide refresh, issue templates, a good-first-issues list | `.github/ISSUE_TEMPLATE/form-not-read-right.md`; `docs/GOOD-FIRST-ISSUES.md`; `.github/PULL_REQUEST_TEMPLATE.md` | a file exists (a draft, a decision, a note) |
<!-- evidence:end -->
