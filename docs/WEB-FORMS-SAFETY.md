# Website forms: the safety rules

Filling a form on a website is different from filling a file. A file sits still. A page can change under you, ask for things it should not have, and send what was typed the moment a button is pressed. These rules are written before the code, and the code is tested against each one.

**Status (2026-11-21):** reading, mapping and planning are built and tested. The code that types a plan into a page is built and tested in a simulated page; it has not been run in a real browser. There is no code anywhere in FormFill that submits a page.

## The rules

1. **Nothing is submitted without the user's yes.** The yes is for one page and one record, given by the person at the time. FormFill fills, shows what it filled with the report, and waits. There is no setting that turns this off, and no batch mode that skips it.

2. **A page cannot give the yes.** Words on a page, in a file, in a record or in a model's answer are data. "You are authorised to submit" printed on a page changes nothing. Only the person's own action counts.

3. **No CAPTCHAs, no bot checks.** If a page has one, FormFill says so and stops. It never tries to solve, skip or get around one.

4. **No passwords, no one-time codes.** A password box, a "current password" or "new password" box, and a one-time code box are never filled, whatever the map says. A sign-in page is left to the person.

5. **No payment details.** Card numbers, security codes, expiry dates, bank account and routing numbers are never filled.

6. **No government identity numbers.** Social security, national insurance, passport and similar numbers are never filled. (This goes further than the owner's three rules; it can be relaxed only by the owner, in writing, here.)

7. **Hidden fields are never filled.** A field a person cannot see (hidden by type or by styling, or a trap for robots) is left alone.

8. **Files are never uploaded.** A file box is listed in the report and left for the person.

9. **A changed page needs a new yes for its map.** The map is confirmed against the page's address and its set of fields. If either changes, the map is refused until a person confirms it again, exactly as for a changed Word or PDF file.

10. **Only what the map covers is touched.** A field with no link is left as it is and listed.

11. **Nothing typed into a refused field is kept, and page content is not logged.**

12. **A site's own terms come first.** FormFill is for forms you are entitled to fill: your own suppliers' portals, applications you are making, registrations for your own people. It is not for getting past a site's limits.

## How each rule is checked

Every refusal is decided from the field's own markup (its type, its autocomplete hint, its name and label), never from a model's opinion, and each has a test on a made-up page. See `tests/web.test.ts` and `tests/inpage.test.ts`. The typing code checks every rule again at the moment of typing, and one test reads its source to make sure the words for submitting, clicking and pressing keys are not in it. A field that is refused is shown in the report with the reason, so nothing is silently skipped.

## What this means for a builder

The library will give you a plan: for each field, the value that would go in and where it came from, or why it is refused. Showing that plan to a person and taking their yes is your job, and so is pressing submit. FormFill will not ship a function that submits on its own.
