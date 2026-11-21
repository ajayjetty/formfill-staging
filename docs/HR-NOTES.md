# HR forms: what the rules ask, and what FormFill covers

This note is about the United States Form I-9, as one example of an HR form with rules attached to how it is kept. It is not legal advice. The sources are in `docs/STATE-OF-THE-ART.md`, section 6.

## What the rule asks of an electronic system

The regulation (8 C.F.R. 274a.2, paragraphs (e) to (i)) lets Form I-9 be completed and kept electronically, on conditions. As summarised by the sources we read:

- The form may be on paper or electronic.
- An electronic system must have controls for the **integrity, accuracy and reliability** of the records.
- When a record is created or changed, the system must make a **secure and permanent record of who accessed it and what they did**.
- Section 2 is completed by the employer within three business days of hire.
- A professional body for HR warns that not every well-known system meets the federal requirements.

Read the regulation itself before relying on any summary, including this one: [8 C.F.R. 274a.2](https://www.law.cornell.edu/cfr/text/8/274a.2).

## What FormFill does that points the same way

- Every filled form comes with a report of each value and where it came from.
- There is a log, only ever added to, of who put a form on file, who confirmed its map and who filled it for which record, with a check that finds a changed line (`docs/AUDIT.md`).
- A filled file can be checked against its report: change the file and it no longer matches.

## What FormFill does not do

- It is **not an I-9 system** and does not claim to meet the regulation. Nobody has assessed it against it.
- It does not examine identity documents, capture signatures, or keep records for the periods the law sets.
- It never fills identity numbers into a web form, by its own rules (`docs/WEB-FORMS-SAFETY.md`).
- Its log can be deleted by someone who controls the machine. A system that must keep a permanent record needs storage that cannot be rewritten.

## A sensible use

Pre-filling the parts of an onboarding pack that come from the record you already hold (name, address, start date, role), leaving the parts the law says a person must do to that person, and keeping the report beside each document. The HR pack in `docs/PACKS.md` shows an offer letter, a contract and a new-starter form done that way.
