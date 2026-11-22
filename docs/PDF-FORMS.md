# PDF forms

FormFill fills **PDF forms that have fields** (the kind you can click into in a PDF reader). The steps are the same as for a Word form: the fields are read, a map is proposed, you confirm it once, and after that the form is filled from your records with a report. No model is asked during a fill.

Every command on this page is run by the test suite.

## A walk-through

The example is a made-up consent form, `examples/pdf/consent-form.pdf`, with a made-up list of people in `examples/pdf/people.csv`.

Look at the form first. Nothing is stored.

```bash
npm run cli -- check examples/pdf/consent-form.pdf
```

It lists five fields: a name, two tick boxes, a date and a signature line. Put it on file and ask for a proposed map:

```bash
npm run cli -- add examples/pdf/consent-form.pdf --name "Consent form"
```

```bash
npm run cli -- propose consent-form examples/pdf/people.csv --proposer examples/word-matcher.ts
```

A PDF field's name is whatever its author typed ("participant", "agree_take_part"), so the stand-in proposer gets less right here than on a Word form with labels. Link the rest by hand. A tick box takes a tick rule: ticked when the field says yes.

```bash
npm run cli -- link consent-form b1 full_name
```

```bash
npm run cli -- link consent-form b2 agrees --tick
```

```bash
npm run cli -- link consent-form b3 contact_again --tick
```

```bash
npm run cli -- link consent-form b4 @today
```

```bash
npm run cli -- link consent-form b5 @sign
```

```bash
npm run cli -- confirm consent-form examples/pdf/people.csv
```

```bash
npm run cli -- fill consent-form examples/pdf/people.csv --all
```

Three filled PDFs and three reports. For the first person the name is in, the first box is ticked, and the second is left unticked because the record says "no". The third person's record says nothing about either box, so both are reported as "could not be decided" and the form is marked not ready. An empty field never unticks a box quietly.

## What each kind of field takes

| Field | What goes in | What is refused |
|---|---|---|
| Text | The value, with a format if the link asks for one (a date style, money, a number) | A value longer than the field allows |
| Tick box | Ticked or left unticked by a tick rule, or by a yes or no in the record | A value that is neither a yes nor a no, with no rule to read it |
| Choose-one group, list | One of the field's own options, matched without regard to capitals | Anything that is not one of its options. The report lists the options |
| Signature | Nothing: mark it for signing | A value. A PDF is signed in a PDF reader |

A refused value leaves the field empty and is listed first in the report. Nothing is guessed.

## Options

- `fill ... --flatten` turns the fields into plain page content, so the result can no longer be edited as a form.
- `--date-locale en-GB` writes the date of the fill, and formatted dates, in that style.

## Limits

- **Fields only.** A PDF with printed lines and no fields cannot be filled yet (planned for March 2027).
- **XFA forms are refused**, in plain words. So are password-protected files.
- **Field names, not printed labels.** FormFill reads each field's name and its tooltip. It does not yet read the words printed beside a field on the page, so a form whose fields are named "Text1", "Text2" is hard to map: the page number and kind are shown to help.
- **Western European letters only** in filled text, because the PDF's built-in font is used. A value with other letters is refused.
- **A signed PDF.** Filling changes the file, so a signature already on it no longer covers it. The report says so.
- **No optional clauses, repeating rows or pictures** in PDF forms.
- The examples are built in code. No PDF made by another program has been tested yet.
