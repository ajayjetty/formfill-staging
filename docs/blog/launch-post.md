# DRAFT, not published: I stopped retyping the same details into the same forms

*Draft launch post in the owner's voice. Nothing here is published. Lines in [square brackets] are for the owner to fill in or cut. Every claim about the tool is true of the code today; where something is not proven yet, the post says so.*

---

Every office I have seen has a folder of Word forms. A letter that goes out every week. A contract with two clauses that only sometimes apply. An application with a table of boxes. And somewhere nearby, a spreadsheet that already holds everything those forms ask for.

Someone sits between the two and retypes.

[One or two sentences from the owner on where he saw this first.]

I built FormFill to take that job away without taking the form away. It is open source, MIT licensed, and it runs on your own machine.

## What it does

You give it a Word form you already use. Not a template you rebuild in a new tool. Your file, as it is.

1. **It finds the blanks.** Lines of underscores, boxes, names in curly or angle brackets, empty table cells beside a label. It does this from the layout. No AI is involved in this step.
2. **It proposes which field each blank wants.** Here a model can help: it sees the blanks and your column names, and suggests a map. It never sees your rows.
3. **You confirm the map. Once.** You read it, fix what is wrong, and say yes.
4. **After that, it just fills.** No model call. The same form and the same record give the same document every time. Optional clauses are switched by plain rules you wrote, such as "include the late fee clause when a late fee is set".
5. **Every filled form comes with a report.** Each blank, what went in, and where the value came from, down to the row and the column. Anything that needs a look is listed first.

## The part I care most about

Filling a form is not the hard part. Being able to hand it over is.

If you cannot see where each value came from, you have to read the whole document against your records every time. Do that twice and you may as well have typed it yourself. So the report is not an extra. It is the product.

Three rules follow from that, and the code holds to all three:

- **A blank with no value stays on the page.** A blank you can see is the right failure. An empty space that looks finished is the wrong one.
- **An empty field is never read as a no.** If a rule for a clause cannot be decided, the clause stays in, it is flagged, and the document is marked not ready.
- **The report only says what is known.** It never says "this form is complete". It says what it found, what it filled, and tells you to read it before it goes.

## Try it

You need Node 22. No key, no account.

```bash
sh setup.sh
```

That fills three made-up forms (a letter, a contract with optional clauses, an application) from a made-up list of members, and writes a report for each. Then:

```bash
npm run web
```

for a small screen on your own machine, or use it as a command or a library.

## What it does not do yet

I would rather you hear this from me than find it.

- **Word forms only.** PDF forms and forms on websites are on the roadmap, not in the code.
- **PDF output needs LibreOffice or a Gotenberg service on your machine.** [Owner: confirm after the PDF test has passed on your machine, or keep the next sentence.] It has not been proven on the machine it was built on.
- **The model step has not been run against a live key yet.** [Owner: remove after the first live run.] Without a key it uses a simple word matcher, which is enough to try it.
- **The web screen is for one person on one machine.** No sign-in. Do not put it on a network.
- The full list is in `KNOWN_ISSUES.md`. I keep it honest on purpose.

## Where it is going

Over the next year: PDF forms, then forms on websites.

The website part has one rule I will not bend: **it fills, it shows you, and it waits.** Nothing is ever submitted without your yes. It will not solve a CAPTCHA, and it will not type a password or card details. If a form filler can press submit on its own, sooner or later it will press it on the wrong thing.

The plan, month by month, is in `ROADMAP.md`, with the 200 tasks behind it in `TASKS.md`.

## Who this is for

- **If you build software:** it is a library. "Upload your own form" becomes a feature you can ship without building a template designer.
- **If you run a team that sends paperwork:** HR, customer service, operations, legal. Pre-fill from what you already hold, and give the reviewer a page that shows the source of every value.
- **If you are one person with one annoying form:** it works for that too.

FormFill is part of OpenJetty, [one sentence from the owner on what OpenJetty is].

[Link to the repository once it is public. Until the owner says publish, there is none.]
