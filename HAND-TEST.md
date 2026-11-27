# Hand test

Five cases, about 15 minutes. Every expected result below was produced on 2026-11-27 by running the same steps on this repository with no key. A result that differs is a finding: write down the case number and what you saw.

You need Node 22.13 or later and a terminal open in this folder. No key is needed. Nothing here sends anything anywhere.

## 1. One command sets it up and fills the demo (3 minutes)

```bash
sh setup.sh
```

**Expected.** It ends without an error, and the lines that start with `==` read:

```text
== Welcome letter: 7 blanks found
== Loan agreement: 9 blanks found, optional clauses: late_fee, power_tool_safety
== Membership application: 12 blanks found
```

The last loan agreement line is `row 4: Filled 7 of 9 blanks. 1 clause could not be decided. Not ready to send.` and the last membership line is `row 4: Filled 9 of 12 blanks. 1 blank had nothing in the record. Not ready to send.` Open `examples/out/loan-agreement-row-3.docx` in Word: the borrower is **Carlos Sample & Sons of 9 Demo Street**, and both signature lines are still underscores.

## 2. The web screen fills a form and says what is missing (5 minutes)

```bash
npm run web
```

Open `http://127.0.0.1:4173`, then:

1. **Upload a form**: `examples/forms/loan-agreement.docx`. **Expected:** the list shows `loan-agreement (9 blanks)`.
2. **Choose a CSV or JSON file**: `examples/records/members.csv`. **Expected:** `members.csv: 3 records, 18 fields.`
3. Press **Propose a map**. **Expected:** only "item description" is linked; the note says only blanks named exactly like a column are linked.
4. Set the other eight lists: date: *The date of the fill*; borrower name: `full_name`; borrower address: `street_address`; Term: `loan_days`; Deposit: `deposit`; Late return: `late_fee_per_day`; both "Signed" lines: *Leave it, for signing*.
5. Press **Yes, this map is right**. **Expected:** the tag changes to "Confirmed" with today's date and time.
6. Pick **row 3: M-1002** and press **Fill the form**.

**Expected:** an orange line, **"Filled 6 of 9 blanks. 1 blank had nothing in the record. Not ready to send."** The first row of the table is "Late return..." marked **Still blank**, with `members.csv, row 3, field "late_fee_per_day" is empty.` The borrower name row says `Carlos Sample & Sons`, from `members.csv, row 3, field "full_name"`.

Stop the screen with Ctrl+C when done.

## 3. It refuses what it should (2 minutes)

```bash
FORMFILL_DATA_DIR=/tmp/ff-hand npm run -s cli -- add examples/forms/welcome-letter.docx --name "Welcome letter"
```

```bash
FORMFILL_DATA_DIR=/tmp/ff-hand npm run -s cli -- fill welcome-letter examples/records/members.csv
```

**Expected:** `The map for "Welcome letter" is not confirmed yet. Confirm it once, then fill.` and no file is written.

```bash
npm run -s cli -- page examples/web/join.html --url https://site.example/join
```

**Expected:** "can be filled" for Full name and Email only; **NEVER FILLED** for the password, the texted code, the card number, the security code and the social security number, each with its reason.

## 4. A form saved by Microsoft Word (3 minutes)

Make up a short form in Word with a few blanks typed as underscores (`Name: ________`), one `[   ]` box, and a two-column table with a label in each left cell and the right cell empty. Save it as `.docx`, then:

```bash
npm run -s cli -- check ~/Desktop/my-word-form.docx
```

**Expected:** one line per blank, and the count on the first line equals the number of blanks you typed. Each is listed with the line it stands on. If any blank is missed or a word is taken for a blank, that is the finding we need most: send the file.

Then upload it on the web screen (case 2), link it to `members.csv`, fill row 2, download the Word file and open it in Word. **Expected:** only the blanks changed; fonts, spacing and the table look as you made them.

## 5. The same form saved by Google Docs (2 minutes)

Make the same form in Google Docs, **File > Download > Microsoft Word (.docx)**, and repeat case 4 with that file.

**Expected:** the same count and the same blanks as the Word copy, and the filled file opens in Word and in Google Docs with only the blanks changed.

Cases 4 and 5 have not been run by anyone yet: no form saved by Word or Google Docs has been tested. They are the point of this hand test.
