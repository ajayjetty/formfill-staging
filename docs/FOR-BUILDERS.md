# For builders

FormFill is a TypeScript library first. The command and the web screen are thin layers over it.

## The whole thing in one file

[examples/for-builders.ts](../examples/for-builders.ts) reads a form, proposes and confirms a map, fills one record and prints the report. It is run by the test suite.

```bash
npx tsx examples/for-builders.ts
```

## The pieces

| You want to | Call | Model asked? |
|---|---|---|
| Find a form's blanks | `newForm(file, name)` or `readBlanks(file)` | No |
| Check a file before using it | `checkFile(file)` | No |
| Get a proposed map | `proposeMap(form, fields)` (your key, or the stand-in) | Once per form, only here |
| Apply and check links | `setLinks(form, links, fields)`, `mapProblems(form, fields)` | No |
| Record a person's yes | `confirmMap(form, fields)` | No |
| Fill | `fillForm({ form, file, record, recordFrom })` | No |
| Decide clauses on their own | `decideClauses(rules, record)` | No |
| Render the report | `reportMarkdown(report)`, or use the JSON | No |
| Make a PDF | `docxToPdf(docx)` (needs LibreOffice or Gotenberg) | No |

A `Form` is plain JSON: keep it in your own database. A record source is anything that returns rows; see the table in the README. The Word engine underneath is exported as `docx` if you want to work on the file yourself.

## Things to build on it

- "Upload your own form" inside a CRM, a practice system or a back-office tool.
- A batch job that turns last night's new rows into this morning's letters, with one page for a reviewer.
- A check in a pipeline: `formfill check form.docx` fails the build when a form has blanks that cannot be told apart.
- A chat tool: let an assistant call `fillForm` and hand back the file with the report, so its answer shows its sources.

## What it will not do for you

It does not design forms, read values out of filled forms, or send anything anywhere. See `KNOWN_ISSUES.md` for the limits, and `ROADMAP.md` for PDF and website forms, which are planned and not built.
