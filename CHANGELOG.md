# Changelog

## 0.1.0 (not tagged yet: waits for the owner's hand test, task 19)

First cut of FormFill as a tool of its own.

**Proven by tests**
- Reads a Word form and finds its blanks from the layout: underscores, boxes, names in brackets or braces, empty table cells beside a label. Body, headers and footers.
- Proposes a map with a stand-in matcher (no key). A person confirms it once; a fill is refused until then, after any change, and for any file that is not the one confirmed.
- Fills from one record with no model call. Optional clauses by plain rules. A report of every blank, its value and its source, problems first.
- Record sources: CSV, JSON, an API call, a SQLite table or query, any database through your own driver.
- Dates in a chosen style, line breaks in values, a "not a blank" mark for ruled lines and spacer cells.
- A command (`formfill`), including `check` and `demo`, and a web screen for one person on one machine.
- The package installs from its tarball and runs (`npm run pack-check`).
- Twelve made-up forms saved by a different writer read and fill correctly.

**Not proven**
- PDF output: no converter on the build machine. `tests/pdf.test.ts` proves it wherever LibreOffice or Gotenberg is present.
- The model proposal on a live key.
- Forms saved by Microsoft Word or Google Docs.
