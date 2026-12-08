# The library, name by name

Every name `formfill` exports, grouped by the file it lives in, with the first sentence of its own comment. Written by `npm run docs:library` from the source; a test fails if this page and the code disagree.

Start with `docs/FOR-BUILDERS.md` for how the pieces fit. The lower-level Word engine is exported whole as `docx`.

## src/model.ts

| Name | Kind | What it is |
|---|---|---|
| `Blank` | type | One place a form leaves for a value. |
| `FieldMap` | type | Which blank takes what. |
| `Form` | type | A form on file. |
| `Link` | type | How one blank is filled. |
| `RecordRow` | type | One record. |
| `RecordSet` | type | Records from somewhere, with enough said about where that a report can point back at it. |

## src/form.ts

| Name | Kind | What it is |
|---|---|---|
| `readBlanks` | function | What a form holds. |
| `checkFile` | function | A look at a Word file before it is put on file. |
| `clauseTexts` | function | The words each optional clause covers, as the form prints them, for showing beside its rule. |
| `zipTooBig` | function | Whether a zip claims to unpack to more than a form ever would, read from its own list of contents before anything is unpacked. |
| `UNPACK_LIMITS` | value | The most a form's file may unpack to. |
| `newForm` | function | A new form on file from an uploaded Word file. |
| `setLinks` | function | Put links onto a form's map. |
| `setRules` | function | Set the clause rules. |
| `mapProblems` | function | What stands between this map and a yes. |
| `confirmMap` | function | The person's yes to this exact map. |
| `fillForm` | function | Fill a form from one record. |
| `fitValue` | function | A value that repeats what the form already prints around its blank ("$" before, "months" after) drops the repeat. |
| `asLink` | function | A link as given by a person, a file or a model, checked. |
| `FillInput` | type | What a fill needs. |
| `Filled` | type | A filled Word file with its report. |

## src/propose.ts

| Name | Kind | What it is |
|---|---|---|
| `proposeMap` | function | Propose a map with whichever proposer the settings choose (config.ts), or with one of your own. |
| `proposeWith` | function | Propose a map with a proposer of your own. |
| `Proposer` | type | A proposer of your own. |
| `proposeStandIn` | function | The stand-in proposer, for use with no model. |
| `proposeWithAnthropic` | function | The model proposer, on the builder's own key. |
| `proposalRequest` | function | What is sent to the model, exactly. |
| `readProposal` | function | A model's answer turned into a proposal. |
| `Proposal` | type | A proposed map. |

## src/records.ts

| Name | Kind | What it is |
|---|---|---|
| `fromCsvText` | function | Records from CSV text. |
| `fromCsvFile` | function | Records from a CSV file. |
| `eachCsvRecord` | function | The records of a CSV file one at a time, each with its row number, for a file too large to hold. |
| `fromJsonValue` | function | Records from a parsed JSON value. |
| `fromJsonFile` | function | Records from a JSON file. |
| `fromApi` | function | Records from an API call that answers with JSON. |
| `fromQuery` | function | Records from a database, through whatever driver you already use. |
| `fromSqlite` | function | Records from a SQLite file, read-only, with Node's built-in driver (no extra package). |
| `fromSqliteTable` | function | Every row of one SQLite table. |
| `csvWithValues` | function | CSV text with some cells of one record changed. |
| `jsonWithValues` | function | The same for a JSON list of records (at `path` when the list sits inside an object). |
| `joinRecordSets` | function | Records from two sources joined on a shared key. |
| `fromXlsxFile` | function | Records from an Excel workbook (.xlsx). |
| `fromFhirBundle` | function | One record from a FHIR R4 Bundle that holds a Patient and, optionally, a Coverage. |
| `pickRecord` | function | The one record a fill is for. |
| `parseCsv` | function | RFC 4180 CSV as plain rows of cells. |
| `ApiSource` | type | An API call that answers with JSON. |

## src/clauses.ts

| Name | Kind | What it is |
|---|---|---|
| `decideClauses` | function | Which clauses belong. |
| `evaluateCondition` | function | One condition against the record. |
| `ClauseRule` | type | Include clause `clauseId` when ALL conditions hold. |
| `ClauseCondition` | type | One test of a rule against a record field. |
| `ClauseDecision` | type | Which clauses a set of rules puts in for one record, why, and which could not be decided. |

## src/report.ts

| Name | Kind | What it is |
|---|---|---|
| `buildReport` | function | Put the rows in reading order (problems first), count what needs a person, and write the one line at the top. |
| `reportMarkdown` | function | The report as Markdown, for reading or filing beside the form. |
| `FillReport` | type | The report that comes with every filled form. |
| `ReportRow` | type | One blank's line in a report. |
| `ClauseRow` | type | One optional clause's line in a report. |
| `RowState` | type | The report that comes with every filled form. |

## src/pdf.ts

