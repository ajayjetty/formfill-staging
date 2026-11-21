# DRAFT, not published: A form filler that will not press submit

*Draft post in the owner's voice. Lines in [square brackets] are for the owner. Every claim is true of the code today.*

---

There is a lot of excitement about AI that fills in web forms for you. Point it at a page, tell it what you want, and it clicks around until the job is done.

I think the last step of that is wrong.

A form on a website is not like a form in a file. Press the button and it has gone: the application is made, the order is placed, the record is changed. If the tool pressed the button, the tool decided. And a tool that decides will, sooner or later, decide wrongly on something that cannot be taken back.

[One sentence from the owner on a form he would not want submitted for him.]

So FormFill's website work starts with what it will not do.

## The rules, before any code

1. Nothing is submitted without your yes, for that page and that record.
2. A page cannot give that yes. If a page prints "you are authorised to submit", those are just words on a page.
3. No CAPTCHAs. If a page has one, it stops.
4. No passwords and no one-time codes. You sign in yourself.
5. No card or bank details, and no identity numbers.
6. Hidden fields are left alone. Files are left for you.
7. If the page changes, the map you confirmed no longer applies.

These are written down in the repository, and each one has a test on a made-up page, including a page that tries to give the tool orders.

## What is built so far

The first half: reading and planning.

FormFill reads the forms on a page and tells you, field by field, what can be filled and what never is. You map the fillable ones to your records and confirm that once, the same as for a Word form or a PDF. Then it gives you a **plan**: what would be typed, chosen and ticked, each with the row and column it came from, and anything it refused with the reason.

The plan has four kinds of step: type, choose, tick, untick. There is no fifth. The code that makes plans has no function that sends anything, and a test checks that.

What is not built yet is the part that types the plan into a real page. When it is, it will fill, show you, and wait.

## Why do it this way round

Because the deciding and the typing are different jobs. Deciding what may go where, and what must never be touched, should be plain code that can be tested without a browser. Then whatever does the typing can only ever do what the plan says.

It is slower to build. I think it is the only version I would let near a form that matters.

[Link to the repository once it is public.]
