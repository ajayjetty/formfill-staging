# Known issues

What FormFill does not do, or has not been proven to do. Stated plainly so nobody finds out the hard way.

## Limits by design

- **Word `.docx` forms and PDF forms with fields.** Flat PDFs (no fields) are filled only where their blanks are printed as text: see `docs/FLAT-PDFS.md`. No scans, no XFA forms, no old `.doc` files, no Google Docs (export to `.docx` first). Forms on websites can be read, mapped and planned; the code that types a plan into a page has run only in a simulated page, and the browser extension has never been loaded in a browser. See `docs/WEB-FORMS.md` (static HTML only from the command, tested on a made-up site only). FormFill never submits a page. PDF limits are listed in `docs/PDF-FORMS.md`: field names rather than printed labels, Western European letters only, no clauses, repeats or pictures, and no PDF made by another program tested yet.
- **A blank is found only if it is printed as one**: underscores, `[ ]`, `( )` holding spaces, a name in `< >` or `{ }`, or an empty table cell beside a label. A bare label with nothing after it ("Use:"), or a name in round brackets ("(Start Date)"), is not found. Retype it as a line of underscores or a `{name}`.
- **Body, headers, footers, footnotes and endnotes.** Blanks in text boxes, shapes and comments are not found or filled. Optional clauses work in the body only.
- **Values go in as the record has them unless the link asks for a format** (a long, short or ISO date; money in a currency; a number with set decimals; capitals or lower case). A date like "03/04/2027" is not read, because it could be either order: it goes in as written and is flagged. A value that repeats what the form prints around the blank ("$" before it, "days" after it) drops the repeat, and the report says so.
- **Clause rules are plain.** A rule holds when all its conditions hold, or, set to "any", when one does (the "any" setting is in the library and the form file; the command and the screen write "all" rules, and two rules for one clause act as "either"). `includes` tests a list field for a whole item; there is no search inside words. A clause may sit inside another and goes when the outer one goes.
- **Clause markers are typed into the Word file by you.** Nothing guesses which paragraphs are optional.

## Things that can surprise you

- **Word's own content controls, text form fields and mail-merge fields are read as blanks**, by the name their author gave them. In the filled file the control or field is gone and plain text stands in its place. Drop-down and check-box controls are left alone. This was written from the file format's specification and tested on markup built to it, not yet on files saved by Word.
- **Pictures** (signatures, logos) go into body blanks only, as PNG or JPEG, at a set width. The web screen cannot supply them yet: use `fill --pictures <folder>` or the library. The result is checked by its structure and by a LibreOffice conversion in CI; nobody has looked at one in Word.
- **Tick boxes** are set from the command (`--tick`) or the library; the web screen shows such a link but cannot create one yet.
- **Repeating parts take their values from the list's items by name**, not from the map, so they are not formatted and have no per-value line in the report (the report says how many were written and from which field). A blank that sits straight under a repeating table and is named only by the line above it may not be found again after the table has grown; give it words of its own.
- **Two blanks that read the same** ("Days: ____" on two lines with nothing else to tell them apart) cannot be confirmed. Give each different words beside it and upload again.
- **In a table, only the empty cell straight after a cell with text is a blank.** A second empty cell in the same row is taken as a spacer, so a row with one label and two value cells gives one blank. An unfilled cell prints a line of underscores; mark a cell "not a blank" to keep it empty.
- **The stand-in proposer is a word matcher.** It reads English labels, plus a short list of common form words in Spanish, French, German, Portuguese and Hindi. It will link "Date" to the date of the fill and anything with "signature" to signing, and it can be wrong. It exists so the demo and tests run with no key. Read every line before you confirm. See `docs/LANGUAGES.md`.
- **The date of the fill** is written in US long style ("November 20, 2026") unless you choose another (`--date-locale en-GB`, or the "Dates as" list on the web screen). Dates that come from your records go in exactly as the record has them.
- **Tracked changes are accepted** whenever a form is read or filled (struck words go, added words stay), and every report says so. A tracked joining of two paragraphs is not applied.

## Not yet proven

- **PDF output is proven with LibreOffice on Linux only**, in this repository's CI, on the three example forms. It has not been run on macOS or Windows, or with Gotenberg. Nobody has yet looked at the PDFs by eye. A font your machine lacks will be swapped and lines can move.
- **The real model path has never been run against a live key here.** The request is checked against the SDK's types and the answer handling is tested with canned answers. The first run on your key is the first live run. There is no automatic fallback if the model declines; you get a plain error and can link by hand.
- **No form saved by Microsoft Word or Google Docs is tested yet.** The tests cover the three example forms built by this project's own code, and twelve made-up forms in `examples/corpus/` saved as `.docx` by a different writer (macOS `textutil`). That writer drops tables, so tables are tested only on this project's own files. The engine was used on real forms before it was lifted, but none is in this repository.
- **Filled files were checked by reading their text back**, with the project's own reader and with macOS `textutil`. They were not opened in Microsoft Word on the build machine.
- **Speed has been measured once**, on generated files: see `docs/PERFORMANCE.md`. A long form saved by Word, PDF forms, and files of millions of rows have not been measured. A CSV is read whole into memory.

