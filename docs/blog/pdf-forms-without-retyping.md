# DRAFT, not published: PDF forms without retyping

*Draft post in the owner's voice. Lines in [square brackets] are for the owner. Every claim is true of the code today.*

---

The PDF form is the one that gets retyped most. Someone opens it, clicks into the first box, and copies a name out of a spreadsheet. Then an address. Then a date, in whatever order they think the form wants it.

[One sentence from the owner on a PDF form he has had to fill too many times.]

FormFill now fills PDF forms that have fields, the same way it fills Word forms.

## Same four steps

1. It reads the form's fields: text boxes, tick boxes, choose-one groups, lists.
2. It proposes which of your columns each field wants.
3. You confirm that map once.
4. After that it fills, with no model call, and hands back a report: each field, the value, and the row and column it came from.

## What makes PDF forms harder, and what it does about it

**A list only takes its own options.** If the form offers "Contents", "Buildings" or both, and your record says "Flood", there is nothing sensible to put in. FormFill leaves the field empty, lists it first in the report, and tells you the options. It does not pick the nearest one.

**A tick box needs a rule.** "Yes" in a column is easy. A column that says "Monthly" is not a yes or a no, so you write the rule: ticked when the plan is Monthly. And if the column is empty, the box is not quietly left unticked. It is reported as not decided.

**Fields have limits.** A reference box that takes eight letters will not be given eleven.

**Some PDFs are not really forms.** The older XFA kind is refused in plain words, and so is a locked file. A PDF with printed lines and no fields is next on the list, not done.

## The honest part

- The words printed beside a field are not read yet, only the field's own name. A form whose fields are called "Text1" and "Text2" takes more work to map.
- Filled text is limited to Western European letters for now.
- The example PDFs are built in code. [Owner: remove once a PDF from another program has been through it.]

## Try it

```bash
npm run cli -- check your-form.pdf
```

That only looks. It lists what it found.

[Link to the repository once it is public.]
