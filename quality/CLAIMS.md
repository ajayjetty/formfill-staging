# Every claim in the README, and what proves it

One row per bullet of [README.md](../README.md). A proof is a named test (its file and the start of its title), a CI job, or a file. A test (`tests/claims.test.ts`) fails when a README bullet has no row here, or when a row names a test, job or file that does not exist. A row marked NOT PROVEN is a claim nothing yet proves; each is also in [KNOWN_ISSUES.md](../KNOWN_ISSUES.md).

| The README says (start of the bullet) | Proof |
|---|---|
| Output: a filled Word file (and a PDF of it when | tests/form.test.ts: "letter: every value lands"<br>tests/pdfform.test.ts: "a PDF form goes through the same steps as a Word form"<br>CI job pdf (the PDF of a Word file is made and compared only there; the test is skipped on a machine with no converter) |
| Records: CSV, JSON, an API call, or a database. | tests/records.test.ts: "CSV: quotes, commas"<br>tests/records.test.ts: "JSON: a list, one object"<br>tests/records.test.ts: "an API call: JSON at a path"<br>tests/records.test.ts: "SQLite with the built-in driver"<br>tests/records.test.ts: "a database through your own driver" |
| Use it as a library, a command, or a small web s | tests/claims.test.ts: "README: the library example runs as written"<br>tests/claims.test.ts: "README: the walk-through's commands run"<br>tests/server.test.ts: "the web screen's whole path" |
| MIT licence. Runs on your machine. The demo need | file LICENSE<br>tests/propose.test.ts: "the demo runs anywhere"<br>CI job quickstart |
| three or more underscores: ________ | tests/docx.test.ts: "finds every printed style of blank" |
| square brackets or round brackets holding only s | tests/docx.test.ts: "finds every printed style of blank"<br>tests/docx.test.ts: "ordinary brackets and short dashes are not blanks" |
| a name in angle brackets or braces: <date>, <<ci | tests/docx.test.ts: "finds every printed style of blank" |
| an empty table cell to the right of a cell with | tests/docx.test.ts: "an empty table cell beside a label" |
| Stand-in mode (the default with no key): links a | `tests/propose.test.ts`: "A4: with no model, a blank is linked only when its name is exactly a column's name"<br>`tests/propose.test.ts`: "with no key the stand-in is used"<br>`tests/claims.test.ts`: "README: "filling never calls a model"" |
| Your own key: copy .env.example to .env and set | tests/propose.test.ts: "what would be sent to a model holds field names and form lines, and no record values"<br>NOT PROVEN: no call to a real model has ever been run from this project (no key on file). What would be sent is tested; what a model answers is not. See KNOWN_ISSUES.md |
| Letters from a list. Welcome letters, renewal no | tests/walkthrough.test.ts: "docs/USE-CASES.md: every command runs" |
| Contracts with optional parts. A loan, hire or s | tests/form.test.ts: "contract: clauses are switched by rule" |
| Applications and intake forms. A form with a tab | tests/form.test.ts: "application: table cells fill" |
| Anything you must be able to stand behind. The r | tests/form.test.ts: "letter: every value lands, the signature stays, the report names each source" |
| A TypeScript library with four runtime dependenc | tests/claims.test.ts: "README: four runtime dependencies"<br>tests/quality.test.ts: "A6: one way to do each thing" |
| Forms and maps are plain JSON; record sources ar | tests/records.test.ts: "a database through your own driver"<br>tests/handoff.test.ts: "a proposer of your own" |
| The pieces are separate and pure: reading (readB | tests/docs.test.ts: "the library reference lists every exported name"<br>tests/quality.test.ts: "A2: the boundaries are kept by a check" |
| Tests run with no key and no outside service: np | CI job test (no key is set there)<br>tests/claims.test.ts: "README: "filling never calls a model"" |
| Give your users "upload your own form" without b | tests/server.test.ts: "the web screen's whole path" |
| The model is asked once per form, not once per d | tests/propose.test.ts: "what would be sent to a model holds field names and form lines, and no record values"<br>tests/quality.test.ts: "A2: the boundaries are kept by a check" |
| The report is a ready-made answer to "why does t | tests/form.test.ts: "letter: every value lands, the signature stays, the report names each source" |
| Runs on your own machines. Records are read wher | tests/claims.test.ts: "README: "filling never calls a model"" |
| The same form, map, record and date give the sam | tests/claims.test.ts: "README: "the same form, map, record and date give the same document, byte for byte"" |
| A fill refuses a form file that differs from the | tests/form.test.ts: "a fill refuses a file that is not the one the map was confirmed on"<br>tests/form.test.ts: "a map cannot be confirmed while a blank is unlinked" |
| Read SECURITY.md before putting it in front of u | file SECURITY.md<br>tests/auth.test.ts: "with accounts, the web screen needs a sign-in"<br>tests/server.test.ts: "the server only answers this machine's own page" |

The README's longer sections are checked whole rather than by bullet: its walk-through is run command by command and its printed output compared (`tests/claims.test.ts`), every file it links to must exist, and the pages it points to are run the same way (`tests/walkthrough.test.ts`).
