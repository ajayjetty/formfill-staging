# DRAFT, not published: The referral letter that gets retyped every day

*Draft post in the owner's voice, written from the "Healthcare administration" example pack. Lines in [square brackets] are for the owner. The form and the record are made up; what is shown is what the code prints today.*

---

A clinic's front desk and its referral coordinator. A practice sends the same referral letters, authorization requests and consent forms every day, from details it already holds. Pre-filling them from the patient list, with a report of where each value came from, removes retyping and leaves the clinical wording alone.

[One or two sentences from the owner on where he has seen this.]

## The form, as someone typed it in Word

```text
REFERRAL
Date: ____
To: {referred_to}
Re: {patient_name}, born {date_of_birth}, patient number {patient_id}
Reason for referral: {reason}
[[clause:urgent]]This referral is URGENT. Please see the patient within two weeks.[[/clause]]
[[clause:interpreter]]The patient needs an interpreter. Language: {language}.[[/clause]]
Referring clinician: {referring_clinician}
Signature: ______________
```

Nothing special was done to it. The blanks are names in curly brackets and lines to sign on. The paragraphs that only sometimes apply have a marker either side of them.

## The same form, filled from one record

```text
REFERRAL
Date: January 4, 2027
To: Example Physiotherapy Centre
Re: Ada Example, born March 1, 1990, patient number EX-0001
Reason for referral: Persistent lower back pain for six weeks
The patient needs an interpreter. Language: Spanish.
Referring clinician: Dr Bea Sample
Signature: ______________
```

## Why each optional paragraph is in or out

- **urgent**: out. Rule not met: the referral is marked urgent
- **interpreter**: in. Rule met: an interpreter is needed

Nobody asked a model whether a paragraph belonged. A person wrote the rule once, and the report prints the rule's own words as the reason.

## Where each value came from

| Blank | What went in | From |
|---|---|---|
| Date | January 4, 2027 | The date of this fill. |
| referred to | Example Physiotherapy Centre | healthcare example record, field "referred_to" |
| patient name | Ada Example | healthcare example record, field "patient_name" |
| date of birth | March 1, 1990 | healthcare example record, field "date_of_birth" (written as a long date; the record has "1990-03-01") |

That table comes with every filled form. It is what lets someone else approve the document without reading it against the records.

## For one person, too

A carer filling a relative's details into yet another clinic form.

## A caution

FormFill is not certified for any healthcare use and is not an implementation of any payer's authorization interface. The patient and every detail below are made up. Your own data rules decide whether records like these may go through any tool.

The other forms in this pack: Authorization request, Consent to share records. All of them are in `docs/PACKS.md`.

[Link to the repository once it is public.]
