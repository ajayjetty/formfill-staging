# State of the art: form filling and document automation

Researched 2026-11-21 by web search. Every claim has a link. Where a search did not turn up a first-hand source, the line says **unknown** or names the source as second-hand. No figure here is our own. Star counts, ratings and prices are left out on purpose: they change and most come from aggregator sites.

This was a paced pass (about a dozen searches), not a full survey. Section 8 lists what was not checked.

## 1. Word and Office templates (open source)

| Library | What it does | Licence | Source |
|---|---|---|---|
| docxtemplater | Fills `.docx` and `.pptx` templates that carry tags the author typed in (Mustache style). Paid modules add spreadsheets, HTML, images, charts and sub-templates | Core: MIT or GPL-3.0 at the user's choice, per its FAQ and cdnjs. Modules are commercial | [FAQ](https://www.docxtemplater.com/faq), [cdnjs](https://cdnjs.com/libraries/docxtemplater/3.55.0), [repo](https://github.com/open-xml-templating/docxtemplater) |
| docx-templates | Template-based `.docx` reports with commands written in the document | MIT, per its npm listing as shown by Snyk | [Snyk listing](https://dev.snyk.io/advisor/npm-package/docx-templates) |
| Carbone | Report generator from templates. Community Edition is free under its own CCL terms, which bar offering it as a hosted document-generation service. More features in a paid Enterprise Edition | CCL (not a standard open-source licence) | [README](https://raw.githubusercontent.com/carboneio/carbone/master/README.md) |
| docassemble | Guided interviews that assemble documents. Built by a lawyer for legal work; used by Upsolve (bankruptcy forms) and by Suffolk LIT Lab's Document Assembly Line to turn court forms into step-by-step web interviews | MIT (code), CC BY 3.0 (docs) | [licence page](https://docassemble.org/docs/license.html), [LawNext](https://lawnext.com/2022/04/lawnext-podcast-jonathan-pyle-on-why-he-developed-docassemble-and-made-it-open-source.html), [Assembly Line](https://pypi.org/project/docassemble-assemblyline/) |

**What they share:** the template author must first put the tool's own tags into the document. None of the sources found describes finding the blanks of an untouched form from its layout. Whether any of them does is **unknown**; it was not found.

## 1b. What Word and Google Docs do on their own (checked 2026-11-21)

| Tool | What it does | Limits stated by the source | Source |
|---|---|---|---|
| Word mail merge | Merge fields are inserted from the Mailings tab and filled from a spreadsheet; the column names must match the field names; preview, then Finish and Merge | All data must be on the first sheet; the first row holds unique field names; one data source only (two sheets need a workaround or an add-in) | [Mail merge using an Excel spreadsheet](https://support.microsoft.com/en-us/word/mail-merge-using-an-excel-spreadsheet), [Insert mail merge fields](https://support.microsoft.com/en-us/office/insert-mail-merge-fields-9a1ab5e3-2d7a-420d-8d7e-7cc26f26acff), [Microsoft Q&A on two sources](https://learn.microsoft.com/en-us/answers/questions/5306963/i-need-to-pull-information-from-2-separate-excel-s) |
| Word content controls | **Unknown**: the search returned no first-hand page on them | | none |
| Google Docs API merge | Copy a template with the Drive API, then send one `replaceAllText` per `{{PLACEHOLDER}}` in a `batchUpdate`; data can come from Google Sheets | Google's own guide says plain replacement cannot do lists or tables whose length is not known when the template is made | [Mail merge sample](https://developers.google.com/workspace/docs/api/samples/mail-merge), [Merge text into a document](https://developers.google.com/workspace/docs/api/how-tos/merge) |

What this means for FormFill: both need the author to insert the tool's own fields first, and neither gives a per-value report of source. FormFill reads Word's merge fields, text form fields and content controls as blanks (built 2026-11-21, on markup made to the specification), so a form already set up for mail merge can be used as it is. Repeating rows, which Google's guide calls out as not possible with plain replacement, are built in FormFill.

## 2. PDF forms (open source and paid)

| Library | What it does | Limits stated by the source | Source |
|---|---|---|---|
| pdf-lib (JavaScript) | Reads and fills AcroForm fields: `form.getTextField(name).setText(...)` | Does not create, change or read XFA fields. Licence: MIT per its npm listing (checked 2026-11-21; last published 2022). A fork, `@cantoo/pdf-lib`, is MIT and was published in 2026 | [PDFForm docs](https://pdf-lib.js.org/docs/api/classes/pdfform) |
| pypdf (Python) | `PdfWriter.update_page_form_field_values(page, {name: value})`, with a `flatten` option | A `None` value can break writing, per a user report. Licence: BSD 3-Clause per a directory listing ([LinuxLinks](https://www.linuxlinks.com/pypdf-read-manipulate-and-write-pdf-files/)), not checked at the repository | [forms guide](https://pypdf.readthedocs.io/en/latest/user/forms.html) |
| Apache PDFBox (Java) | A PDF library that includes form filling | Licence: Apache 2.0 ([LinuxLinks](https://www.linuxlinks.com/apache-pdfbox-library-pdf-documents/)). Form API not read in this pass | [project references](https://apache.googlesource.com/pdfbox-docs/+/asf-site/content/references.html?autodive=0) |
| pdfcpu (Go) | **Unknown**: neither its licence nor its form support was confirmed | | none |
| acroform (Rust) | Lists, reads and updates AcroForm fields | Calls itself experimental; XFA is a stated non-goal; does not generate appearances | [README](https://docs.rs/crate/acroform/0.0.8/source/README.md) |
| plusforta/pdf-forms (PHP) | Fills AcroForm fields, can flatten | No XFA mention | [Packagist](https://packagist.org/packages/plusforta/pdf-forms) |
| xfa.js | Parses and renders XFA forms in the browser | Rendering, not a full filler; early | [author's post](https://dev.to/danuxbe/i-built-xfajs-the-first-open-source-xfa-forms-renderer-for-the-web-2beb) |
| Apryse, Datalogics, Qoppa jPDFFields (paid) | Commercial SDKs; Datalogics and Qoppa state XFA support | Paid | [Apryse on XFA](https://apryse.com/blog/xfa-options-alternatives-by-apryse), [Datalogics](https://www.datalogics.com/pdf-form-functions), [Qoppa](https://www.qoppa.com/?p=178) |

**The shape of it:** filling AcroForm PDFs is well served by open-source libraries in several languages. XFA is the weak spot: Apryse's own page says XFA was removed from the PDF 2.0 specification, and the open-source XFA work found is rendering only. A PDF with **no** form fields (a scan, or a flat page with printed lines) is a different problem: the value has to be drawn at a position. No open-source tool that finds those blanks from layout was found in this pass (**unknown**, not "none").

## 3. Filling forms on websites

| Tool | What it does | Licence | Source |
|---|---|---|---|
| browser-use | A Python library that lets a model drive a browser | MIT, per its repository | [repo](https://github.com/Browser-Use/browser-use) |
| Stagehand | A browser automation framework built on Playwright, with model-driven steps | MIT, per its repository | [repo listing](https://github.com/CodebuffAI/stagehand), [comparison](https://www.agenticwire.news/article/browser-use-vs-stagehand) |
| Skyvern | Model-driven browser workflows, with a managed cloud | Reported as AGPL-3.0 by a comparison site; **not verified** against its LICENSE file | [comparison](https://openalternative.co/compare/browser-use/vs/skyvern) |
| Chrome enhanced autofill | Fills forms from saved data; since October 2026 it can also suggest values drawn from Gmail ("Suggested by Gemini"), US rollout, with a setting to turn it off and admin policies | Proprietary | [Google blog](https://blog.google/products-and-platforms/products/chrome/enhanced-autofill-gmail/), [admin help](https://support.google.com/chrome/a/answer/16278400), [9to5Google](https://9to5google.com/2026/10/28/chrome-autofill-gemini) |
| Password managers (1Password and others) | Autofill of logins, identities and cards | **Unknown**: the search returned nothing usable | none |

**Licences read first-hand on 2026-11-21, from each repository's own licence record on GitHub:** browser-use MIT; Stagehand (`browserbase/stagehand`) MIT; Skyvern AGPL-3.0; Documenso AGPL-3.0; DocuSeal AGPL-3.0; pdf-lib MIT (last push 2024); pdfcpu Apache-2.0; pypdf's licence file is not one GitHub recognises (listed elsewhere as BSD 3-Clause). Their documentation was not read in depth. FormFill reuses no code from any of them: see `docs/DECISIONS.md` for why its website layer follows a confirmed map and does not decide on the page.

**The shape of it:** the open-source agents are general "do this task in a browser" tools. Their published benchmark scores are not comparable with each other (different task counts, vendor-published), so none is quoted here; see [this note on the denominators](https://www.digitalapplied.com/blog/open-source-browser-computer-use-agents-2026). Browser autofill fills from a person's own profile, one person at a time. Nothing found fills a website form **from a row of the user's own records, with a per-field report of where each value came from, and stops for a yes before submitting**. Whether such a tool exists is **unknown**.

## 4. E-signature hand-off

| Tool | What it does | Licence | Source |
|---|---|---|---|
| DocuSeal | Open-source signing. Its API creates a submission from a template and pre-fills field values per signer | AGPL-3.0 | [pre-fill guide](https://www.docuseal.com/guides/pre-fill-pdf-document-form-fields-with-api), [repo](https://github.com/docusealco/docuseal) |
| Documenso | Open-source signing. Its v2 API pre-fills fields from a template; documents and templates are being replaced by "envelopes" | AGPL-3.0 (read 2026-12-04) | [API docs](https://docs.documenso.com/docs/developers/api/templates) |
| DocuSign, PandaDoc | Paid signing with templates and pre-fill | Proprietary | [PandaDoc overview](https://www.pandadoc.com/blog/document-automation-software/) |

A filled form usually needs signing next. The hand-off is an API call that takes a finished file or field values.

**Both APIs, read first-hand on 2026-12-04** ([DocuSeal](https://www.docuseal.com/docs/api), [Documenso](https://docs.documenso.com/docs/developers/api)):

| | DocuSeal | Documenso |
|---|---|---|
| Send a finished PDF | `POST /submissions/pdf`, the file as base64 | `POST /envelope/create` with the file, then `POST /envelope/distribute` |
| Sign-in | `X-Auth-Token` header | `Authorization` header, no "Bearer" |
| Where people sign | Places given as numbers, or text tags printed in the file | Places given as percent of the page, or placeholders printed in the file |
| Ask how it stands | `GET /submissions/{id}` | `GET /envelope/{id}` |
| What the API costs | Pro plan, plus a price per document; a free sandbox for testing | On every plan, the free one included (5 documents a month) |
| Licence | AGPL-3.0 with additional terms (the terms were not read) | AGPL-3.0 |

Documenso's older v1 API is deprecated and is to be removed on 1 March 2027, so an adapter should use v2. **Unknown:** whether DocuSeal's places are in pixels or a share of the page. Its page says one and its example shows the other. No adapter is written: each needs a real exchange with an account to prove it.

## 5. Paid document generation

PandaDoc (documents, proposals, signing), Conga Composer (merges CRM and ERP data into controlled templates), Templafy (brand-controlled Office templates), Formstack Documents (template merge with conditional logic) and DocuSign Gen (generation from Salesforce). Sources: [G2 comparison](https://www.g2.com/compare/conga-composer-vs-templafy-vs-pandadoc), [PandaDoc's own list](https://www.pandadoc.com/blog/11-best-document-automation-software-platforms/), [Capterra category](https://www.capterra.com/document-generation-software/?page=2). These are vendor or aggregator pages, so no feature claim beyond the one-line description is repeated here. How each handles a customer's untouched Word form is **unknown**.

## 6. Enterprise use cases, with the library and the proof

| Area | The form-filling job | Library or standard that does it today | Proof |
|---|---|---|---|
| **Healthcare: prior authorization** | A provider's system sends a request and supporting documents to a payer and gets a decision back | HL7 Da Vinci PAS (request and response over FHIR), with CRD and DTR for coverage rules and documentation. Conformance tested with the Inferno PAS Test Kit | CMS rule CMS-0057-F requires impacted payers to run a Prior Authorization API from **1 January 2027**: [CMS rule page](https://www.cms.gov/priorities/burden-reduction/overview/interoperability/policies-regulations/cms-interoperability-prior-authorization-final-rule-cms-0057-f), [workflow](https://www.cms.gov/files/document/prior-authorization-api-workflow-cms-0057-f.pdf), [adopted guides](https://www.cms.gov/priorities/burden-reduction/overview/interoperability/implementation-guides-standards/application-programming-interfaces-apis-relevant-standards-implementation-guides-igs) |
| **Healthcare: referrals** | A referral letter or form filled from the patient record | HL7 BSeR: FHIR resources for a provider to place a referral and for the receiver to report the outcome | [BSeR v1.0.0](https://hl7.org/fhir/us/bser/) (read 2026-12-04) |
| **HR: Form I-9** | Employer and employee complete the form within set days of hire; it may be electronic | Any system that meets 8 C.F.R. 274a.2(e) to (i): integrity, accuracy, an audit trail of who did what | [regulation](https://www.law.cornell.edu/cfr/text/8/274a.2), [SHRM](https://shrm.org/topics-tools/tools/toolkits/what-you-need-to-know-about-electronic-i9s), [DOJ fact sheet](https://www.justice.gov/crt/media/1329701/dl) |
| **HR: onboarding packs** | Offer letters and contracts merged from a new-hire record, then sent for signature | ServiceNow HR document generation; Adobe Document Generation API; Gusto's HR document generator | [ServiceNow docs](https://www.servicenow.com/docs/r/SogDT~k7ktsbe1ZYegnaLg/WXsjAVHLpl0VnUMguGEkcg), [Adobe use case](https://developer.adobe.com/document-services/use-cases/page-content/content-publishing/employee-onboarding-materials/), [Gusto help](https://support.gusto.com/article/300824150000004/create-and-send-hr-documents-with-hr-document-generator) |
| **Finance and insurance: ACORD forms** | Standard insurance applications and certificates, as fillable PDFs | ACORD's own forms programme (subscription needed to download). Vendors note the forms change yearly, which breaks automation | [ACORD forms](https://acord.org/forms-pages/acord-forms), [Accusoft note](https://www.accusoft.com/?p=9776) |
| **Legal: court forms** | A person answers questions; the court's form comes out filled | docassemble with Suffolk LIT Lab's Assembly Line | [Assembly Line package](https://pypi.org/project/docassemble-assemblyline/), [State Justice Institute project](https://www.sji.gov/national-document-assembly-hosting-and-e-filing-initiative/) |
| **Legal: bankruptcy** | Chapter 7 forms assembled for people without a lawyer | docassemble (Upsolve) | [LawNext](https://lawnext.com/2022/04/lawnext-podcast-jonathan-pyle-on-why-he-developed-docassemble-and-made-it-open-source.html) |
| **Customer service** | Letters and confirmations filled from a case record | Dynamics 365 fills a Word template, after someone adds its content controls by hand. Zendesk puts ticket values into messages | [Dynamics 365](https://learn.microsoft.com/en-us/power-platform/admin/using-word-templates-dynamics-365), [Zendesk placeholders](https://support.zendesk.com/hc/en-us/articles/4408886858138) (read 2026-12-04) |

Two things stand out. In regulated work the rule is often about the **record of what was done** (the I-9 audit trail, the PAS request and response), which is what FormFill's report is for. And several of these forms are **PDFs that change every year** (ACORD), where a map confirmed against one version must refuse the next; FormFill already refuses a file that differs from the one confirmed.

**Prior authorization, what is and is not known (read 2026-12-04).** [Da Vinci PAS 2.2.1](https://hl7.org/fhir/us/davinci-pas/en/) covers submitting, checking, updating and cancelling a request over FHIR, with a mapping to the X12 278 transaction. The [CMS fact sheet](https://www.cms.gov/newsroom/fact-sheets/cms-interoperability-and-prior-authorization-final-rule-cms-0057-f) names PAS 2.0.1 and requires the API of Medicare Advantage, Medicaid and CHIP programs and their managed care plans, and plans sold on the federal exchanges. Payers not on that list are not required to have it. Decisions may still be told by portal, fax, email, mail or phone, and several provisions leave out drugs. **Which forms stay on paper is unknown:** no source read says so.

## 7. The gap list against FormFill

What FormFill has today that the sources above do not show: blanks found from an untouched Word form's layout; a map a person confirms once; fills with no model call; a per-blank report of source; refusal of a changed form file.

**Nearest neighbours, searched again on 2026-12-04.** From search results and their own pages' summaries; none was installed or run.

| Tool | What it does that is close | What differs |
|---|---|---|
| [Lovstudio fill-form](https://skillselion.com/skills/lovstudio/fill-form-skill/lovstudio%3Afill-form) | Finds the value cells beside labels in an untouched Word form, and fills them | Table cells only, as described; takes JSON |
| [CommonForms](https://github.com/jbarrow/commonforms) ([paper](https://arxiv.org/html/2509.16506v1)) | Finds the blanks of a flat PDF with a trained model, and makes it a fillable PDF | Finds fields; does not fill them from records. It can see boxes that FormFill's reading of printed lines cannot |
| [AcroMELD](https://pypi.org/project/acromeld/) | The same job, with a model that runs on an ordinary computer | As above |
| [acroforge](https://pypi.org/project/acroforge/) | Finds, fills and flattens PDF fields with no model | Its own page says it misses fields and invents some |

No tool was found that does all of it: an untouched form, a map a person confirms once, many records, and a report of where each value came from. A search cannot show that none exists.

What others have and FormFill lacks, as of 2026-12-04 (the first list, of 2026-11-20, had fifteen; eleven are built since):

1. **Finding blanks on a scan or a drawn PDF form.** CommonForms and AcroMELD do it with a model. FormFill reads printed lines and needs text in the file.
2. **PDF output with nothing to install.** FormFill needs LibreOffice or Gotenberg.
3. **A signing service built in.** The hand-off is there; adapters for DocuSeal and Documenso wait for an account with each.
4. **A hosted service.** FormFill runs on your own machine or server.
5. **Spreadsheets and slides** as forms.

## 8. Not checked in this pass

The documentation of browser-use, Stagehand and Skyvern in depth. PDFBox's licence at its repository. PDFtk. Word content controls (no first-hand page found). Password-manager autofill. How Salesforce and Freshdesk make documents from a case. What Da Vinci DTR fills from the record (its pages could not be read). Prices of any paid tool. Google Workspace merge add-ons from the marketplace. Each is on the private roadmap.
