# The form filler tool, for developers

FormFill cut down to what a program needs: **two calls**, a map you keep yourself, and refusals with a code. No model is asked by either call. Use it from TypeScript, or from any language through one command that takes JSON and gives JSON.

## Two calls

| Call | What it does |
|---|---|
| `inspect(file)` | Reads a Word `.docx` or a PDF form and says what it holds: each blank's id, label and the line it stands on, its optional clauses, its repeating parts, and anything that would stop it being used |
| `fillWith(file, { links, record, rules?, recordFrom?, today?, dateLocale?, flatten? })` | Fills it from one record with your links. Returns the filled file, its kind and the report: each blank, what went in, and where it came from |
| `fillMany(file, { links, records, recordFrom? })` | The same for many records. A record that cannot be filled is answered with its code, and the rest still go |

A runnable example: [examples/dev/fill.ts](../examples/dev/fill.ts) (`npx tsx examples/dev/fill.ts`; the test suite runs the same calls).

## The map is yours

`links` maps each blank id from `inspect` to where its value comes from. Keep it as plain JSON next to your form. Passing it to `fillWith` is your program saying yes to it, so the tool checks it every time and refuses one that does not fit the form in front of it. A map made for last year's form fails loudly rather than filling the wrong place.

| Link | Fills the blank with |
|---|---|
| `{ "fill": "record", "field": "name" }` | a field of the record; add `"format"` for a date, money, a number or case |
| `{ "fill": "today" }` | the date of the fill |
| `{ "fill": "fixed", "value": "text" }` | the same text every time |
| `{ "fill": "join", "fields": ["first", "last"] }` | several fields, joined |
| `{ "fill": "sum", "fields": ["a", "b"], "currency": "USD" }` | a sum, with its working in the report |
| `{ "fill": "part", "field": "full_name", "take": "first", "count": 1, "of": "words" }` | part of a field; `"last"` and `"letters"` work too |
| `{ "fill": "dateplus", "field": "start", "days": 30 }` | a date some days after a field's date |
| `{ "fill": "tick", "field": "agreed" }` | a tick in a `[ ]` box on a yes |
| `{ "fill": "signing" }`, `{ "fill": "by_hand" }`, `{ "fill": "ignore" }` | nothing: left for a signature, for a person, or as the form has it |

Every blank needs a link. `rules` switch optional clauses: see the README's "Optional clauses".

## Refusals have codes

Every refusal is a `FormFillError` with a `code`, words a person can read, and `details`. The codes stay the same within a major version; the words may change.

| Code | When |
|---|---|
| `not_a_form` | the bytes are not a Word form or a PDF |
| `unreadable_form` | it is one, but it cannot be read (damaged, XFA, locked) |
| `bad_request` | `links` or `record` is missing or of the wrong shape |
| `unknown_blank` | the map names a blank the form does not have |
| `bad_link` | a link is not one of the kinds above |
| `unknown_field` | the map reads a field the record does not have |
| `map_incomplete` | a blank has no link, or two blanks cannot be told apart |
| `not_filled` | the fill itself failed, for example a letter a PDF's font cannot print |

A value the record lacks is not a refusal. The blank is left standing on the page, and the report lists it first.

## From any language: `formfill json`

One JSON object on standard input, one on standard output, nothing else printed. Files travel as base64. The exit code is 0 when `ok` is true and 2 when it is not.

```json
{ "action": "inspect", "file": "<base64>" }
{ "action": "fill", "file": "<base64>", "links": { "b1": { "fill": "today" } }, "record": { "full_name": "Ada Example" }, "recordFrom": "my app", "today": "2027-01-04T12:00:00Z" }
{ "action": "fill_many", "file": "<base64>", "links": { "b1": { "fill": "today" } }, "records": [{ "full_name": "Ada Example" }, { "full_name": "Bo Sample" }] }
```

An answer is `{ "ok": true, ... }` with what the call returns (for a fill: `ext`, `file` in base64 and `report`; for `fill_many`, `results`: one such answer per record, each `ok` or not), or `{ "ok": false, "code", "error", "details" }`.

[examples/dev/fill.py](../examples/dev/fill.py) fills a form from Python with the standard library only. The test suite runs it.

## What this tool does not do

- **Propose a map.** That is the one step where a model may help; it is in the full library (`proposeMap`) and is left out here on purpose.
- **Keep anything.** No store, no log, no accounts. For those, use the full library or the web server ([docs/API.md](API.md)).
- **Fill web forms.** See [docs/WEB-FORMS.md](WEB-FORMS.md).

## Tested how

`tests/tool.test.ts`: both calls on Word and PDF forms; each refusal code; the JSON command, its exit codes and that it prints nothing else; the Python and TypeScript examples, run; and 400 malformed JSON requests, each of which must get an answer with one of the codes above and never a crash.

## Stability

FormFill is at 0.1, unreleased. The names `inspect`, `fillWith`, `fillMany`, `answerJson`, `FormFillError` and the codes above are the surface this page promises to keep within a major version once 1.0 is out. Until then they may change, and each change will be in [CHANGELOG.md](../CHANGELOG.md).
