# Manual test

A hand test for the owner. It takes about fifteen minutes and needs no key. Tick each line as you go. If a line does not match, that is a finding: note what you saw.

## 1. Setup and demo

```bash
sh setup.sh
```

- [ ] It finishes without an error.
- [ ] It prints three forms: "Welcome letter: 7 blanks found", "Loan agreement: 9 blanks found, optional clauses: late_fee, power_tool_safety", "Membership application: 12 blanks found".
- [ ] For the loan agreement, row 4 says "Not ready to send" (one clause could not be decided).
- [ ] For the membership application, row 4 says "1 blank had nothing in the record".

## 2. Look at the filled files

Open the folder `examples/out/` and open these in Word (or Pages):

- [ ] `welcome-letter-row-3.docx`: addressed to "Carlos Sample & Sons", membership number M-1002, Family plan, fee $65.00 due 15 January 2027. Only one "$" before the fee. The signature line is still a line.
- [ ] `loan-agreement-row-2.docx`: has the "Late return" paragraph with $2.00, and has NO "Powered equipment" paragraph. No `[[clause` text anywhere.
- [ ] `loan-agreement-row-3.docx`: has NO "Late return" paragraph, and has the "Powered equipment" paragraph. "runs for 7 days".
- [ ] `membership-application-row-4.docx`: the table is filled, and the Phone cell shows a line of underscores (that record has no phone).
- [ ] The headings are still bold and nothing else about the layout has moved.

Open `loan-agreement-row-4.report.md`:

- [ ] The headline says "Not ready to send".
- [ ] Each filled row names `members.csv, row 4` and a field.
- [ ] The clause table says `power_tool_safety` could not be decided because "item_powered" is empty.

## 3. The web screen

```bash
npm run web
```

Open `http://127.0.0.1:4173`.

- [ ] Step 1: upload `examples/forms/loan-agreement.docx`. It appears in the list with 9 blanks.
- [ ] Step 2: choose `examples/records/members.csv`. It says 3 records, 18 fields.
- [ ] Step 3: press "Propose a map". Eight blanks get a link; the "Late return" blank says "Not linked", and a note explains it.
- [ ] The "Yes, this map is right" button is greyed out while that blank is unlinked.
- [ ] Set the "Late return" blank to `late_fee_per_day`. Set `late_fee` to "In when late_fee_per_day / has a value". Set `power_tool_safety` to "In when item_powered / equals / yes".
- [ ] Press "Yes, this map is right". The tag changes to "Confirmed".
- [ ] Step 4: pick row 3 and press "Fill the form". A report appears. Download the Word file and check it matches section 2.
- [ ] Change any link in step 3. The tag goes back to "Not confirmed yet" and "Fill the form" is greyed out.

Stop the server with Ctrl+C.

## 4. Your own form

- [ ] Take a Word form you really use. Make sure its blanks are underscores, `[ ]`, or `{names}`. Upload it.
- [ ] Are all the blanks found? Note any that are missed and how they are printed.
- [ ] Make a small CSV with one made-up row, propose, correct, confirm, fill.
- [ ] Open the result in Word. Does it look like your form, filled?

This is the test that matters most. The example forms were built by code; yours was not.

## 5. PDF (only if LibreOffice is installed)

- [ ] On the web screen tick "also make a PDF" and fill. A PDF link appears and the PDF matches the Word file.
- [ ] Without LibreOffice: ticking the box gives the message "No PDF: no converter is set up on this machine", and no file.

## 6. Your own key (optional, costs a little)

- [ ] Put your key in `.env` as `ANTHROPIC_API_KEY=...` and start the web screen again. The top line says which model proposes maps.
- [ ] Press "Propose a map" on the loan agreement. Compare its map with the stand-in's.

This path has not been run live before. Anything odd here is worth writing down.

## 7. The automatic tests

```bash
npm test
```

- [ ] All tests pass.
