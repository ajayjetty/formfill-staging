# Good first things to work on

Each is small, has a clear finish line, and is listed in `KNOWN_ISSUES.md` or `TASKS.md`.

| What | Where to look | Done when |
|---|---|---|
| A form saved by Word or Google Docs that reads wrongly | `examples/corpus/`, `tests/docs.test.ts` | A made-up form showing it is in the corpus and its test passes |
| The words printed beside a PDF field, as the field's label | `src/pdfform.ts`, `src/flatpdf.ts` (page text with positions already exists) | A field named "Text1" shows the label printed beside it |
| Lines and boxes drawn as graphics on a flat PDF | `src/flatpdf.ts` | A ruled line is found as a blank in a test |
| A tick-box link you can set on the web screen | `web/index.html` | A tick rule can be made without the command |
| Pictures supplied through the web screen | `src/server.ts`, `web/index.html` | A signature picture can be uploaded with a fill |
| The date of a fill as an ISO date | `src/form.ts`, `src/values.ts` | `--date-locale` accepts an ISO style |
| More words for the stand-in in your language | `src/propose.ts` (`OTHER_LANGUAGES`) | A test like the five existing ones passes for it |
| A never-fill rule that misses a field on a made-up page | `src/web.ts` (`neverFill`), `tests/web.test.ts` | The page is in the made-up site and the field is refused |
| A SQLite store | `src/store.ts` | The store's tests pass on it |
