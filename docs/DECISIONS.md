# Decisions

Choices made while building, with the reason, so they can be changed with open eyes. Newest first.

## 2026-11-21: the PDF library is `pdf-lib`

**Chosen:** [`pdf-lib`](https://www.npmjs.com/package/pdf-lib), MIT, loaded only when a PDF form is used.

**Why:** it reads and fills AcroForm fields, runs in plain JavaScript with no native parts, and is MIT, which fits an MIT tool. It is the same language as the rest of FormFill, so there is one runtime to install.

**What it costs:** its last release was in 2022. A PDF reader that is not being fixed is a risk when the files come from strangers. It also cannot read XFA forms, so those are refused in plain words.

**The way out:** [`@cantoo/pdf-lib`](https://www.npmjs.com/package/@cantoo/pdf-lib) is an MIT fork published in 2026 with the same shape of API. Every call to the library goes through one file (`src/pdfform.ts`), so changing the import is the whole switch. Revisit at the 1.0 security review (task 188).

**Not chosen:** pypdf and PDFBox (another runtime to install); paid SDKs (not open source).

## 2026-11-21: PDF output is proven in CI, not on the build laptop

The laptop has no converter and two ways of getting one were stopped by its permission rules. The private repo's CI installs LibreOffice and converts the three example forms, and compares each PDF's words with the Word file's.

## 2026-11-20: a clause that cannot be decided stays in

When a rule reads an empty field, the clause is kept in, flagged, and the document is marked not ready. Leaving it out would turn "we do not know" into "no", and a missing clause is harder to see than an extra one.

## 2026-11-20: the map is confirmed by a person, and any change clears the yes

The model's answer is only ever a proposal. Filling never calls a model.

## 2026-11-20: the web screen is for one person on one machine

It binds to 127.0.0.1, has no sign-in, and takes records only as CSV or JSON sent from the page. API and database sources are for the library and the command, so a browser can never make the server fetch a URL.
