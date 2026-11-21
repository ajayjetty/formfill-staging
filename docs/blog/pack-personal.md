# DRAFT, not published: One person, one annoying form

*Draft post in the owner's voice, written from the "Personal and household" example pack. Lines in [square brackets] are for the owner. The form and the record are made up; what is shown is what the code prints today.*

---

One person with a form they are tired of filling in. The same tool a company uses for thousands of letters works for one. That is the point of it being a library and a command, not a service.

[One or two sentences from the owner on where he has seen this.]

## The form, as someone typed it in Word

```text
APPLICATION
Name: {full_name}
Email: {email}    Phone: {phone}
Role applied for: {role}
When you can work: {available}
Signature: ______________
```

Nothing special was done to it. The blanks are names in curly brackets and lines to sign on.

## The same form, filled from one record

```text
APPLICATION
Name: Ada Example
Email: ada@example.com    Phone: 555-0101
Role applied for: Volunteer repairer
When you can work: Saturdays
Signature: ______________
```

## Where each value came from

| Blank | What went in | From |
|---|---|---|
| full name | Ada Example | personal example record, field "full_name" |
| email | ada@example.com | personal example record, field "email" |
| phone | 555-0101 | personal example record, field "phone" |
| role | Volunteer repairer | personal example record, field "role" |

That table comes with every filled form. It is what lets someone else approve the document without reading it against the records.

## For one person, too

A job application, a club membership, telling everyone you have moved.

The other forms in this pack: Club membership, Change of address letter. All of them are in `docs/PACKS.md`.

[Link to the repository once it is public.]
