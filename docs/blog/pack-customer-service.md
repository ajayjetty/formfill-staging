# DRAFT, not published: A reply with money in it should show its working

*Draft post in the owner's voice, written from the "Customer service" example pack. Lines in [square brackets] are for the owner. The form and the record are made up; what is shown is what the code prints today.*

---

A support team answering from a case record. Replies that carry money or a decision should use approved wording and the case's own facts. A filled letter with a report lets a reviewer approve a batch from one page.

[One or two sentences from the owner on where he has seen this.]

## The form, as someone typed it in Word

```text
Date: ____
Dear {customer_name},
Thank you for telling us that your {item} {issue}. We are sorry.
Your case number is {case_number}.
[[clause:goodwill]]As an apology we have added a credit of {goodwill_amount} to your account.[[/clause]]
Yours sincerely,
{agent_name}
```

Nothing special was done to it. The blanks are names in curly brackets and lines to sign on. The paragraphs that only sometimes apply have a marker either side of them.

## The same form, filled from one record

```text
Date: January 4, 2027
Dear Ada Example,
Thank you for telling us that your Cordless drill arrived with a cracked casing. We are sorry.
Your case number is C-10042.
As an apology we have added a credit of $10.00 to your account.
Yours sincerely,
Ben Sample
```

## Why each optional paragraph is in or out

- **goodwill**: in. Rule met: a goodwill credit was approved

Nobody asked a model whether a paragraph belonged. A person wrote the rule once, and the report prints the rule's own words as the reason.

## Where each value came from

| Blank | What went in | From |
|---|---|---|
| Date | January 4, 2027 | The date of this fill. |
| customer name | Ada Example | customer-service example record, field "customer_name" |
| item | Cordless drill | customer-service example record, field "item" |
| issue | arrived with a cracked casing | customer-service example record, field "issue" |

That table comes with every filled form. It is what lets someone else approve the document without reading it against the records.

## For one person, too

A sole trader sending the same polite refund letter with the right order number.

The other forms in this pack: Refund confirmation, Account change letter. All of them are in `docs/PACKS.md`.

[Link to the repository once it is public.]
