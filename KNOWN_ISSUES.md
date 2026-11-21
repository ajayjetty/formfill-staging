# Known issues

What FormFill does not do, or has not been proven to do. Stated plainly so nobody finds out the hard way.

## Limits by design

- **Word `.docx` forms only.** No PDF forms, no old `.doc` files, no Google Docs (export to `.docx` first).
- **A blank is found only if it is printed as one**: underscores, `[ ]`, `( )` holding spaces, a name in `< >` or `{ }`, or an empty table cell beside a label. A bare label with nothing after it ("Use:"), or a name in round brackets ("(Start Date)"), is not found. Retype it as a line of underscores or a `{name}`.
- **Body text only.** Blanks in headers, footers, text boxes, footnotes and comments are not found or filled.
- **Values go in as the record has them.** No date or number formatting. The one change made: a value that repeats what the form prints around the blank ("$" before it, "days" after it) drops the repeat, and the report says so.
- **A value with line breaks** goes in as one run of text; the breaks do not become new lines in Word.
- **Clause rules are simple.** All conditions of a rule must hold. There is no "contains". Two rules for one clause act as "either". Clauses cannot be nested.
- **Clause markers are typed into the Word file by you.** Nothing guesses which paragraphs are optional.

## Things that can surprise you

- **Two blanks that read the same** ("Days: ____" on two lines with nothing else to tell them apart) cannot be confirmed. Give each different words beside it and upload again.
- **Every empty table cell to the right of a cell with text is treated as a blank**, including a spacer cell. Mark such a cell "by hand". An unfilled cell prints a line of underscores in the filled file.
- **The stand-in proposer is a word matcher, in English.** It will link "Date" to the date of the fill and anything with "signature" to signing, and it can be wrong. It exists so the demo and tests run with no key. Read every line before you confirm.
- **The date of the fill** is written in US long style ("November 20, 2026"). The library takes a `dateLocale`; the command and the web screen do not have a setting for it yet.
- **Forms with tracked changes** are untested. Accept or reject the changes in Word first.

## Not yet proven

- **PDF output was not run on the machine this was built on**: it had no converter installed. The conversion code is lifted from the engine it came from and is tested here only against a stand-in converter. Check a PDF yourself after installing LibreOffice or Gotenberg. A font your machine lacks will be swapped and lines can move.
- **The real model path has never been run against a live key here.** The request is checked against the SDK's types and the answer handling is tested with canned answers. The first run on your key is the first live run. There is no automatic fallback if the model declines; you get a plain error and can link by hand.
- **Only generated example forms are tested.** The three forms in `examples/` are built by code to be awkward in known ways (split runs, tabs, tables, two blanks on a line). Forms saved by Microsoft Word, Google Docs and LibreOffice have more variety than that. The engine was used on real forms before it was lifted, but this repository's tests do not include any.
- **Filled files were checked by reading their text back**, with the project's own reader and with macOS `textutil`. They were not opened in Microsoft Word on the build machine.
- **Large forms and large record sets** are untested for speed. A CSV is read whole into memory.

## The web screen and storage

- **No sign-in, one person, this machine only.** See `SECURITY.md`.
- **The web screen takes CSV and JSON files only.** API and database sources are for the library and the command.
- **Forms are kept as plain files with no locking.** Two people changing one form's map at the same moment can lose a change.
- **Uploads are limited to 25 MB.**
- **Node 22 prints an "experimental" warning** when the built-in SQLite source is used.
