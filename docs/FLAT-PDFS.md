# PDFs with no fields

Many forms are PDFs you cannot click into: a page with lines to write on. FormFill reads the printed blanks of such a page, with where each one sits, and writes the values onto the lines.

Every command on this page is run by the test suite.

## What is found

| Printed as | Found? |
|---|---|
| Three or more underscores, `________` | Yes |
| Five or more dots, `..........` | Yes |
| Square brackets holding only spaces, `[ ]` | Yes, as a box to tick |
| Three or more such boxes in a row, `[ ][ ][ ][ ]` | Yes, as one blank written a letter to a box |
| A line or a box **drawn as a graphic** | Not yet |
| A scanned page (a picture of a form) | No: it has no text to read. FormFill says it is a scan |

Each blank is named by the words to its left on its line, or the line above it.

## A walk-through, with next year's form

The example is a made-up certificate, `examples/pdf/certificate-2026.pdf`.

```bash
npm run cli -- check examples/pdf/certificate-2026.pdf
```

Seven blanks: a holder, a date, an address line, a dotted reference line, two boxes and a signature line.

```bash
npm run cli -- add examples/pdf/certificate-2026.pdf --name "Certificate"
```

```bash
npm run cli -- link certificate b1 full_name
```

```bash
npm run cli -- link certificate b2 @today
```

```bash
npm run cli -- link certificate b3 address
```

```bash
npm run cli -- link certificate b4 reference
```

```bash
npm run cli -- link certificate b5 agrees --tick
```

```bash
npm run cli -- link certificate b6 previous_claims --tick yes
```

```bash
npm run cli -- link certificate b7 @sign
```

```bash
npm run cli -- confirm certificate examples/pdf/people.csv
```

```bash
npm run cli -- fill certificate examples/pdf/people.csv --row 1
```

The value is written on its line at the size of the words beside it. A value too wide for its line is made smaller, down to 6 point, and the report says so; one that still does not fit is refused, not cut off.

**Then the form changes.** The 2027 version has one more line. The old map's yes does not cover a different file, and a fill with it is refused. Swap the new file in:

```bash
npm run cli -- replace certificate examples/pdf/certificate-2027.pdf
```

Seven links carry over, because those blanks have the same names. The new "Agent code" line is left for you:

```bash
npm run cli -- link certificate b7 @hand
```

```bash
npm run cli -- confirm certificate examples/pdf/people.csv
```

```bash
npm run cli -- fill certificate examples/pdf/people.csv --row 1
```

A link is carried only when exactly one blank in each version has that name. Two blanks with the same name are never matched by guess. `replace` works for Word forms and PDF forms with fields too.

## See it before you say yes

On the web screen, a PDF form is shown page by page with every blank outlined where it was found. On a PDF with no fields you can tap a blank to move it, widen it or take it off, and tap an empty place to add a blank the reader missed (a ruled line drawn as a graphic, for example). Any such change clears the yes, like any other change to the form.

## Scans, with your own OCR

A scanned page is a picture. FormFill has no OCR built in and never sends a page anywhere. If you have an OCR engine you trust, pass it in as a function: it is given the file and a page number, and returns the words it sees with where each sits.

```ts
import { readForm, type Ocr } from "formfill";

const ocr: Ocr = async ({ file, page, width, height }) => {
  // Call your own OCR here. Return each piece of text with its place in PDF points from the bottom left:
  return [{ str: "Name: ______________", x: 60, y: 700, width: 140, size: 11 }];
};
const form = await readForm(scannedPdf, "Scanned form", "scan.pdf", { ocr });
```

The blanks are then found in what the OCR returned, the same way as on any flat page, and every report on that form says the page is a scan read by OCR. This is for the library only; the command and the web screen do not take an OCR.

## Limits

- Blanks printed as **text** only are found for you. A ruled line or a box drawn as a graphic is not found, but you can add it by hand on the page view. A dotted line's outline can come out a little short; widen it there.
- One line per value. A value with line breaks is refused.
- The place of a blank inside a longer piece of text is worked out from letter widths, so a value can sit a little left or right of where a person would start writing. Look at the first filled copy.
- Western European letters only, because a built-in font is used.
- A signature picture can be set on a printed line (`--picture`, with `fill --pictures <folder>`), not into a box. No OCR of its own.
- The examples are built in code. No flat PDF made by another program has been tested.
