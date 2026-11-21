# DRAFT, not published: The lawyer writes the clause. The rule decides when it goes in

*Draft post in the owner's voice, written from the "Legal" example pack. Lines in [square brackets] are for the owner. The form and the record are made up; what is shown is what the code prints today.*

---

A small firm's secretary, or a legal operations team. Engagement letters and notices are built from approved paragraphs. Marking each optional paragraph in the Word file and writing its rule keeps the lawyer in charge of the wording and makes the choice repeatable.

[One or two sentences from the owner on where he has seen this.]

## The form, as someone typed it in Word

```text
Date: ____
Dear {client_name},
Thank you for instructing us in the matter of: {matter}.
[[clause:fixed]]Our fee for this work is a fixed fee of {fixed_fee}.[[/clause]]
[[clause:hourly]]Our fee is charged at {hourly_rate} an hour.[[/clause]]
The lawyer responsible is {responsible_lawyer}.
Signed: ______________    Agreed by the client: ______________
```

Nothing special was done to it. The blanks are names in curly brackets and lines to sign on. The paragraphs that only sometimes apply have a marker either side of them.

## The same form, filled from one record

```text
Date: January 4, 2027
Dear Fish & Chips Sample Ltd,
Thank you for instructing us in the matter of: Dispute about a late delivery.
Our fee for this work is a fixed fee of $1,800.00.
The lawyer responsible is G. Example.
Signed: ______________    Agreed by the client: ______________
```

## Why each optional paragraph is in or out

- **fixed**: in. Rule met: the fee is fixed
- **hourly**: out. Rule not met: the fee is hourly

Nobody asked a model whether a paragraph belonged. A person wrote the rule once, and the report prints the rule's own words as the reason.

## Where each value came from

| Blank | What went in | From |
|---|---|---|
| Date | January 4, 2027 | The date of this fill. |
| client name | Fish & Chips Sample Ltd | legal example record, field "client_name" |
| matter | Dispute about a late delivery | legal example record, field "matter" |
| fixed fee | $1,800.00 | legal example record, field "fixed_fee" (written as money in USD; the record has "1800") |

That table comes with every filled form. It is what lets someone else approve the document without reading it against the records.

## For one person, too

Someone sending a formal notice to a builder who has not finished the job.

## A caution

Nothing here is legal advice, and no form here is a court's own form.

The other forms in this pack: Court-style cover sheet, Notice before action. All of them are in `docs/PACKS.md`.

[Link to the repository once it is public.]