| Name | Kind | What it is |
|---|---|---|
| `docxToPdf` | function | A PDF of a Word file, made by LibreOffice or a Gotenberg service. |
| `docxPdfEngine` | function | Which PDF converter a conversion would use right now, or null when none is set up. |
| `PdfFailed` | class | Thrown when a PDF converter is set up and the conversion failed. |

## src/store.ts

| Name | Kind | What it is |
|---|---|---|
| `Store` | class | Forms on file, in one folder or another storage, with the log, the accounts and the keys beside them. |
| `StaleForm` | class | Thrown when a form is saved from a copy that is older than the one on file. |

## src/storage.ts

| Name | Kind | What it is |
|---|---|---|
| `folderStorage` | function | Plain files in one folder. |
| `sqliteStorage` | function | One SQLite file, through Node's built-in driver. |
| `Storage` | type | Something that keeps named files. |

## src/client.ts

| Name | Kind | What it is |
|---|---|---|
| `FormFillClient` | class | A FormFill server, reached over HTTP. |
| `ServerRefused` | class | The server refused a request. |
| `FormAnswer` | type | What the server answers about a form after a change. |
| `FillAnswer` | type | What the server answers to a fill. |

## src/config.ts

| Name | Kind | What it is |
|---|---|---|
| `config` | function | The settings, read once from the environment and a .env file in the folder FormFill is run from. |
| `Config` | type | FormFill's settings. |

## src/demo.ts

| Name | Kind | What it is |
|---|---|---|
| `runDemo` | function | Run the demo into `dir`. |

## src/format.ts

| Name | Kind | What it is |
|---|---|---|
| `formatValue` | function | The value as the format asks, or the value untouched with `failed` saying why. |
| `parseFormat` | function | "date:long", "money:USD", "number:2", "upper" as typed on the command line. |
| `asFormat` | function | A format as given by a person or a file, checked. |
| `Format` | type | How a value from a record is written into a blank, when the map asks for more than "as it is". |

## src/repeat.ts

| Name | Kind | What it is |
|---|---|---|
| `findRepeats` | function | What repeats in a form, for showing to the person who confirms its map. |
| `expandRepeats` | function | Expand every repeating part of a document from one record. |
| `Repeat` | type | A part of a form that repeats for each item of a list. |

## src/image.ts

| Name | Kind | What it is |
|---|---|---|
| `readPicture` | function | Read a picture's kind and size from its own bytes. |
| `pictureFromDataUri` | function | A picture from a `data:image/png;base64,...` value. |
| `Picture` | type | A PNG or JPEG picture with its size in pixels. |

## src/any.ts

| Name | Kind | What it is |
|---|---|---|
| `readForm` | function | A new form on file from a Word .docx or a fillable PDF. |
| `fill` | function | Fill a form of either kind from one record. |
| `AnyFilled` | type | A filled form of either kind (Word or PDF) with its report. |

## src/pdfform.ts

| Name | Kind | What it is |
|---|---|---|
| `readPdfBlanks` | function | What a PDF form holds. |
| `newPdfForm` | function | A new form on file from a fillable PDF. |
| `fillPdfForm` | function | Fill a PDF form from one record. |
| `pdfFieldValues` | function | The values a PDF's fields hold, by field name. |
| `emptyFields` | function | The names of the fields of a PDF that take a value and have none. |
| `isPdf` | function | Whether a file is a PDF, by its own first bytes. |
| `PdfFillInput` | type | What a PDF fill needs. |
| `pdfPages` | function | What the web screen needs to draw each page with its blanks outlined, so a person can see what was found before saying yes. |
| `addFlatBlank` | function | A blank a person drew on the page. |
| `moveFlatBlank` | function | Move or resize a blank on a PDF with no fields. |
| `removeFlatBlank` | function | Take a blank off a PDF with no fields. |
| `PageView` | type | One page of a PDF as the web screen draws it. |

## src/versions.ts

| Name | Kind | What it is |
|---|---|---|
| `carryOver` | function | Carry a confirmed map from an old version of a form to a new one. |
| `CarryOver` | type | The result of carrying a map to a new version of a form. |

## src/flatpdf.ts

| Name | Kind | What it is |
|---|---|---|
| `readFlatBlanks` | function | The printed blanks of a flat PDF, each with its page and place. |
| `pageText` | function | Each page's text, as the pieces the PDF holds, with where each piece sits. |
| `Ocr` | type | A reader for pages that are pictures, supplied by the builder. |
| `PageWord` | type | One piece of a page's text and where it is printed, in PDF points from the bottom left. |

## src/web.ts

| Name | Kind | What it is |
|---|---|---|
| `readWebPage` | function | Read a page's forms from its HTML. |
| `fetchWebPage` | function | Fetch a page and read it, following frames on the same site one level deep. |
| `newWebForm` | function | One form of a page as a FormFill form, so it is mapped and confirmed the same way as a file. |
| `planWebFill` | function | A dry run. |
| `planWebFills` | function | Plans for many records, one each, with a summary. |
| `neverFill` | function | Why a field is never filled, read from its own markup. |
| `webSignature` | function | The page's address without its query, and its fields. |
| `WebPage` | type | A web page as read. |
| `WebForm` | type | One form on a web page. |
| `WebField` | type | One field of a web form. |
| `WebPlan` | type | What would go into each field of a web form for one record, with the report. |
| `WebAction` | type | One thing a browser tool would do to the page. |

