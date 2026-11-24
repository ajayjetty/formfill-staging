# Regression set

Every bug that was found and fixed gets a line here, naming the test that would go red if it came back. All of them run in CI on every push, so they run before each release. A test (`tests/quality.test.ts`, "D3") fails if a named test stops existing.

No outside user has reported a bug yet, because nothing is released. These were found by the project's own audit, fuzzing and deliberate breaks. A bug a user reports goes here with its date.

| Found | Bug | Test |
|---|---|---|
| 2026-11-21 | A code point out of range in a page or Word file crashed the reader | `tests/hardening.test.ts`: "fuzz: odd web pages are read without a crash" |
| 2026-11-21 | A hand-off could be approved by a bare name, tied to no file or destination | `tests/quality.test.ts`: "F4: a yes is for one file going to one place" |
| 2026-11-21 | The same file could go to the same place twice | `tests/quality.test.ts`: "F5: the same file cannot go to the same place twice" |
| 2026-11-21 | Removing a form deleted it | `tests/quality.test.ts`: "K3: nothing is deleted when a form is removed" |
| 2026-11-21 | A typed value over the limit was cut short without a word | `tests/quality.test.ts`: "J4 and B5: a typed value that is too long is refused whole" |
| 2026-11-21 | A stored form was read back on trust | `tests/quality.test.ts`: "B3: a stored form is checked when it is read back" |
| 2026-11-21 | A failed PDF conversion looked like no converter being set up | `tests/server.test.ts`: "PDF: a converter's answer is passed through, a converter that fails says so" |
| 2026-11-21 | A `null` body gave a 500; a bad clause rule was dropped quietly; a row number as text was coerced | `tests/routes.test.ts`: "B4 and B6: every route refuses wrong input" |
| 2026-11-21 | A model call had no time limit and was retried without saying | `tests/propose.test.ts`: "J5: a model call that hangs is stopped" |
| 2026-11-21 | A control on the web screen had no name | `tests/page.test.ts`: "the page, used as a person uses it" |
| 2026-11-21 | A password field was refused only by its words, untested by its type | `tests/web.test.ts`: "passwords, one-time codes, card details and identity numbers are never planned for" |
| 2026-11-24 | A CSV report named the wrong row after a blank line or a cell spanning lines | `tests/records.test.ts`: "row numbers are rows as a spreadsheet shows them" |
| 2026-11-24 | A CSV row with more cells than columns lost the extra cells without a word | `tests/records.test.ts`: "a row with more cells than columns is refused and its line is named" |
| 2026-11-24 | A blank answered twice by a model kept the second answer without a word | `tests/propose.test.ts`: "a blank answered twice keeps the first answer and says so" |
| 2026-11-24 | A garbled model answer surfaced as a raw parse error | `tests/propose.test.ts`: "a garbled model answer is a plain error, not a raw parse error, and changes nothing" |
