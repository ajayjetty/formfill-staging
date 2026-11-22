# Use cases, with worked examples

Three kinds of form cover most of what people fill by hand: **letters**, **contracts** and **applications**. Each has a short walk-through below using the made-up Example Tool Library and its made-up members list. Every command on this page is run by the test suite (`tests/walkthrough.test.ts`), so the page cannot drift from the tool.

The commands use `npm run cli --` from a checkout. With the package installed, write `formfill` instead.

## 1. Letters

**The job.** The same letter to many people, each with their own details: a welcome letter, a renewal notice, a reference, an appointment confirmation.

**Who it is for.**
- *A person or a club:* a membership secretary sending welcome letters without retyping names.
- *A company:* a customer service team answering from a case record with an approved letter, where a reviewer can see which field every value came from.

**Walk-through.** The form is `examples/forms/welcome-letter.docx`. It has a date, a `{{member_name}}` split across three runs of text, a boxed membership number, a plan, a fee and a due date, and a signature line.

```bash
npm run cli -- add examples/forms/welcome-letter.docx --name "Welcome letter"
```

```bash
npm run cli -- propose welcome-letter examples/records/members.csv --proposer examples/word-matcher.ts
```

Read the proposed map. Here the stand-in gets all seven: the date becomes the date of the fill, the signature line is left for signing, and the rest come from the CSV.

```bash
npm run cli -- confirm welcome-letter examples/records/members.csv
```

```bash
npm run cli -- fill welcome-letter examples/records/members.csv --all --date-locale en-GB
```

Three letters, three reports. The fee column holds "$65.00" and the form prints its own "$", so the letter says "$65.00" once and the report notes the shortening.

## 2. Contracts with optional clauses

**The job.** One agreement whose wording changes with the facts: a late-fee clause only when a fee is set, a safety clause only for powered equipment, a guarantor clause only for some customers.

**Who it is for.**
- *A person or a club:* a tool library lending a drill and a ladder on the same agreement.
- *A company:* a legal or operations team that wants clause choices made by a written rule, the same way every time, with the reason printed beside each one. Nobody asks a model whether a clause belongs.

**Walk-through.** The form is `examples/forms/loan-agreement.docx`. Its clauses are marked in the Word file with `[[clause:late_fee]]` and `[[clause:power_tool_safety]]`.

```bash
npm run cli -- add examples/forms/loan-agreement.docx --name "Loan agreement"
```

```bash
npm run cli -- propose loan-agreement examples/records/members.csv --proposer examples/word-matcher.ts
```

The stand-in links eight of nine blanks and says the late fee is not linked. Link it, and write the two rules:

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

```bash
npm run cli -- fill loan-agreement examples/records/members.csv --all
```

The first record gets the late-fee clause and not the safety clause. The second gets the safety clause and not the late fee. For the third, `item_powered` is empty: the rule cannot be decided, so the clause is kept in, flagged, and the command ends with exit code 2 ("something needs a look"). An empty field is never read as a no.

## 3. Applications and intake forms

**The job.** A form with a table of labelled cells and a few boxes: a membership application, a supplier form, a patient registration, a new-starter form.

**Who it is for.**
- *A person:* filling the same details into yet another application.
- *A company:* an HR or onboarding team pre-filling a form from the record it already holds, leaving the signature and the signing date for the person.

**Walk-through.** The form is `examples/forms/membership-application.docx`: a seven-row table with an empty cell beside each label, a plan box, two emergency-contact blanks on one line with captions after them, and a signature and date.

```bash
npm run cli -- add examples/forms/membership-application.docx --name "Membership application"
```

```bash
npm run cli -- propose membership-application examples/records/members.csv --proposer examples/word-matcher.ts
```

The stand-in proposes the date of the fill for the last "Date". It sits beside the applicant's signature, so it is the applicant's to write:

```bash
npm run cli -- link membership-application b12 @sign
```

```bash
npm run cli -- confirm membership-application examples/records/members.csv
```

```bash
npm run cli -- fill membership-application examples/records/members.csv --row 3
```

The third record has no phone number. Its Phone cell keeps a line to write on, the report lists that blank first as "Still blank", and the command ends with exit code 2.

## What to take from the three

- The form is the person's own Word file. Nothing was redesigned to fit a tool.
- A person confirmed each map once. Every fill after that was plain code.
- Each filled file came with a report, and anything that needed a look was said first.
