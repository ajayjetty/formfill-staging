# DRAFT, not published: One form, five hundred rows, one page to check

*Draft post in the owner's voice. Lines in [square brackets] are for the owner. Every claim is true of the code today; the batch in the tests is fifty made-up rows, not five hundred.*

---

Filling one form from one record is a demo. The real job is the list: every member, every supplier, every new starter, this week.

The risk with a list is not the form that fails loudly. It is the one in the middle that went out with a blank where the phone number should be, because row 214 had no phone number and nobody looked.

So when FormFill fills a list, it gives you one page first.

## The page

It says how many records were filled, how many are ready, and how many need a look. Then it says why, most common reason first:

- so many records have no phone number
- so many have a date it could not read
- so many have a clause it could not decide

And then each held record by name, with its own reasons. Every record still gets its own filled file and its own report. The page is what tells you which ones to open.

[One sentence from the owner on a batch that went wrong.]

## What it will not do to make the numbers look better

- It will not fill a blank with a guess so that the record counts as ready.
- It will not read a date like 03/04/2027, because it cannot know which way round it is. That one goes in as written and is flagged.
- It will not treat an empty field as a "no" when deciding a clause.

## When a record is missing something

You can type it in. The report then says the value was typed, by whom and when, and that the record had nothing there. If you want that value kept, one flag writes it back into your spreadsheet, into the empty cell only. Without the flag your records are never touched.

## Useful when the list is long

- Only the rows that match a rule.
- Pick up where a stopped run left off.
- Everything in one zip, with the summary on top.
- Two lists joined on a shared column, with every row that did not match named.

[Link to the repository once it is public.]
