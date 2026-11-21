# DRAFT, not published: Your Word file is the template

*Draft post in the owner's voice. Lines in [square brackets] are for the owner. Every claim about the tool is true of the code today.*

---

Every document tool I have tried starts the same way. "First, build your template." Then it hands you its own tags to learn, its own editor to work in, and its own idea of what a form is.

But you already have the form. It is a Word file. Someone in your office made it years ago, legal has signed it off, and it has the letterhead in the right place. The last thing you want is to rebuild it somewhere else and then keep two copies in step.

So FormFill starts from the other end. You do not build a template. You upload the file you already use.

## How it reads a form nobody prepared

It looks at how the page is printed.

- A line of underscores is a blank.
- So is a pair of square brackets with space in them.
- So is a name in curly or angle brackets.
- So is an empty table cell beside a cell with a label in it.

If your form was set up for Word's own mail merge, or has Word's form fields or content controls in it, those count too, by the names you gave them.

No AI is involved in this step. It is plain code reading a file, so it gives the same answer every time, and I can write down exactly what it finds and what it does not. That list is in the docs, and every example in it is a test.

## The one question it asks

Finding a blank is not the same as knowing what goes in it. A line that says "Name: ____" could want a customer, a signatory or a witness.

So it asks once. It proposes which of your columns each blank wants, shows you the line of the form each blank sits on, and you say yes or fix it. From then on that form is filled with no questions and no model.

If you change the form, it notices the file is different and asks again. That is deliberate. [One sentence from the owner on a time a form changed quietly and nobody noticed.]

## What Word will not do for you

Word's own mail merge is good and it is already on your machine. Two things made me want more.

First, a merged letter does not tell you where anything came from. When someone asks "why does this say 40?", you go looking. FormFill hands you a report with every filled form: this blank, this value, this row, this column.

Second, real forms have parts that only sometimes apply. A late-fee paragraph. A safety clause. In FormFill you mark the paragraph in the Word file and write a plain rule for it, such as "include when a late fee is set". And if the record does not say either way, it does not guess. It keeps the clause in, flags it, and marks the document as not ready.

## Try it on your own form

```bash
sh setup.sh
```

```bash
npm run cli -- check your-form.docx
```

The second command only looks. It lists every blank it found and anything that would get in the way. If it misses one, I want to know how that blank was printed.

[Link to the repository once it is public.]
