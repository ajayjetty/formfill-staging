# Changelog

## 0.1.0 (not tagged yet: waits for the owner's hand test, task 19)

First cut of FormFill as a tool of its own.

**To go back from this version:** there is no earlier release. Remove the package; your data folder is plain files and stays as it is. See `UPGRADING.md`.

**Fixed (2026-11-24)**
- A CSV report names the line each record starts on. A blank line or a quoted cell spanning lines no longer shifts the row numbers after it.
- A CSV row with more cells than the first row has columns is refused, and its line is named. The extra cells used to be dropped without a word.
- A model answer that is not readable JSON gives a plain error, not a raw parse error.
- A model that answers the same blank twice: the first answer is kept and a note says so. The second used to replace the first silently.

**Added (2026-12-03, branch `devtool`)**
- The form filler tool for developers: `inspect` and `fillWith`, refusals with stable codes, and `formfill json` for any language. See `docs/DEVELOPERS.md`.

**Added (2026-12-03, branch `quote`)**
- Quote: `formfill quote` and `priceQuote` price a job from your own rate card, in whole cents, and fill a quote form with it. Every price names its rate card row; anything that cannot be priced stops the quote. See `docs/QUOTE.md`.

**Fixed (2026-11-29, branch `main-fixes`)**
- Numbers and dates are read only when the whole value is one; sums and clause rules read them the same way.
- A tick box is ticked or left only on a yes or a no. A named content control around a part of a form keeps its words. A struck table row goes. A text box is read once. A repeated item's value is never read as a placeholder.
- A flat PDF with blanks printed sideways is refused. One bad record no longer stops a batch, and colliding names get files of their own.
- Replacing a form keeps the old file. One damaged form no longer hides the others. Blank rows survive a save to CSV.
- Never-fill rules see `userPassword` and agree between the reader and the typing code. A date box linked to today gets the local day.
- A CSV in another encoding, or split by semicolons or tabs, is refused in words. Excel dates are dates, and an empty text no longer shifts the ones after it. A value Word cannot hold is flagged, not written.

**Added (2026-12-04, merged into `main` on 2026-12-08)**
- A blank can take part of a field: the first or last words or letters.
- Forms can be kept in one SQLite file, or in a storage of your own.
- Clients for JavaScript and Python, and recipes for Zapier, Make and n8n. The server takes records as plain JSON.
- PDF/A output. Right-to-left, Chinese, Japanese and Korean forms. The web screen in Spanish. Large CSV files read a piece at a time.

**Fixed (2026-12-04, merged into `main` on 2026-12-08)**
- Changes to a form take turns: two saves at the same moment no longer lose one, and two forms of one name no longer overwrite each other.
- A hand-off asked for twice at the same moment goes once.
- A damaged Word file is refused, and a page or form built to hold the reader no longer does.
- A server others can reach answers nobody once its last account is gone. It can listen on any address.

**Docs (2026-11-23)**
- README rebuilt so anyone can start from it: who it is for, a screenshot, configuration, how it works, limits, roadmap. Issue form for feature ideas added.

**Changed by the quality audit of 2026-11-21** (see `QUALITY-AUDIT.md`)
- A hand-off takes only an `approval` made with `approve(who, file, destination)`; the name-only `approvedBy` is gone. Every hand-off needs a `ledger`, and the same file cannot go to the same place twice.
- Removing a form moves it aside; `restore` brings it back.
- `docxToPdf` throws `PdfFailed` when a converter is set up and fails. Null now means only that none is set up.
- A stored form is checked when it is read back; a typed value over the limit is refused, not cut.
- The log lists what changed in a map, records each model call, and carries a request id for changes made through the web server.

**Proven by tests**
- Reads a Word form and finds its blanks from the layout: underscores, boxes, names in brackets or braces, empty table cells beside a label. Body, headers and footers.
- Proposes a map with a stand-in matcher (no key). A person confirms it once; a fill is refused until then, after any change, and for any file that is not the one confirmed.
- Fills from one record with no model call. Optional clauses by plain rules. A report of every blank, its value and its source, problems first.
- Record sources: CSV, JSON, an API call, a SQLite table or query, any database through your own driver.
- Dates in a chosen style, line breaks in values, a "not a blank" mark for ruled lines and spacer cells.
- A command (`formfill`), including `check` and `demo`, and a web screen for one person on one machine.
- The package installs from its tarball and runs (`npm run pack-check`).
- Twelve made-up forms saved by a different writer read and fill correctly.

**Added after the first cut (all with tests)**
- PDF forms with fields, through the library, the command and the web screen.
- Value formats, repeating rows and blocks, tick boxes by rule, pictures, footnotes, Word's own content controls, form fields and merge fields, tracked changes accepted, nested clauses, a clause preview.

**Not proven**
- PDF output anywhere but Linux with LibreOffice (that one is proven in CI). Nobody has looked at the PDFs by eye yet.
- The model proposal on a live key.
- Forms saved by Microsoft Word or Google Docs, and PDFs made by another program.
