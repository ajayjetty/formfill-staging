# Records: where the values come from

A form is filled from a **record**: one row of named values. FormFill reads records from wherever you keep them, and every report says where each value came from, down to the row and the field.

## Sources

| Source | Command | Library | Each record is called |
|---|---|---|---|
| CSV file | `people.csv` | `fromCsvFile(path)` | `row 3` (as a spreadsheet numbers it; the header is row 1) |
| JSON file | `people.json --path data.items` | `fromJsonFile(path, "data.items")` | `item 2` |
| Excel workbook | `people.xlsx --sheet Members` | `fromXlsxFile(path, { sheet })` | `row 3` |
| An API call | `--api https://... --path data.items --auth-env NAME` | `fromApi({ url, headers, path })` | `item 2` |
| A SQLite table | `--sqlite file.db --table members --key id` | `fromSqliteTable(file, table, { key })` | `id 41` |
| A SQLite query | `--sqlite file.db --sql "select ..." --key id` | `fromSqlite(file, sql, { key })` | `id 41` |
| Postgres, MySQL, any database | library only | `fromQuery(() => yourDriver.query(...), { source, key })` | `id 41` |
| A FHIR bundle (Patient, Coverage) | library only | `fromFhirBundle(bundle, name)` | `Patient ex-1` |
| A Google Sheet | library only | fetch the values yourself, then `fromJsonValue(rows, name)` | what you choose |

Runnable examples for the last two, with stand-ins so they need no database and no Google account: [examples/records-database.ts](../examples/records-database.ts), [examples/records-google-sheet.ts](../examples/records-google-sheet.ts). Both are run by the test suite.

**Notes on each**

- **CSV:** quoted cells, commas and line breaks inside quotes, and doubled quotes are read. A column name used twice, or left empty, is refused.
- **A very large CSV:** a program can take its records one at a time with `for await (const { record, where } of eachCsvRecord(path))`, which never holds more than the piece being read.
- **JSON:** nested objects become dotted fields (`address.city`). A list of plain values is joined with commas. A list of objects stays as it is, for repeating rows.
- **Excel:** the first row is the field names. A cell shown as a date is read as a day, 2027-01-15.
- **API:** one request, with the headers you give. A key in the query string is never repeated in a report or an error.
- **Databases:** SQLite is opened read-only. For others, use an account that can only read.

## Two sources, joined

The commands on this page run against the example letter (a test runs them). Put it on file first:

```bash
npm run cli -- add examples/forms/welcome-letter.docx --name "Welcome letter"
```

```bash
npm run cli -- propose welcome-letter examples/records/members.csv --proposer examples/word-matcher.ts
```

```bash
npm run cli -- confirm welcome-letter examples/records/members.csv
```

Then fill it from the members list joined to a second list, `examples/records/visits.csv`, on the membership number:

```bash
npm run cli -- fill welcome-letter examples/records/members.csv --join-with examples/records/visits.csv --on membership_number --all
```

In the example, one member has one row in the second list, one has two and one has none. The first is joined; the other two are named as not joined and filled from the first list alone.

Each record of the first source takes the fields of the one record of the second with the same key. The first source's own fields win. A record with no match, or several, takes nothing and is named, so a wrong join is seen. Library: `joinRecordSets(a, b, key)`.

## Which records

- `--row 3` the third record; `--where field=value` the one record with that value; `--all` every record.
- With `--all`: `--only "plan equals Family"` narrows to records where the rule plainly holds (a record that cannot be decided is left out and counted). `--resume` skips records already done. `--zip batch.zip` puts every filled file, every report and the summary in one zip.

A batch ends with a summary: how many are ready, how many need a look, and why, most common reason first.

## Values worked out from a record

Set on a link, shown in the report with their working:

| What | Command | In the report |
|---|---|---|
| A format | `link <form> <blank> start --as date:long` | written as a long date; the record has "2027-01-15" |
| Fields joined | `link <form> <blank> --join "first,last"` | fields "first" + "last" joined |
| A sum | `link <form> <blank> --sum "fee,deposit" --currency USD` | worked out: fee 40 + deposit 25.5 = 65.5 |
| Part of a field | `link <form> <blank> full_name --take "first word"` (or `"last 4 letters"`) | field "full_name", the first word |
| A date later | `link <form> <blank> start --plus-days 14` | worked out: "start" (2027-01-25) plus 14 days |

A part is counted, never understood: the first word of "Dr Ada Example" is "Dr". A value too short to take a part from (a one-word name, say) leaves the blank standing, and the report says why.

## When a record has nothing

A linked field that is empty leaves its blank standing, and the report lists it first. To finish the form, a person supplies the value:

- `--answers answers.json` (a file of `{"field": "value"}`), or `--ask` to be asked at the keyboard; on the web screen, type into the boxes shown after a fill.
- The report then says the value was typed in, by whom (`--typed-by`), when, and that the record had nothing there.
- A typed value never replaces a value the record has.
- `--save-answers` writes typed values back into a CSV or JSON records file, into empty cells only. Without that flag the records file is never changed.
