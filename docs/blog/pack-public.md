# DRAFT, not published: A school office, a register, and a stack of forms

*Draft post in the owner's voice, written from the "Education and public services" example pack. Lines in [square brackets] are for the owner. The form and the record are made up; what is shown is what the code prints today.*

---

A school office, or a council desk. Enrolment and permit forms are filled from a register the office already keeps. A batch with one summary page shows which records are missing something before anything is printed.

[One or two sentences from the owner on where he has seen this.]

## The form, as someone typed it in Word

```text
ENROLMENT
Pupil: {pupil_name}    Year group: {year_group}
Parent or guardian: {guardian_name}    Phone: {guardian_phone}
Photographs may be taken: [ ]
May go on local trips: [ ]
Signed: ______________
```

Nothing special was done to it. The blanks are names in curly brackets and lines to sign on.

## The same form, filled from one record

```text
ENROLMENT
Pupil: Dana Sample    Year group: Year 4
Parent or guardian: Carlos Sample    Phone: 555-0103
Photographs may be taken: [ ]
May go on local trips: [x]
Signed: ______________
```

## Where each value came from

| Blank | What went in | From |
|---|---|---|
| pupil name | Dana Sample | public example record, field "pupil_name" |
| year group | Year 4 | public example record, field "year_group" |
| guardian name | Carlos Sample | public example record, field "guardian_name" |
| guardian phone | 555-0103 | public example record, field "guardian_phone" |

That table comes with every filled form. It is what lets someone else approve the document without reading it against the records.

## For one person, too

A parent enrolling a child; a resident applying for a permit.

The other forms in this pack: Permit application. All of them are in `docs/PACKS.md`.

[Link to the repository once it is public.]
