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
| 2026-11-29 | A value such as "1.234,56" or "Apt 4 $30" was read as a different amount of money | `tests/v2.test.ts`: "a number is read only when the whole value is one number" |
| 2026-11-29 | A sum or a clause rule read digits out of words and mixed currencies | `tests/v2.test.ts`: "a sum and a clause rule read numbers the same strict way" |
| 2026-11-29 | "February 31" was rolled on to March | `tests/v2.test.ts`: "a date is read only when it is a whole, real date" |
| 2026-11-29 | A repeated item's value holding {price} was replaced again | `tests/v2.test.ts`: "a repeated item's value is never read as a placeholder" |
| 2026-11-29 | A table row struck in tracked changes stayed | `tests/v2.test.ts`: "a table row struck in tracked changes goes whole" |
| 2026-11-29 | A blank in a text box was found twice | `tests/v2.test.ts`: "a blank in a text box is found once and filled" |
| 2026-11-29 | Saving a typed value to a CSV dropped blank rows | `tests/v2.test.ts`: "saving a typed value back to a CSV keeps its blank rows" |
| 2026-11-29 | A named content control around a part of a form replaced its words with one blank | `tests/v2.test.ts`: "a named content control around several paragraphs or a table keeps its words" |
| 2026-11-29 | A tick value that was neither yes nor no was silently left unticked | `tests/v2.test.ts`: "a box is ticked or left only on a yes or a no" |
| 2026-11-29 | A value was written level over blanks printed sideways on a flat PDF | `tests/v2.test.ts`: "a flat PDF with blanks printed sideways is refused in words" |
| 2026-11-29 | One damaged form hid every form | `tests/v3.test.ts`: "one damaged form does not hide the others" |
| 2026-11-29 | Replacing a form wrote over the old file and reset the save count | `tests/v3.test.ts`: "a new version of a form keeps the old file and map" |
| 2026-11-29 | One record a PDF could not print stopped a whole batch | `tests/v3.test.ts`: "one record a PDF cannot print does not stop the batch" |
| 2026-11-29 | Two records could share one file name in a batch | `tests/v3.test.ts`: "records whose names collide get files of their own" |
| 2026-11-29 | A text box named userPassword could be filled, and the reader and the typing code disagreed on identity numbers | `tests/v3.test.ts`: "never-fill: the reader and the code that types agree" |
| 2026-11-29 | A date box linked to today could get tomorrow's date | `tests/v3.test.ts`: "a date box linked to today gets the day it is here" |
| 2026-11-30 | A made-up letter said a customer asked on the day it was written | `tests/broad.test.ts`: "the account change letter does not say the customer asked" |
| 2026-11-30 | A Word tick box linked to a plain field printed "no" in the box | `tests/broad.test.ts`: "a Word tick box linked to a plain field is ticked on a yes" |
| 2026-11-29 | A CSV in another encoding printed lost letters | `tests/v4.test.ts`: "a CSV in another encoding is refused in words" |
| 2026-11-29 | A CSV split by semicolons read as one column; an unclosed quote swallowed rows | `tests/v4.test.ts`: "a CSV split by semicolons or tabs" |
| 2026-11-29 | An Excel date went in as a day count such as 46402, and reports named the wrong row | `tests/v4.test.ts`: "Excel: a date cell is a day, not a count" |
| 2026-11-29 | An empty Excel shared text shifted every later text to the wrong cell | `tests/v4.test.ts`: "Excel: an empty shared text does not shift the others" |
| 2026-11-29 | A control character in a value made a Word file that cannot open | `tests/v4.test.ts`: "a value Word cannot hold is not written and is flagged" |
| 2026-12-04 | Two people saving a form at the same moment lost one change; two forms of one name overwrote each other | `tests/hardening.test.ts`: "two people saving one form" |
| 2026-12-04 | A hand-off asked for twice at the same moment went out twice | `tests/hardening.test.ts`: "a file sent twice at the same moment" |
| 2026-12-04 | A small file with its closing tags missing held the server | `tests/hardening.test.ts`: "files and pages built to hold the reader" |
| 2026-12-04 | On a phone, a long printed blank pushed the page off the side | `scripts/phone-pictures.ts` (run by hand) |
