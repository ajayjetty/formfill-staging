# DRAFT, not published: Four forms, one customer, one address typed once

*Draft post in the owner's voice, written from the "Finance and accounts" example pack. Lines in [square brackets] are for the owner. The form and the record are made up; what is shown is what the code prints today.*

---

A credit union or a lender's back office. Account opening and loan forms repeat the same customer details across several documents. Filling them from one record keeps them consistent, and a sum on a form shows its own working in the report.

[One or two sentences from the owner on where he has seen this.]

## The form, as someone typed it in Word

```text
OPEN AN ACCOUNT (made-up form)
Name: {customer_name}
Address: {address}
Type of account: {account_type}
Opening deposit: {opening_deposit}
[[clause:joint]]Joint holder: {joint_name}[[/clause]]
Signature: ______________
```

Nothing special was done to it. The blanks are names in curly brackets and lines to sign on. The paragraphs that only sometimes apply have a marker either side of them.

## The same form, filled from one record

```text
OPEN AN ACCOUNT (made-up form)
Name: Efua Testcase
Address: 22 Mock Avenue, Anytown
Type of account: Savings
Opening deposit: $250.00
Signature: ______________
```

## Why each optional paragraph is in or out

- **joint**: out. Rule not met: it is a joint account

Nobody asked a model whether a paragraph belonged. A person wrote the rule once, and the report prints the rule's own words as the reason.

## Where each value came from

| Blank | What went in | From |
|---|---|---|
| customer name | Efua Testcase | finance example record, field "customer_name" |
| address | 22 Mock Avenue, Anytown | finance example record, field "address" |
| account type | Savings | finance example record, field "account_type" |
| opening deposit | $250.00 | finance example record, field "opening_deposit" (written as money in USD; the record has "250") |

That table comes with every filled form. It is what lets someone else approve the document without reading it against the records.

## For one person, too

Someone applying for a loan who has typed their address four times already.

## A caution

Account numbers, card details and identity numbers are left out of these examples on purpose. FormFill never fills them on a website; in a file of your own they are yours to decide.

The other forms in this pack: Loan application, Payment instruction. All of them are in `docs/PACKS.md`.

[Link to the repository once it is public.]
