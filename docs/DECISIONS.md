# Decisions

Choices made while building, with the reason, so they can be changed with open eyes. Newest first.

## 2026-11-21: website forms are read from the page's own markup first; a browser comes second

**Chosen:** two layers. The first reads a page's HTML (given as text, or fetched from an address) and works out its forms, fields, labels and options, with no browser at all. The mapping, the yes, the refusals and the plan of what would go where all live in this layer and are tested in plain Node. The second layer, later, is a small script that runs inside a real browser (an extension, or a browser the command drives) to collect the same field list from a page built by scripts, and to type the plan into it.

**Why:** the rules in `docs/WEB-FORMS-SAFETY.md` are about deciding, not typing. Keeping every decision in a layer with no browser means each rule can be tested without one, on every machine, and a browser tool can only ever do what the plan says. It also means no browser engine has to be downloaded to read, map or check a form.

**What it costs:** a page whose form is built by scripts after loading cannot be read from its HTML alone. Until the second layer exists, FormFill says so for such a page.

**Not chosen:** building on an AI browser agent (browser-use, Stagehand, Skyvern). They are made to decide what to do on a page as they go. FormFill's whole point is that nothing is decided as it goes: a person confirmed the map, and code follows it. Their licences and docs have not been read first-hand yet (task 73).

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
