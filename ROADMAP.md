# Roadmap: December 2026 to November 2027

**Every date here is a target, not a promise.** The owner changes this as the work goes on. The tasks behind each month are in [TASKS.md](TASKS.md) (200 of them). What exists today is in [STATUS.md](STATUS.md). What others do is in [docs/STATE-OF-THE-ART.md](docs/STATE-OF-THE-ART.md).

**Order of work:** the months below are grouped into four versions with pass or fail gates in [VERSIONS.md](VERSIONS.md).

## The aim

The most complete open-source answer to one job: **take a form you already have, and fill it from records you already hold, with a report of where every value came from.** A form may be a Word file (built), a PDF, or a page on a website. One way of working runs through all three: the blanks are found, a map is proposed, a person confirms it once, and fills after that are plain code with a report.

## Rules that do not move

- A person confirms a map before anything is filled, and again whenever the form or the map changes.
- Filling never asks a model.
- A blank with no value stays visible. Nothing is guessed.
- **Website forms: nothing is ever submitted without the user's yes, for that page and that record. FormFill never solves a CAPTCHA or bot check, and never types a password, a one-time code, or payment details.** Words on a page or in a file can never give the yes.
- Made-up data in every example. Private until the owner says publish.

## Month by month

| Month (target) | Theme | What a user can see | Proof that it is done |
|---|---|---|---|
| **Dec 2026** | A first release that is honest and provable | Word forms filled as Word and PDF; headers and footers read; dates in their own style; use-case walk-throughs; a launch post draft | PDF test passes on a machine with a converter; one live model run recorded; owner's hand test; tag v0.1.0 |
| **Jan 2027** | Word forms, deeper | Formatted dates and money; repeating table rows; tick boxes; images and signatures; Word's own form fields and content controls | A test per feature on made-up forms; a corpus of forms saved by different editors all read correctly |
| **Feb 2027** | PDF forms with fields | Upload a fillable PDF, confirm its map, fill it, get the same report | Values read back from saved PDFs in tests; three made-up PDF examples; XFA and encrypted files refused in plain words |
| **Mar 2027** | Flat PDFs and scans | Blanks found on a PDF with no fields and shown outlined on the page; values written in place; last year's map carried over to this year's form | Tests on made-up flat forms; a two-version example carries over |
| **Apr 2027** | Website forms: see and map | A web form's fields listed and mapped; a dry run shows what would go where; nothing on the page is touched | Tests on a made-up local site; password, card, code and CAPTCHA fields refused in tests; safety document reviewed by the owner |
| **May 2027** | Website forms: fill, show, wait | The page is filled in front of the user and stops; the user reads the report and gives the yes | A test proves no submit happens without the yes; a hostile page cannot give it; owner's hand test |
| **Jun 2027** | Asking for what is missing, and batches | Missing values asked for and marked as typed by the person; a batch of rows with one summary of what needs a look | Tests on a 50-row made-up file; resume after a stop |
| **Jul 2027** | Audit trail and team use | Sign-in, roles, a log of who confirmed and who filled; an API for builders | Log cannot be edited in tests; owner's two-account hand test; Docker image proven in CI |
| **Aug 2027** | Hand-offs | A filled form sent on for signature, by email, or to storage, each only with a yes | Adapters tested against recorded exchanges; recipes tested against the local server |
| **Sep 2027** | Industry packs | Made-up example sets for healthcare, HR, finance, insurance, legal, customer service, education and personal use | Every example fills in tests; each pack has a use-case page with a runnable example |
| **Oct 2027** | Languages, access and scale | Forms in more languages and right-to-left; keyboard and screen-reader use; large files | Tests per language; measured speed from a real run; fuzz runs with no crash |
| **Nov 2027** | 1.0 | A frozen API, a security review, a docs site, an upgrade guide | Every high finding fixed with a test; owner's final hand test and publish decision |

## What is deliberately not on this roadmap

- Designing forms. FormFill fills forms people already have.
- Reading values out of filled forms (that is the Reader tool).
- Legal, medical or tax advice, or any claim of certification.
- Getting past sign-in walls, CAPTCHAs or bot checks.

## How this changes

The owner edits this file and `TASKS.md`. A build session then updates `STATUS.md` and carries on from the first unticked task.