## The web screen and storage

- **Sign-in is optional and basic.** With no accounts the screen is for one person on this machine. With accounts there are roles and an optional two-person rule, but no HTTPS, no password reset and no single sign-on, and the sign-in form has not been looked at in a browser yet (the server side is tested). See `SECURITY.md`.
- **The web screen takes CSV and JSON files only.** API and database sources are for the library and the command.
- **Forms are kept as plain files.** A save made from a copy older than the one on file is refused ("changed by someone else"), so one person's change cannot silently overwrite another's; there is no merging. Filled files stay until you remove them: `formfill sweep --days N` removes old ones.
- **Uploads are limited to 25 MB.**
- **Node 22 prints an "experimental" warning** when the built-in SQLite source is used.

## Checks of the quality standard that fail today

The project is checked against an 84-point standard. Each check, its evidence and where it stands is in [quality/EVIDENCE.md](quality/EVIDENCE.md); the audit is in [QUALITY-AUDIT.md](QUALITY-AUDIT.md). Every check that is not a full pass is listed here by its id. "Part" means some of it is met and the rest is not.

Rules of the code:

- **A4, fails. Words decide meaning in three files.** The stand-in proposer (`src/propose.ts`) matches the words of a blank's label against field names to suggest a link. The never-fill rules for web pages (`src/web.ts`, `src/inpage.ts`) read a field's name and label for words like "password" and "card number". The first only suggests and a person confirms; the second only ever refuses a field. Both are still word matching. What to do: nothing to work around; whether to replace them is the owner's decision.
- **A3, fails. Unused code has not been looked for with a tool.** What to do: run `npx knip` yourself.
- **A7, part.** Settings come from the environment and are read in one file. But forms and the log are kept in a folder on the server's own disk, and the log is a file, not standard output. What to do: put the data folder on a disk that is backed up; run one server per data folder.
- **B4 and B6, part.** Bad input is refused in plain words where it has been tested (uploads, records, damaged files, a model's answer). There is no written schema per route, not every route has its own bad-input test, and nothing tests what an unexpected failure shows.
- **J1, part.** The log says what changed, from what, to what, who and when, and a line caused through the web server carries its request's id. A change made with the command or the library carries no request id: there is no request.
- **J2 and J3, part.** Each model call is logged with the model, the size of the request and answer, and the time taken. No cost in money is recorded, because no price is on file and none is invented. No real call has been made, so no real figure exists. Fill times are in `docs/PERFORMANCE.md`; the median and slow end per task are not.
- **J5, part.** `/api/health` answers, and a PDF conversion and an API read each have a time limit. Nothing tests a model call that hangs.
- **J6, fails.** There is no trace export.
- **K1 and K2, part and fails.** A data folder saved on 2026-11-21 is kept in the tests and must stay readable. Nothing older is tested, the stored form carries no format number, and there is no `UPGRADING.md`. Nothing has been released, so there is nothing yet to upgrade from.
- **K4 and K5, fail.** No restore drill has been run and there is no release to roll back. What to do: back up the data folder; it is plain files.
- **H6, fails.** There is no export or erase of one person's data. FormFill keeps forms, maps, filled files and a log; your records stay where they are. Filled files older than a number of days can be swept (`sweep`), and that is a true delete.

The model:

- **C6, D1, D2, D3, D4, D5, D6, D7, F7, fail; E3 and F1, part. Nothing here has been run against a real model.** There is no eval set, no recorded run, and no test of a real model being told to misbehave by the words of a form. What is tested is what would be sent (blank labels and field names, never values) and that whatever comes back is checked before use. What to do: treat a model's proposal as a draft, which the confirm step already makes you do.

Secrets, names, supply chain:

- **H1, fails.** The history has not been scanned with a secrets tool (`gitleaks` is not installed on the build machine). The project's own scan of the working files is clean.
- **H4 and C5, fail and part.** There is no name check with a word list kept outside the repository. The in-repo scan for real-looking names, phone numbers and keys passes.
- **H5, part.** The log never holds a record's values and a key in an address is not repeated in an error. Nothing tests everything the server prints.
- **I4, part; I5, I6, I7, fail.** A list of what ships (SBOM) is made in CI. Nothing has been released, signed or scored.

Docs and the screen:

- **L5, part.** Links between this repository's own files are checked by a test. Links to outside sites are not.
- **L6, part.** No maintainer is named yet.
- **M1, M2, M3, fail.** The web screen has not been run through an accessibility checker. Its tests drive it in a simulated page; it was looked at by hand in a browser once, with no keyboard walk written down and no contrast measured. See `docs/ACCESSIBILITY.md`.
- **N3, fails.** The owner has not yet read this file against the full list.

Two things that pass with a stated exception:

- **F4.** Every hand-off needs a person's yes for that file and that destination. A webhook, if the operator sets one up, is told of each fill without a yes per message. It carries the log line and never a record's values.
- **K3.** Removing a form moves it aside and can be undone. `sweep` truly deletes filled files older than the number of days the operator gives, and logs that it did.

