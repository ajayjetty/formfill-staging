# Tasks

Exactly 200 tasks to get to the roadmap in `ROADMAP.md`, grouped by month. Each has a proof. A task is ticked only when its proof exists. Tasks marked OWNER need the owner; everything else a build session can do. The owner changes this list as the work goes on; when he does, the count is kept at 200.

Everything built before 21 November 2026 is the baseline and is listed in `STATUS.md`, not here.

**Versions.** The months are grouped into four versions with pass or fail gates: see [VERSIONS.md](VERSIONS.md). V1 is December (tasks 1 to 20). Until V1 passes its gate, no later task is worked on. **A tick below December was made early. The code stays, but the tick does not count until it is re-verified when its version is the one being worked on.**

## December 2026: a first release that is honest and provable

- [x] **1.** Make `.docx` example output byte-stable and add a test that two builds of each example form are identical. *Proof:* test passes.
- [x] **2.** Add `--date-locale` to the command and a date-style setting on the web screen. *Proof:* test: a fill prints 20 November 2026 with en-GB.
- [x] **3.** Turn a value's line breaks into Word line breaks. *Proof:* test: a two-line address prints on two lines.
- [x] **4.** Read and fill blanks in headers and footers. *Proof:* test: a `{ref}` in a footer is found, filled and reported.
- [x] **5.** Stop treating an empty spacer cell as a blank when its row has no label text to its left, and add a per-blank `ignore` link kind. *Proof:* test on a table with a spacer column.
- [x] **6.** Add `formfill check <form>`: lists every blank, its place, and anything that blocks a confirm. *Proof:* test on the three examples.
- [x] **7.** Add `formfill demo` so the installed package can run the demo without the repo. *Proof:* test: runs from a temp folder.
- [x] **8.** Write `docs/HOW-BLANKS-ARE-FOUND.md` with one example per blank style. *Proof:* every example is also a test case.
- [x] **9.** Build a corpus of 12 made-up forms saved as `.docx` by a writer other than this project's own builder, under `examples/corpus/`, with blank counts a person counted (done with macOS `textutil`, which drops tables; forms saved by Word and Google Docs are asked for in task 19). *Proof:* tests read and fill all 12.
- [x] **10.** Prove PDF output with a real engine on the three example forms (done in the private repo's CI with LibreOffice, run 44936377981; the owner can also install LibreOffice and run `npm test`). *Proof:* the `pdf` CI job passes with the test not skipped.
- [x] **11.** Compare each PDF's text with the Word text for the three forms. *Proof:* test: same words in the same order.
- [x] **12.** OWNER: put a key in `.env` and run one live proposal on the loan agreement. *Proof:* the proposal is saved to `docs/proof/live-proposal.json` with the key absent.
- [x] **13.** BLOCKED on task 12: add a recorded-answer test for the model path from that live run. *Proof:* test replays it with no key.
- [x] **14.** Add `docs/USE-CASES.md`: letters, contracts, applications, each a short walk-through with the commands. *Proof:* each walk-through runs as a script in CI.
- [x] **15.** Add `docs/FOR-BUILDERS.md`, `docs/FOR-STARTUPS.md`, `docs/FOR-ENTERPRISES.md`. *Proof:* each has one runnable example.
- [ ] **16.** OWNER: read the draft launch post (written, at `docs/blog/launch-post.md`, not published). *Proof:* the owner has read it.
- [x] **17.** Add a GitHub Actions workflow file: typecheck, tests, scan, on Node 22 and 24 (runs when the repo has Actions). *Proof:* workflow file passes `actionlint` or a dry read.
- [x] **18.** Add an `npm pack` check: the packed files install and `formfill help` runs. It passed on the build laptop once; it is not part of CI. *Proof:* `scripts/pack-check.sh` and one run by hand.
- [ ] **19.** OWNER: hand test with `MANUAL_TEST.md`, including one of your own forms saved by Word and one by Google Docs, each with a table, and write findings into `KNOWN_ISSUES.md`. *Proof:* owner's yes.
- [ ] **20.** BLOCKED on task 19: tag v0.1.0 in the private repo (`CHANGELOG.md` is written). *Proof:* tag exists; changelog lists what is proven and what is not.

## January 2027: Word forms, deeper

- [x] **21.** Format values by rule on the link: date style, money, number, upper or lower case. *Proof:* tests for each.
- [x] **22.** Repeat a table row for each item of a list field (`[[each:items]]` row marker). *Proof:* test: three items give three rows.
- [x] **23.** Repeat a paragraph block for each item of a list field. *Proof:* test.
- [x] **24.** Place an image (a signature or logo file) into a blank marked for an image. *Proof:* test: the file holds the image part.
- [x] **25.** Tick-box blanks: `[ ]` beside words becomes `[x]` by rule. *Proof:* test on an application with five boxes.
- [x] **26.** Choose-one blanks ("Mr / Mrs / Ms" style, strike the others) left for hand with a clear report line. *Proof:* test.
- [ ] **27.** BLOCKED on task 19 (needs a form with a text box saved by Word, to test against the real markup): read blanks inside text boxes and shapes. *Proof:* test.
- [x] **28.** Read blanks in footnotes and endnotes. *Proof:* test.
- [x] **29.** Handle Word content controls (structured document tags) as blanks. *Proof:* test on a form with three content controls.
- [x] **30.** Handle Word legacy form fields (FORMTEXT) as blanks. *Proof:* test.
- [x] **31.** Handle Word mail-merge fields (MERGEFIELD) as blanks. *Proof:* test.
- [x] **32.** Accept tracked changes before reading, and say so in the report. *Proof:* test.
- [x] **33.** Clause rules: `any of` groups and `contains` on list fields. *Proof:* tests.
- [x] **34.** Nested optional clauses. *Proof:* test.
- [x] **35.** Clause preview on the web screen: show which paragraphs each clause covers. *Proof:* hand check plus a server test.
- [x] **36.** Refuse a `.doc`, `.rtf` or `.odt` upload with advice on saving as `.docx`. *Proof:* tests.
- [x] **37.** Research task: check Word mail merge, content controls and Google Docs merge add-ons; update `docs/STATE-OF-THE-ART.md` section 8. *Proof:* file updated with links.
- [x] **38.** Blog draft: "Your Word file is the template" at `docs/blog/`. *Proof:* file exists.

## February 2027: PDF forms with fields

- [x] **39.** Research task: verify the licences of pdf-lib, pypdf, PDFBox and pdfcpu at their repositories; record in the state-of-the-art file. *Proof:* file updated with links.
- [x] **40.** Choose the PDF library and write the decision in `docs/DECISIONS.md`. *Proof:* decision recorded with reasons.
- [x] **41.** Read an AcroForm PDF: list every field with its name, tooltip, kind, page, options and length limit (the words printed beside a field are not read; that is task 56's neighbour and is listed in `KNOWN_ISSUES.md`). *Proof:* test on a made-up two-page form.
- [x] **42.** Map PDF fields the same way as Word blanks (propose, correct, confirm). *Proof:* test.
- [x] **43.** Fill text fields. *Proof:* test: values read back from the saved PDF.
- [x] **44.** Fill check boxes and radio groups by rule. *Proof:* test.
- [x] **45.** Fill choice lists, refusing a value the list does not offer. *Proof:* test.
- [x] **46.** Regenerate appearances so values show in every viewer. *Proof:* test: the field's drawn appearance holds the value.
- [x] **47.** Optional flatten on output. *Proof:* test: no fields remain.
- [x] **48.** Report for PDF fills, same shape as Word. *Proof:* test.
- [x] **49.** Detect an XFA form and refuse it in plain words. *Proof:* test with a made-up XFA stub.
- [x] **50.** Detect an encrypted or signed PDF and refuse or warn. *Proof:* tests.
- [x] **51.** Made-up PDF examples: a tax-style form, an insurance-style application, a consent form. *Proof:* files built by a script.
- [x] **52.** Web screen: upload a PDF form and walk the same four steps. *Proof:* server test plus a hand check.
- [x] **53.** Command: `formfill add form.pdf` and `fill`. *Proof:* test.
- [x] **54.** Docs: `docs/PDF-FORMS.md` with a walk-through. *Proof:* walk-through runs as a script.
- [x] **55.** Blog draft: "PDF forms without retyping". *Proof:* file exists.

## March 2027: flat PDFs and scans

- [x] **56.** Read a PDF with no fields: find blanks printed as text (underscores, dotted runs, bracket boxes) with their page positions (lines and boxes drawn as graphics are task 61's neighbour and stay open in `KNOWN_ISSUES.md`). *Proof:* test on a made-up flat form.
- [x] **57.** Label each flat blank from the words beside or above it. *Proof:* test.
- [x] **58.** Write a value at a blank's position, sized to fit its line. *Proof:* test: extracted text holds the value at that position.
- [x] **59.** Shrink a value that is too long for its line, refuse one that still does not fit, and say so in the report. *Proof:* test.
- [x] **60.** Tick boxes on flat PDFs. *Proof:* test.
- [x] **61.** Place a signature image on a flat PDF. *Proof:* test.
- [x] **62.** Blank finder for comb fields (one box per letter). *Proof:* test.
- [x] **63.** A page-image review step on the web screen: show each blank outlined on the page before confirming. *Proof:* hand check.
- [x] **64.** Let the person add, move or delete a blank on that page view. *Proof:* server test.
- [x] **65.** Scanned forms: detect that a page is an image and say what is needed (OCR is not built in). *Proof:* test.
- [x] **66.** Optional OCR hook: a function the builder supplies, with one worked example. *Proof:* test with a stub OCR.
- [x] **67.** Yearly form versions: compare a new version of a form with the confirmed one and carry over links that still match. *Proof:* test on two versions of a made-up form.
- [x] **68.** Refuse a fill when the form file's hash differs, with the carry-over offer. *Proof:* test.
- [x] **69.** Made-up examples: a certificate form in two yearly versions. *Proof:* built by script.
- [x] **70.** Docs: `docs/FLAT-PDFS.md`. *Proof:* walk-through runs.
- [x] **71.** Blog draft: "The form changed again this year". *Proof:* file exists.

## April 2027: website forms, see and map (never submit)

- [ ] **72.** OWNER: review `docs/WEB-FORMS-SAFETY.md` (written; every rule in it has a test, but the task's proof is the owner's review). *Proof:* the owner has reviewed it.
- [x] **73.** Research task: read the licences of browser-use, Stagehand and Skyvern first-hand and record what to reuse and what not (licences read from the repositories; their docs were not read in depth, which the state-of-the-art file says). *Proof:* state-of-the-art file updated.
- [x] **74.** Decide the approach (a browser extension, a driven browser, or both) in `docs/DECISIONS.md`. *Proof:* decision recorded.
- [x] **75.** Read a web page's form: every input with its label, kind, options and whether it is required. *Proof:* test on five made-up local pages.
- [x] **76.** Classify fields that must never be filled: password, card number, security code, one-time code, CAPTCHA. *Proof:* test: each kind is refused on a made-up page.
- [x] **77.** Map web fields to record fields with the same propose, correct, confirm flow. *Proof:* test.
- [x] **78.** A form signature per page (address plus field set) so a changed page needs a new yes. *Proof:* test.
- [x] **79.** Dry run: show what would go into each field without touching the page. *Proof:* test.
- [x] **80.** Made-up local test site: contact form, sign-up form, multi-step application, a form inside a frame. *Proof:* served by the test suite.
- [x] **81.** Handle selects, radios, check boxes and date pickers in the reading step. *Proof:* tests.
- [x] **82.** Handle multi-step forms in the reading step: one map per step. *Proof:* test.
- [x] **83.** Detect a CAPTCHA or bot check and stop with a plain message. *Proof:* test.
- [x] **84.** Detect a sign-in wall and stop: the person signs in themself. *Proof:* test.
- [x] **85.** Report shape for web fills: each field, value, source, and what was skipped and why. *Proof:* test.
- [x] **86.** Docs: `docs/WEB-FORMS.md` (reading and mapping only). *Proof:* walk-through runs against the local test site.
- [x] **87.** Security review of the reading step against hostile pages (hidden fields, instructions in the page text). *Proof:* findings in `SECURITY.md`, tests for each.
- [x] **88.** Blog draft: "A form filler that will not press submit". *Proof:* file exists.

## May 2027: website forms, fill with a yes

- [x] **89.** Type text, list, choose-one, tick box and date values into a page from a confirmed plan (proven in a simulated page only; no real browser has run it). *Proof:* tests in `tests/inpage.test.ts`.
- [x] **90.** The typing code cannot submit, click or press a key: the code for those is not in it. *Proof:* a test reads its source for those words, and tests count submits, clicks and key presses on made-up pages and find none.
- [x] **91.** Nothing on a page can stand in for the person: a page that prints an instruction to submit, or names a hidden field to look like permission, changes nothing. *Proof:* tests on a made-up hostile page.
- [x] **92.** Hidden and honeypot fields are never filled. *Proof:* test.
- [x] **93.** Fields the map did not cover are left alone and listed. *Proof:* test.
- [x] **94.** File upload fields: left for the person, listed in the report. *Proof:* test.
- [x] **95.** Multi-step forms: each step is its own form with its own map and its own plan; FormFill never moves from one step to the next. *Proof:* tests.
- [x] **96.** Validation errors on the page are read back into the report. *Proof:* test.
- [ ] **97.** BLOCKED on task 104 (the files are written in `extension/`, and the typing code is tested in a DOM; nobody has loaded it in a browser): a browser extension build that fills the page the person has open. *Proof:* hand test on the local site in two browsers.
- [ ] **98.** BLOCKED on the owner's yes to install a browser engine on the build machine (Playwright or similar): a driven-browser mode for the command, headed by default so the person sees it. *Proof:* test.
- [x] **99.** Plans for many records at once: one plan per record and a summary of how many need a look; nothing is typed or sent. *Proof:* test.
- [x] **100.** Rate limit and politeness: a delay between pages, and respect for a site's terms noted in the docs. *Proof:* test of the delay.
- [x] **101.** Never store what was typed into a refused field kind, and never log page content with personal data. *Proof:* test of the logs.
- [x] **102.** Made-up examples: a supplier registration, a job application, a change-of-address form. *Proof:* on the local site.
- [x] **103.** Docs: update `docs/WEB-FORMS.md` with filling and the yes. *Proof:* walk-through runs.
- [ ] **104.** OWNER: hand test of web filling on the local site. *Proof:* owner's yes.
- [x] **105.** Blog draft: "Fill, show, wait". *Proof:* file exists.

## June 2027: asking for what is missing, and batches

- [x] **106.** When a linked field is empty, ask the person for the value instead of only reporting it. *Proof:* test on the command and the screen.
- [x] **107.** Values a person typed are marked as typed by them in the report, with the time. *Proof:* test.
- [x] **108.** Offer to save a typed value back to a CSV or JSON source, never silently. *Proof:* test.
- [x] **109.** Simple guided questions for a form: one page of the missing values in the form's order. *Proof:* hand check plus server test.
- [x] **110.** Batch fill with a summary: how many ready, how many need a look, and why. *Proof:* test on a 50-row made-up CSV.
- [x] **111.** One zip of a batch: files, reports and the summary. *Proof:* test.
- [x] **112.** Resume a batch after a stop. *Proof:* test.
- [x] **113.** Record filters: fill only the rows that match a rule. *Proof:* test.
- [x] **114.** Field transforms in the map: join fields, and take part of a field (a first name from a full name, the last four letters). *Proof:* tests.
- [x] **115.** Computed values with a stated formula (a total, a date plus days). *Proof:* tests, formula shown in the report.
- [x] **116.** A record made from several sources joined on a key. *Proof:* test.
- [x] **117.** More sources: Excel sheets. *Proof:* test.
- [x] **118.** More sources: Postgres and MySQL through their drivers, as documented examples. *Proof:* example scripts with a stub driver test.
- [x] **119.** More sources: a Google Sheet through a builder-supplied fetch, documented. *Proof:* example.
- [x] **120.** Docs: `docs/RECORDS.md` covering every source. *Proof:* each example runs.
- [x] **121.** Blog draft: "One form, five hundred rows, one page to check". *Proof:* file exists.

## July 2027: audit trail and team use

- [x] **122.** An append-only log: who added a form, who confirmed which map, who filled what, when. *Proof:* test: the log cannot be edited through the API.
- [x] **123.** Each report carries the map version and the form's hash. *Proof:* test.
- [x] **124.** Verify command: given a filled file and its report, say whether they still match. *Proof:* test.
- [x] **125.** Sign-in for the web screen (local accounts first). *Proof:* tests.
- [x] **126.** Roles: who may upload, who may confirm a map, who may fill. *Proof:* tests.
- [x] **127.** Two-person rule option: one person proposes a map change, another confirms. *Proof:* test.
- [x] **128.** Storage behind an interface: files and SQLite are built; Postgres is for a builder to write against the interface. *Proof:* tests on the first two.
- [x] **129.** File locking so two people cannot lose each other's change. *Proof:* test.
- [x] **130.** A REST API with keys for builders. *Proof:* tests and an OpenAPI file.
- [x] **131.** Webhooks: form filled, map changed. *Proof:* test with a local receiver.
- [x] **132.** Retention settings: delete filled files after a set time. *Proof:* test.
- [x] **133.** Docker image and compose file (not run on the build laptop; proven in CI run 44944180556). *Proof:* CI job.
- [x] **134.** Docs: `docs/DEPLOY.md` and `docs/AUDIT.md`. Every command in AUDIT.md runs in a test. In DEPLOY.md the image build is proven in CI; its compose file and its account commands have not been run by anyone. *Proof:* tests and the `docker` CI job, with the gap stated in the page.
- [ ] **135.** OWNER: review the threat model in `SECURITY.md` for the server with several people (written, not reviewed by anyone). *Proof:* the owner, or someone they name, has reviewed it.
- [ ] **136.** OWNER: hand test of two accounts and the log. *Proof:* owner's yes.
- [x] **137.** Blog draft: "Who filled this, and from what". *Proof:* file exists.

## August 2027: hand-offs

- [x] **138.** Research task: read the DocuSeal and Documenso API docs and licences first-hand. *Proof:* state-of-the-art file updated.
- [x] **139.** E-signature hand-off interface: send a filled file with signer details, get a status back. *Proof:* test with a stub signer.
- [ ] **140.** BLOCKED on an account with the service, which the owner makes (its API is read, see `docs/STATE-OF-THE-ART.md`): DocuSeal adapter (calls its API; no AGPL code is copied in). *Proof:* test against a recorded exchange.
- [ ] **141.** BLOCKED on an account with the service, which the owner makes (its API is read, see `docs/STATE-OF-THE-ART.md`): Documenso adapter. *Proof:* test against a recorded exchange.
- [x] **142.** Signature places in the map: a signing blank can name who signs. *Proof:* test.
- [x] **143.** Email hand-off through the builder's own mail function, never sent without a yes. *Proof:* test.
- [x] **144.** Save-to hand-offs: a folder, S3-style storage. *Proof:* tests with a local stub.
- [x] **145.** A print-ready PDF pack: several filled forms merged in order. *Proof:* test.
- [x] **146.** PDF/A output option where the engine supports it. *Proof:* test or a stated limit.
- [x] **147.** Zapier, Make and n8n recipes as docs (calls to the REST API). *Proof:* each recipe tested against the local server.
- [x] **148.** A small JavaScript client for the REST API. *Proof:* tests.
- [x] **149.** A Python client for the REST API. *Proof:* tests.
- [x] **150.** Model choice: allow other model providers for the proposal step behind one interface. *Proof:* test with a stub provider.
- [x] **151.** A local-model option for the proposal step, documented. *Proof:* example with a stub.
- [x] **152.** Docs: `docs/HANDOFFS.md`. Its code blocks are illustrations, not run as written; the same calls are exercised in `tests/handoff.test.ts`. *Proof:* the file, and those tests.
- [x] **153.** Blog draft: "From a row to a signed PDF". *Proof:* file exists.

## September 2027: industry packs, all made-up data

- [x] **154.** Healthcare pack: a referral letter, a prior-authorization request form and a consent form, all made up. *Proof:* examples fill from a made-up patient list.
- [x] **155.** Research task: healthcare referrals and prior-authorization forms; what Da Vinci PAS covers and what stays on paper. *Proof:* file updated with links.
- [x] **156.** FHIR input: read a Patient and Coverage bundle (synthetic data) as a record. *Proof:* test on synthetic resources.
- [x] **157.** A plain note with the healthcare examples that FormFill is not certified for anything and is not a payer's authorization interface. *Proof:* the note is in `docs/PACKS.md` and `docs/FOR-ENTERPRISES.md`.
- [x] **158.** HR pack: offer letter, contract with optional clauses, new-starter form. *Proof:* examples fill.
- [x] **159.** HR docs: what an electronic I-9 system must do by rule, and what FormFill does and does not cover. *Proof:* docs with links.
- [x] **160.** Finance pack: account opening form, direct debit style mandate, loan application. *Proof:* examples fill.
- [x] **161.** Insurance pack: a certificate-style form in two yearly versions (made up, not ACORD's own): done as the flat PDF certificate in `docs/FLAT-PDFS.md`. *Proof:* the two versions fill and carry over in tests.
- [x] **162.** Legal pack: an engagement letter, a court-style form, a notice with optional clauses. *Proof:* examples fill.
- [x] **163.** Customer service pack: complaint reply, refund confirmation, account change letter. *Proof:* examples fill.
- [x] **164.** Research task: customer-service letters and case systems. *Proof:* file updated with links.
- [x] **165.** Education and public-sector pack: enrolment form, permit application. *Proof:* examples fill.
- [x] **166.** Consumer pack: a personal set (job application, club membership, change of address). *Proof:* examples fill.
- [x] **167.** A gallery page in the docs listing every example with its report. *Proof:* every link works in a test.
- [x] **168.** Use-case pages for each pack, with the enterprise and the consumer angle. *Proof:* each page has a runnable example.
- [ ] **169.** OWNER: pick which packs ship in 1.0. *Proof:* owner's choice recorded.
- [x] **170.** Blog drafts: one per pack (six files). *Proof:* files exist.

## October 2027: languages, access and scale

- [x] **171.** Stand-in proposer for Spanish, French, German, Portuguese and Hindi labels. *Proof:* tests per language.
- [x] **172.** Right-to-left forms (Arabic, Hebrew): read and fill. *Proof:* tests.
- [x] **173.** CJK forms: read and fill, with the font limits stated. *Proof:* tests.
- [x] **174.** Translate the web screen's wording: a strings file and two languages. *Proof:* test: no hard-coded wording left.
- [x] **175.** Web screen accessibility, first pass: every control named, changes announced, the PDF page view reachable by keyboard. No screen reader has been used and contrast has not been measured. *Proof:* `tests/page.test.ts` runs the real page and checks these; `docs/ACCESSIBILITY.md` lists what was not checked.
- [x] **176.** Phone-width pass on every screen, including the page view. *Proof:* screenshots in `docs/proof/`.
- [x] **177.** Speed: a 200-page form and a 10,000-row CSV, measured. *Proof:* numbers recorded in `docs/PERFORMANCE.md` from a real run.
- [x] **178.** Stream large CSV files instead of reading them whole. *Proof:* test with a large file.
- [x] **179.** Memory and time limits on uploads, with a zip-bomb test. *Proof:* tests.
- [x] **180.** Fuzz the Word reader with broken files. *Proof:* no crash across the fuzz run.
- [x] **181.** Fuzz the PDF reader with broken files. *Proof:* no crash across the fuzz run.
- [x] **182.** Property tests: a fill never changes a paragraph that holds no blank. *Proof:* test.
- [x] **183.** Windows and Linux runs of the full test suite in CI. *Proof:* CI jobs pass.
- [x] **184.** Docs: `docs/LANGUAGES.md` and `docs/ACCESSIBILITY.md`. *Proof:* both exist and say what was and was not checked.
- [x] **185.** Blog draft: "Forms are not only in English". *Proof:* file exists.

## November 2027: 1.0

- [x] **186.** Write the library reference (`docs/LIBRARY.md`) from the code, every exported name with a sentence (the freeze of the API itself waits for 1.0). *Proof:* a test fails if the page and the exports disagree.
- [x] **187.** A stability promise: what will not change within 1.x. *Proof:* in the README.
- [x] **188.** Outside security review, or a written self-review if none is arranged. *Proof:* report in `docs/`.
- [x] **189.** Fix every finding marked high. *Proof:* each has a test.
- [x] **190.** Dependency and licence audit, with an SBOM file. *Proof:* file generated in CI.
- [ ] **191.** WAITS for 1.0 to be near, so it describes what is really released: Upgrade guide from 0.x. *Proof:* file exists and its steps are tested.
- [ ] **192.** WAITS for 1.0 to be near, so it describes what is really released: Every item in `KNOWN_ISSUES.md` is either fixed, or kept with a reason. *Proof:* file updated.
- [ ] **193.** WAITS for this branch to reach `main`, where CI runs (`npm run site` is written and its test passes): a docs site built from `docs/`. *Proof:* builds in CI.
- [x] **194.** A recorded demo script (the steps, for the owner to record). *Proof:* file exists.
- [x] **195.** Compare again with the state of the art and update the file. *Proof:* file updated with dated links.
- [x] **196.** Contributor guide refresh, issue templates, a good-first-issues list. *Proof:* files exist.
- [ ] **197.** OWNER: final hand test of Word, PDF and web forms. *Proof:* owner's yes.
- [ ] **198.** WAITS for 1.0 to be near, so it describes what is really released: Release notes and the 1.0 post draft in the owner's voice. *Proof:* files exist.
- [ ] **199.** OWNER: publish decision for 1.0. *Proof:* owner's yes.
- [ ] **200.** WAITS for 1.0 to be near, so it describes what is really released: Write the next 12-month roadmap from what was learned. *Proof:* `ROADMAP.md` updated.