## src/inpage.ts

| Name | Kind | What it is |
|---|---|---|
| `applyPlanInPage` | function | Type a plan into the page. |
| `collectInPage` | function | The page as it stands now, as HTML, for the reader (readWebPage). |
| `InPagePlan` | type | The two functions that run INSIDE a web page, in a real browser. |
| `InPageResult` | type | What typing a plan into a page did. |

## src/values.ts

| Name | Kind | What it is |
|---|---|---|
| `valueOf` | function | The value a link gives for one record, and where it came from. |
| `missingFields` | function | The fields a person would need to type for this record before the form is whole. |
| `fieldsOfLink` | function | The record fields a link reads, for checking them against the records. |

## src/batch.ts

| Name | Kind | What it is |
|---|---|---|
| `fillBatch` | function | Fill a form for every record of a set (or those that pass `only`), skipping any `alreadyDone` says are finished. |
| `summaryMarkdown` | function | The one page a reviewer reads. |
| `batchZip` | function | One zip of a batch. |
| `BatchItem` | type | One record's filled file and report within a batch. |
| `BatchSummary` | type | The one page a reviewer reads about a batch. |

## src/audit.ts

| Name | Kind | What it is |
|---|---|---|
| `AuditLog` | class | The record of what was done, kept in a file that is only ever added to, each line tied to the one before. |
| `mapHashOf` | function | A fingerprint of a form's map and clause rules. |
| `verifyFilled` | function | Does a filled file still match its report, and were both made with the form and the map now on file? For checking a document that comes back, or one found in a folder months later. |
| `LogEntry` | type | One line of the log. |

## src/auth.ts

| Name | Kind | What it is |
|---|---|---|
| `Accounts` | class | The accounts that may sign in to the web screen, their roles, and their sessions. |
| `ApiKeys` | class | Keys for programs that call the web server. |
| `may` | function | Whether an account may do something that needs `role`. |
| `ROLES` | value | The roles an account or a key may hold. |
| `Role` | type | One of the roles an account or a key may hold. |
| `Account` | type | An account. |

## src/handoff.ts

| Name | Kind | What it is |
|---|---|---|
| `sendForSignature` | function | Send a filled form for signature. |
| `sendByEmail` | function | Email a filled form through your own mail function. |
| `saveToFolder` | function | Save a filled form into a folder of yours. |
| `saveWith` | function | Save through your own storage function (object storage, a document system). |
| `mergePdfs` | function | Several filled PDFs as one, in the order given. |
| `signersOf` | function | Who signs a form, from its map. |
| `approve` | function | Record a person's yes for one file going to one place. |
| `destination` | value | The words that name where a hand-off goes. |
| `memoryLedger` | function | A ledger that lasts as long as the program runs. |
| `NotApproved` | class | Thrown when a hand-off is asked for without a person's approval. |
| `AlreadySent` | class | Thrown when the same file has already gone to the same place. |
| `Approval` | type | A person's yes to one hand-off. |
| `Ledger` | type | What was already handed on, so the same file cannot go to the same place twice. |
| `SigningService` | type | A signing service, as FormFill needs it. |
| `Signer` | type | A person who signs, and the signing places on the form that are theirs. |
| `SignatureRequest` | type | A filled file with the people who are to sign it. |
| `SignatureAnswer` | type | A signing service's answer. |
| `Sent` | type | What a hand-off did. |
| `Mail` | type | An email as FormFill hands it to your own mail function. |

## src/hash.ts

| Name | Kind | What it is |
|---|---|---|
| `fileHashOf` | function | SHA-256 of a form file's bytes. |

## src/quote.ts

| Name | Kind | What it is |
|---|---|---|
| `priceQuote` | function | Price the lines of a job from a rate card. |
| `quoteRecord` | function | A priced quote as one record to fill a quote form from. |
| `jobFacts` | function | A job's facts with its customer's own details from the business's records, found by `customer_id` (or another key). |
| `Quote` | type | A priced quote. |
| `QuoteLine` | type | One priced line. |
| `QuoteLineAsked` | type | One line asked for. |

## src/tool.ts

| Name | Kind | What it is |
|---|---|---|
| `inspect` | function | Read a form (Word .docx or a PDF) and say what it holds. |
| `fillWith` | function | Fill a form from one record with your map. |
| `fillMany` | function | Fill one form for many records with the same map. |
| `answerJson` | function | The JSON protocol behind `formfill json`. |
| `ManyAnswer` | type | One answer per record of `fillMany`. |
| `FormFillError` | class | A refusal with a code a program can act on, and words a person can read. |
| `FormFillErrorCode` | type | Why a call was refused. |
| `Inspected` | type | What a form holds, for showing to a person or for building a map in code. |
| `FillRequest` | type | What a fill needs. |

