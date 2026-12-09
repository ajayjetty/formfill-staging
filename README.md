# FormFill

**Fill your own forms from your own records.**

You upload a form you already use: a letter, a contract, an application, as a Word file or a fillable PDF. FormFill finds the blanks from the layout. A model proposes which field each blank wants, and you confirm that map once. After that the form is filled from your records with no model call, optional clauses are switched by plain rules, and every filled form comes with a report: each blank, what went in, and where the value came from.

- Output: a filled Word file (and a PDF of it when a converter is set up), or a filled PDF form.
- Records: CSV, JSON, an API call, or a database.
- Use it as a library, a command, or a small web screen.
- MIT licence. Runs on your machine. The demo needs no key.

**How far to trust it today:** each bullet on this page is mapped to a test, a CI job or a file in [quality/CLAIMS.md](quality/CLAIMS.md). Not yet proven: no form saved by Microsoft Word or Google Docs has been tested, a real model has been run only once, on eight made-up forms (30 of 31 blanks right), and nobody outside the build has used it. FormFill is at 0.1.0, unreleased. See [Limits](#limits-and-known-issues).

**Forms it fills today:** Word files (`.docx`), PDF forms that have fields, and PDFs with printed lines and no fields (where the lines are text). **Not yet:** a scanned form (unless you supply your own OCR), an old `.doc` file, or filling a form on a website in a real browser. A web form can be read, mapped and planned, and the code that types a plan into a page exists, but that code has only been run in a simulated page (this is on the roadmap). The full list of limits is in [KNOWN_ISSUES.md](KNOWN_ISSUES.md).

![The FormFill web screen: a loan agreement's blanks linked to record fields, confirmed and filled, with a report of where each value came from](docs/img/web-screen.png)

*The web screen with the made-up loan agreement. The late fee is still blank because that record has none, so the screen says "Not ready to send".*

**Contents:** [Who it is for](#who-it-is-for) · [Quick start](#quick-start) · [Walk-through](#a-walk-through) · [Configuration](#configuration) · [How it works](#how-it-works) · [Use cases](#use-cases) · [Limits](#limits-and-known-issues) · [Roadmap](#roadmap) · [Contributing](#contributing-and-security)

## Who it is for

| You are | What FormFill gives you |
|---|---|
| Someone who fills the same forms again and again | Your own Word or PDF form, filled from a spreadsheet, with a report to check |
| A developer | A TypeScript library, a command and a local server. [For builders](docs/FOR-BUILDERS.md) |
| A startup adding "upload your own form" | No template designer: the customer's file is the template. [For startups](docs/FOR-STARTUPS.md) |
| An engineering or security reviewer | Runs on your machines, with a log and a confirm step. Read [the audit](QUALITY-AUDIT.md) first: FormFill does not yet hold the project's own first quality level. [For enterprises](docs/FOR-ENTERPRISES.md) |

It is not an e-signature service, a form designer or a hosted product. It never submits a web form.

## Quick start

Needs Node 22.13 or later.

```bash
sh setup.sh
```

That installs, builds, and runs the demo: three made-up forms filled from a made-up CSV, with a report for each. The filled files land in `examples/out/`.

Then open the web screen:

```bash
npm run web
```

It listens on `http://127.0.0.1:4173`, on this machine only.

This quick start is run from a clean checkout with no key by the `quickstart` CI job on every push.

## A walk-through

The example is a made-up tool library. Its loan agreement ([examples/forms/loan-agreement.docx](examples/forms/loan-agreement.docx)) reads like this:

```text
This agreement is made on <date> between Example Tool Library ("the Library")
and <borrower name> of <borrower address> ("the Borrower").
1. Item. The Library lends the Borrower the following item: {item_description}.
2. Term. The loan runs for ____ days from the date above.
3. Deposit. The Borrower pays a refundable deposit of $______ before taking the item.
[[clause:late_fee]]
Late return. If the item comes back after the term ends, the Borrower pays [      ] for each day it is late.
[[/clause]]
[[clause:power_tool_safety]]Powered equipment. The Borrower confirms ...[[/clause]]
Signed for the Library: ______________    Signed by the Borrower: ______________
```

Its records are a CSV ([examples/records/members.csv](examples/records/members.csv)) with columns such as `full_name`, `street_address`, `loan_days`, `deposit`, `late_fee_per_day` and `item_powered`.

**1. Read the form.** No model is involved. Nine blanks are found, and two optional clauses.

```bash
npm run cli -- add examples/forms/loan-agreement.docx --name "Loan agreement"
```

**2. Propose the map.** With no key, FormFill links only blanks named exactly like a column and you link the rest. This walk-through uses the example word matcher (`examples/word-matcher.ts`, not part of the product) to save typing. With your key, a model reads the blanks and the column names (never the rows).

```bash
npm run cli -- propose loan-agreement examples/records/members.csv --proposer examples/word-matcher.ts
```

Each blank is shown with the line it stands on and what it would be filled from. Here the example matcher links eight of nine and leaves the late fee unlinked.

**3. Correct and confirm.** Link what was missed, set the clause rules, and say yes.

```bash
npm run cli -- link loan-agreement b7 late_fee_per_day
```

```bash
npm run cli -- rule loan-agreement late_fee late_fee_per_day exists --why "a late fee is set for this loan"
```

```bash
npm run cli -- rule loan-agreement power_tool_safety item_powered equals yes --why "the item is powered"
```

```bash
npm run cli -- confirm loan-agreement examples/records/members.csv
```

A map cannot be confirmed while any blank is unlinked. Changing a link or a rule later clears the yes, so a changed map is always confirmed again.

**4. Fill.** No model call from here on.

```bash
npm run cli -- fill loan-agreement examples/records/members.csv --all
```

For the second record the filled agreement reads:

```text
This agreement is made on November 20, 2026 between Example Tool Library ("the Library")
and Carlos Sample & Sons of 9 Demo Street ("the Borrower").
1. Item. The Library lends the Borrower the following item: Cordless drill with two batteries.
2. Term. The loan runs for 7 days from the date above.
3. Deposit. The Borrower pays a refundable deposit of $50.00 before taking the item.
Powered equipment. The Borrower confirms ...
Signed for the Library: ______________    Signed by the Borrower: ______________
```

The late fee clause is gone because that record has no late fee. The safety clause is in because the item is powered. The signature lines are left alone.

**5. Read the report.** It comes as Markdown and JSON beside every filled file. Anything that needs a look is listed first.

| Blank | Status | What went in | Where it came from |
|---|---|---|---|
| Signed for the Library | Left on purpose | | Left empty for signing. |
| borrower name | Filled | Carlos Sample & Sons | members.csv, row 3, field "full_name" |
| 3. Deposit. ... deposit of $ | Filled | 50.00 | members.csv, row 3, field "deposit" (shortened: the form prints "$" itself) |
| Late return. ... the Borrower pays | Clause left out | | The clause "late_fee" was left out. |

| Clause | In the form? | Why |
|---|---|---|
| late_fee | Out | Rule not met: a late fee is set for this loan |
| power_tool_safety | In | Rule met: the item is powered |

For the third record `item_powered` is empty. The rule cannot be decided, so the clause is kept in, flagged, and the report says "Not ready to send". An empty field is never quietly read as a no.

## Configuration

Nothing is required: the demo, the tests and filling all run with no settings. Copy `.env.example` to `.env` to change one. A test keeps this list and the code in step.

| Setting | Default | What it does |
|---|---|---|
| `ANTHROPIC_API_KEY` | none | Your key, for model proposals |
| `FORMFILL_PROPOSER` | model if a key is set, else stand-in | `anthropic` or `standin` |
| `FORMFILL_MODEL` | `claude-opus-5-5` | The model asked for a proposal |
| `FORMFILL_DATA_DIR` | `formfill-data` | Where forms, maps, filled files and the log are kept |
| `FORMFILL_PORT`, `FORMFILL_HOST` | `4173`, `127.0.0.1` | Where the web server listens |
| `FORMFILL_ALLOWED_HOSTS` | none | Extra host names the server answers to |
| `FORMFILL_TWO_PERSON` | off | `on`: whoever changed a map last cannot confirm it |
| `FORMFILL_USER` | your user name | The name the command writes in the log |
| `FORMFILL_NEW_PASSWORD` | none | Read once by `formfill user add`; never store one |
| `FORMFILL_WEBHOOK_URL`, `FORMFILL_WEBHOOK_SECRET` | none | Tell another program of each fill or map change, signed |
| `FORMFILL_PRICE_IN_PER_MTOK`, `FORMFILL_PRICE_OUT_PER_MTOK` | none | Your price per million tokens, for `formfill calls` |
| `SOFFICE_PATH`, `GOTENBERG_URL` | none | The PDF converter |

## How it works

```text
a form file --read--> blanks --propose--> a map --a person's yes--> confirmed map
                                                                        |
a record -------------------------------------------------------------> fill --> filled file + report
```

Only "propose" may ask a model, and it is sent blank labels and column names, never record values. Everything after the yes is plain code. Where requests enter, where data is kept and what may depend on what: [ARCHITECTURE.md](ARCHITECTURE.md).

## How blanks are found

By how the form prints them, never by reading its words:

- three or more underscores: `________`
- square brackets or round brackets holding only spaces: `[   ]`, `(     )`
- a name in angle brackets or braces: `<date>`, `<<city>>`, `{client}`, `{{start_date}}`
- an empty table cell to the right of a cell with text in it

Each blank is one place. Two blanks on one line are two blanks. Word often splits a blank across several runs of text; FormFill handles that, and writes each value into the blank's own letters so the rest of the line keeps its formatting.

A blank with no value is **left standing** on the page. A blank still showing is the correct failure; an empty space that looks finished is not.

## PDF forms

A PDF with fields goes through the same steps: its fields are the blanks. Text fields take values (with a format if you ask), tick boxes take a tick rule, and a list or a choose-one group takes only one of its own options. XFA forms and locked files are refused in plain words. Walk-through and limits: [docs/PDF-FORMS.md](docs/PDF-FORMS.md). A PDF with no fields is filled by writing on its printed lines, and a new version of any form can be swapped in with its links carried over: [docs/FLAT-PDFS.md](docs/FLAT-PDFS.md).

## Forms on websites

FormFill reads the forms on a web page, says which fields can be filled and which never are (passwords, one-time codes, card and bank details, identity numbers, hidden fields), and makes a plan of what would go where with the usual report. A small piece of code can type that plan into a page; it has been run only in a simulated page, never in a real browser. Nothing in FormFill can submit a page, click a button or press a key: you read the filled page and press the button. Walk-through: [docs/WEB-FORMS.md](docs/WEB-FORMS.md). The rules: [docs/WEB-FORMS-SAFETY.md](docs/WEB-FORMS-SAFETY.md).

## Optional clauses

Mark a clause in the Word file itself, on its own lines or inside one line:

```text
[[clause:late_fee]]
Late return. The Borrower pays ...
[[/clause]]
```

Then give it a rule over the record. Operators: `equals`, `notEquals`, `greaterThan`, `lessThan`, `exists`, `missing`, and `includes` (a list field holds the value). All conditions of one rule must hold, unless the rule is set to need only one. A clause with no rule is always in. A clause may sit inside another. The markers never appear in a filled form. A clause that is opened and never closed is an error, not a guess.

## Repeating rows and blocks

For a list inside a record (the lines of an invoice, the items on a loan), mark the part that repeats in the Word file:

```text
a table row holding   [[each:items]]   with placeholders such as {description} and {price}
paragraphs between    [[each:notes]]   and   [[/each]]
```

The record's `items` field holds the list (a JSON source gives it as it is; in a CSV cell it can be JSON text). Each placeholder takes the item's field of that name; `{item}` is the item itself for a list of plain values. An empty list removes the part. A record with no such list leaves the part as the form has it, and the report flags it.

## Records

| Source | Library | Command |
|---|---|---|
| CSV file | `fromCsvFile(path)` | `records.csv` |
| JSON file | `fromJsonFile(path, "data.items")` | `records.json --path data.items` |
| API call | `fromApi({ url, headers, path })` | `--api https://... --path data.items --auth-env NAME` |
| SQLite | `fromSqlite(file, sql, { key })` | `--sqlite file.db --sql "select ..." --key id` |
| Any other database | `fromQuery(() => yourDriver.query(...), { source, key })` | library only |

Excel sheets, two sources joined on a key, batches with a summary, and typing in what a record lacks are covered in [docs/RECORDS.md](docs/RECORDS.md).

Every source says where each record sits ("row 3", "id 41"), and the report repeats it beside every value.

## As a library

```ts
import { readFile, writeFile } from "node:fs/promises";
import { newForm, proposeMap, setLinks, confirmMap, fillForm, fromCsvFile, reportMarkdown } from "formfill";

const file = await readFile("welcome-letter.docx");
const records = await fromCsvFile("members.csv");

let form = newForm(file, "Welcome letter");              // finds the blanks, no model
const proposal = await proposeMap(form, records.fields); // stand-in, or a model on your key
form = setLinks(form, proposal.links, records.fields).form;
form = setLinks(form, {                                  // with no model, you link what no column is named after
  b1: { fill: "today" }, b2: { fill: "record", field: "full_name" }, b3: { fill: "record", field: "membership_number" },
  b4: { fill: "record", field: "plan" }, b5: { fill: "record", field: "annual_fee" }, b6: { fill: "record", field: "fee_due_date" }, b7: { fill: "signing" },
}, records.fields).form;
// Show form.blanks and form.map to a person, and let them correct it. On their yes:
form = confirmMap(form, records.fields);                 // throws while any blank is unlinked

const { docx, report } = fillForm({ form, file, record: records.records[0], recordFrom: `${records.source}, ${records.where(0)}` });
await writeFile("filled.docx", docx);
await writeFile("filled.report.md", reportMarkdown(report));
```

This runs as written against the example letter and records (a test runs it). `form` is plain JSON. Keep it wherever you keep things. The lower-level Word engine is exported as `docx` for anyone who wants to work on the file directly.

## The model, and your key

The only step that asks a model anything is the proposal of the map, and its answer is only ever a proposal that a person confirms.

- **Stand-in mode** (the default with no key): links a blank only when its name is exactly a column's name. It guesses nothing; you link the rest. No key, no network.
- **Your own key**: copy `.env.example` to `.env` and set `ANTHROPIC_API_KEY`. That file is the one place a key goes. The model is sent the form's blanks (their labels and the lines they stand on) and the column names of your records. It is never sent a record's values.

Filling never calls a model, with or without a key.

## PDF

A PDF is made by a Word engine, so the form keeps its layout. Install [LibreOffice](https://www.libreoffice.org/), or point `GOTENBERG_URL` at a [Gotenberg](https://gotenberg.dev/) service, then add `--pdf` to `fill` or tick the box on the web screen. With neither set up, FormFill says so and makes no PDF. Use `--pdfa` instead of `--pdf` for a PDF/A-2b file, the kind made for keeping.

## Use cases

- **Letters from a list.** Welcome letters, renewal notices, reference letters: one form, one row per person.
- **Contracts with optional parts.** A loan, hire or service agreement where some clauses apply only to some records.
- **Applications and intake forms.** A form with a table of labelled cells, filled from what you already hold.
- **Anything you must be able to stand behind.** The report shows a reviewer where every value came from before the form goes out.

Priced quotes from your own rate card, every price traced to its row: [docs/QUOTE.md](docs/QUOTE.md). Twenty made-up forms across seven kinds of work, each shown before and after: [docs/PACKS.md](docs/PACKS.md). Worked examples for letters, contracts and applications: [docs/USE-CASES.md](docs/USE-CASES.md). How blanks are found, style by style: [docs/HOW-BLANKS-ARE-FOUND.md](docs/HOW-BLANKS-ARE-FOUND.md).

## For builders

More, with a runnable example: [docs/FOR-BUILDERS.md](docs/FOR-BUILDERS.md). Just the two calls a program needs, with coded refusals and a JSON command for any language: [docs/DEVELOPERS.md](docs/DEVELOPERS.md).


- A TypeScript library with four runtime dependencies: one for Word files, two for PDFs, and the model SDK, which is loaded only if you ask a model for a proposal.
- Forms and maps are plain JSON; record sources are functions that return rows. Wire it into your own app, queue or script.
- The pieces are separate and pure: reading (`readBlanks`), proposing (`proposeMap`), filling (`fillForm`), clause rules (`decideClauses`), the report (`buildReport`).
- Tests run with no key and no outside service: `npm test`. The only network they use is this machine talking to itself.

## For startups

More, with a runnable example: [docs/FOR-STARTUPS.md](docs/FOR-STARTUPS.md).

- Give your users "upload your own form" without building a template designer. Their Word file is the template.
- The model is asked once per form, not once per document, and never sees record values.
- The report is a ready-made answer to "why does this document say that?".

## For enterprises

More, with a runnable example: [docs/FOR-ENTERPRISES.md](docs/FOR-ENTERPRISES.md).

- Runs on your own machines. Records are read where they are and are not sent anywhere by a fill.
- The same form, map, record and date give the same document, byte for byte (a test checks it).
- A fill refuses a form file that differs from the one the map was confirmed on, and refuses an unconfirmed map.
- Read [SECURITY.md](SECURITY.md) before putting it in front of users: the web screen's sign-in is optional and basic, and the server speaks plain HTTP.

## Several people, or programs

Accounts with roles, keys for programs, a log of who did what, and a container image: [docs/DEPLOY.md](docs/DEPLOY.md), [docs/API.md](docs/API.md), [docs/AUDIT.md](docs/AUDIT.md). Read [SECURITY.md](SECURITY.md) first.

## Commands

```bash
npm run cli -- help
```

After `npm run build` the same command is `node dist/cli.js`, or `formfill` when the package is installed.

## Testing

```bash
npm test
```

No key and no outside service needed. On 2026-12-04: 303 tests pass and 1 is skipped (a real PDF conversion, which needs LibreOffice), and the code broken on purpose in 47 places turns a named test red each time (`npm run break-check`). Every measured result is in [METRICS.md](METRICS.md). See [MANUAL_TEST.md](MANUAL_TEST.md) for a hand test, and [QUALITY-AUDIT.md](QUALITY-AUDIT.md) for what each test proves.

## Limits and known issues

FormFill does not read scans without an OCR function you supply, old `.doc` files, XFA or locked PDFs, or blanks inside Word text boxes. Web-form typing has run only in a simulated page, and it never submits. Sign-in is basic and the server speaks plain HTTP, so put it behind your own TLS. One data folder is one organisation: there are no walls between accounts inside it. The full, plain list is in [KNOWN_ISSUES.md](KNOWN_ISSUES.md).

## Roadmap

FormFill moves one version at a time, and each must pass a written gate before the next starts ([VERSIONS.md](VERSIONS.md)). Dates are targets.

| Version | Target | What it adds | State |
|---|---|---|---|
| V1 (`0.1.0`) | December 2026 | Real Word forms from one command, honest and safe | Gate not passed: waits on the owner's hand test and review |
| V2 | January to March 2027 | Deeper Word, PDF forms, flat PDFs, proven on real-world files | Waits for V1 |
| V3 | April to August 2027 | Website forms with a yes, batches, audit, hand-offs | Waits for V2 |
| V4 (`1.0`) | September to November 2027 | Industry packs, scale, a stability promise | Waits for V3 |

Some later code exists already. It does not count as done until it is re-verified at its version. The month-by-month plan is kept private.

## What will not change within 1.x

From version 1.0 (not before), and until a 2.0:

- A data folder written by any 1.x version is read by every later one. Stored forms, maps and the log only gain things.
- A form, a map and a record that gave a filled file go on giving the same words in the same blanks, unless that was a fault; the changelog then says so.
- The names in [docs/LIBRARY.md](docs/LIBRARY.md), the commands, the server's routes and the refusal codes keep working. The wording of messages may change.
- The rules stay: a person confirms the map, a fill asks no model, an empty value stays visible, and nothing is submitted or sent without a person's yes.

## Contributing and security

Start with [CONTRIBUTING.md](CONTRIBUTING.md) and [docs/GOOD-FIRST-ISSUES.md](docs/GOOD-FIRST-ISSUES.md). Report a security problem privately: [SECURITY.md](SECURITY.md). Everyone takes part under the [Code of Conduct](CODE_OF_CONDUCT.md). What changed: [CHANGELOG.md](CHANGELOG.md). Maintainer: Ajay, hello@openjetty.ai.

## Where this came from

FormFill is the form-filling part of the OpenJetty engine, cut out to stand alone. The Word engine, the clause rules and the report were lifted from it; the data model, the record sources, the stand-in proposer, the command and the web screen were written for this tool.

## Licence

MIT. See [LICENSE](LICENSE).

Runtime dependencies and their licences, as listed by `npm sbom` (18 packages): `pizzip` (MIT or GPL-3.0 at your choice; used here under MIT), `pdf-lib` (MIT), `pdfjs-dist` (Apache-2.0), `@anthropic-ai/sdk` (Apache-2.0), and what they bring in, under MIT, Apache-2.0, Zlib, 0BSD and the Unlicense. None is copyleft-only. CI keeps the full list with each run as a download named `sbom`.

## Learn more

On openjetty.ai, by Ajay Jetty:

- [How FormFill works: architecture, example flow and results](https://www.openjetty.ai/products/formfill)
- [Quote: a priced quote from your records (branch build/b16-quote)](https://www.openjetty.ai/products/quote)
- [Form filler toolkit: FormFill for developers (branch build/b18-formfill-kit)](https://www.openjetty.ai/products/form-filler-toolkit)

Blog posts:

- [How FormFill is built: your own form is the template](https://www.openjetty.ai/blog/how-formfill-is-built)
- [FormFill: your forms, filled from your own records](https://www.openjetty.ai/blog/formfill-your-forms-from-your-records)

