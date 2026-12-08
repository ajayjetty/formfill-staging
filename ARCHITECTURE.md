# How FormFill is put together

One page for a new engineer: where a request comes in, where things are kept, where the model is called, and what may not depend on what. Every file named here exists (a test checks the links), and the boundaries below are enforced by a test (`tests/quality.test.ts`), not by habit.

## The one idea

A form is read once, a person confirms a map once, and after that filling is plain code.

```text
 a form file ──read──▶ blanks ──propose──▶ a map ──a person's yes──▶ confirmed map
                                                                        │
 a record ────────────────────────────────────────────────────────────▶ fill ──▶ filled file + report
```

Only the "propose" step may ask a model. Everything to the right of the yes may not.

## Where things enter

| Way in | File | What it does |
|---|---|---|
| The library | `src/index.ts` | Re-exports everything; nothing else lives here |
| The command | `src/cli.ts` | Parses arguments, calls the library, prints |
| The web server | `src/server.ts` | Routes for the web screen and for programs with keys. Serves `web/index.html` |
| Inside a browser page | `src/inpage.ts` | Two self-contained functions handed to a page; imports nothing |

## Reading and filling, by kind of form

| Kind | Read | Fill | Engine underneath |
|---|---|---|---|
| Word `.docx` | `src/form.ts` (`readBlanks`, `newForm`) | `src/form.ts` (`fillForm`) | `src/docx.ts` (the Word engine; knows nothing of forms or records), `src/wordfields.ts`, `src/tracked.ts`, `src/repeat.ts`, `src/image.ts` |
| PDF with fields | `src/pdfform.ts` (`newPdfForm`) | `src/pdfform.ts` (`fillPdfForm`) | the `pdf-lib` package, used only in `src/pdfform.ts`, `src/handoff.ts` and `src/pdfexamples.ts` |
| PDF with no fields | `src/flatpdf.ts` (page text with positions) | `src/pdfform.ts` | the `pdfjs-dist` package, used only in `src/flatpdf.ts` |
| A web page | `src/web.ts` (`readWebPage`, `newWebForm`) | `src/web.ts` makes a plan; `src/inpage.ts` types it | none: HTML is read as text |

`src/any.ts` picks the Word or PDF path by the file's own bytes. Shared by all: `src/values.ts` (where a value comes from), `src/format.ts` (dates, money, numbers), `src/clauses.ts` (optional clauses by rule), `src/report.ts` (the report), `src/model.ts` (the data types).

## Where the model is called

One place: `proposeWithAnthropic` in `src/propose.ts`. It is the only file that imports the model SDK. It is sent a form's blanks and the field names of the records, never a record's values, and its answer is checked by `readProposal` before anything uses it. A test fails if any filling file can reach `src/propose.ts` through its imports.

## Where things are kept

`src/store.ts` is the only code that writes a form. It writes named files to a `Storage` (`src/storage.ts`): a plain folder unless told otherwise.

```text
<data folder>/forms/<id>/form.docx or form.pdf   the form as uploaded
<data folder>/forms/<id>/form.json               what was read, the map, the rules, who confirmed
<data folder>/forms/<id>/out/                    filled files and reports
<data folder>/removed/                           forms taken off the list (moved here, never deleted)
<data folder>/log.jsonl                          the record of who did what (src/audit.ts; only ever added to)
<data folder>/accounts.json, keys.json           sign-in accounts and program keys, as hashes (src/auth.ts)
```

`new Store(await sqliteStorage("forms.db"))` keeps the same names in one SQLite file instead; the command always uses the folder. A builder can meet `Storage` with a store of their own, Postgres for one; none is written or tested here. One data folder is one organisation's forms: there is no wall between accounts inside it.

## Settings

Read from the environment in one file, `src/config.ts`, which lists every setting. `.env.example` lists the same names; a test fails if the two disagree.

## Records

`src/records.ts`: CSV, JSON, Excel, an API call, SQLite, any database through the caller's own driver, a FHIR bundle. `src/batch.ts` fills many records and writes one summary.

## After a fill

`src/handoff.ts`: for signature, by email, to storage, each through a function the caller supplies, each needing a person's yes for that file and that destination. `src/pdf.ts` turns a filled Word file into a PDF with LibreOffice or Gotenberg. `src/versions.ts` carries a map to a new version of a form.

## What may not depend on what

| Rule | Why |
|---|---|
| No filling file reaches `src/propose.ts` or the model SDK | Filling never asks a model |
| `src/docx.ts` imports only the zip library | The Word engine can be used, and tested, alone |
| `src/inpage.ts` imports nothing | It is handed whole to a web page |
| `src/web.ts` never reaches `src/inpage.ts`, `src/server.ts` or `src/store.ts` | Deciding what may go into a page is separate from typing it |
| Only `src/propose.ts` calls the model; only `src/store.ts` writes a form; only `src/audit.ts` adds to the log; only `src/config.ts` reads settings | One way to do each thing |

## The largest files

`src/docx.ts` is the biggest (about 800 lines): it is the Word engine, lifted from the engine FormFill came out of, and is dense because Word's markup is. `src/form.ts` and `src/cli.ts` are next, each under 500 lines. None is over 1,500.
