# Versions

The owner's order: no random building. FormFill moves version by version, and each version solves the user's problem further than the one before.

Three rules:

1. **One version at a time.** A version's gate is passed before any task of the next version is worked on.
2. **A gate is pass or fail.** Every task of the version is ticked with its proof, and every check of the quality standard (`QUALITY.md`) at the level the version asks for is a pass. A check may be set aside as not applying only with the owner's agreement. An item that needs the owner or a key is a gate item: it holds the gate shut until it is done. It is never skipped quietly.
3. **A passed version is tagged in git.** No tag, not passed.

A lot of code for later versions was written early, in hours, before this order. **That code stays. Its ticks do not count.** Each is re-verified when its version is the one being worked on, on real-world files, and only then counts.

## Where things stand

<!-- progress:start -->
| Version | Tasks | Ticked | Counts? | Quality level asked | Checks passing | Gate |
|---|---|---|---|---|---|---|
| **V1** (December 2026) | 1 to 20 | 15 of 20 | yes | 2 | 35 of 59 (7 set aside as not applying, owner to agree) | **NOT PASSED: this is the version being worked on** |
| **V2** (January to March 2027) | 21 to 71 | 50 of 51 | no: early, re-verify at this version | 2 | 35 of 59 (7 set aside as not applying, owner to agree) | not started: waits for the version before it |
| **V3** (April to August 2027) | 72 to 153 | 67 of 82 | no: early, re-verify at this version | 2 | 35 of 59 (7 set aside as not applying, owner to agree) | not started: waits for the version before it |
| **V4** (September to November 2027) | 154 to 200 | 27 of 47 | no: early, re-verify at this version | 3 | 38 of 74 (10 set aside as not applying, owner to agree) | not started: waits for the version before it |
<!-- progress:end -->

The table and the gate status below are written by `npm run versions -- --write` from [TASKS.md](TASKS.md) and [quality/EVIDENCE.md](quality/EVIDENCE.md). CI fails when they are out of date.

## V1: fill a real Word form from one command

Target: December 2026. Tasks 1 to 20. Tag when passed: `v0.1.0`.

**The user's problem.** "I have a Word form I did not design, and a list of people or cases. I type the same values into the same blanks again and again, and I cannot afford a wrong value in the wrong place."

**After V1 a user can:**

- run one command and watch three made-up forms be filled, with no key and no account;
- hand FormFill their own Word form, saved by Word or by Google Docs, and see every blank it found;
- link each blank to a column of their own CSV or JSON, say yes once, and fill a form per record with no model involved;
- read a report beside every filled form: each blank, the value, and the file, row and field it came from, problems first;
- get a PDF of the filled form when a converter is set up;
- trust what the README says, because each of its claims names the test that proves it, and what is not proven is listed.

**The gate. All of these, or it has not passed:**

- Tasks 1 to 20 are ticked, each with its proof. That includes the owner's hand test on a form of his own saved by Word and one saved by Google Docs (19), one live run with a real model and its recorded replay (12, 13), and the owner's read of the launch post (16).
- Every level 1 and level 2 check of the quality standard is a pass in [quality/EVIDENCE.md](quality/EVIDENCE.md), or is set aside with the owner's agreement. Level 2 is "safe to publish under MIT: a stranger can clone it, run it, read it and believe the README".
- CI is green on the tagged commit.

Passing this gate makes V1 ready for a public release. Publishing is still the owner's yes, separately.

<!-- gate:start -->
**V1 has not passed its gate.** 15 of 20 tasks are ticked, and 24 of the 59 quality checks it needs are not yet a pass.

Open tasks of V1 (each is a gate item, none is skipped):

- **12.** OWNER: put a key in `.env` and run one live proposal on the loan agreement.
- **13.** BLOCKED on task 12: add a recorded-answer test for the model path from that live run.
- **16.** OWNER: read the draft launch post (written, at `docs/blog/launch-post.md`, not published).
- **19.** OWNER: hand test with `MANUAL_TEST.md`, including one of your own forms saved by Word and one by Google Docs, each with a table, and write findings into `KNOWN_ISSUES.md`.
- **20.** BLOCKED on task 19: tag v0.1.0 in the private repo (`CHANGELOG.md` is written).

Quality checks the build session can still move:

| Check | Level | Stands | What it waits for |
|---|---|---|---|
| none | | | |

Quality checks that wait for the owner, or for the first release:

| Check | Level | Stands | What it waits for |
|---|---|---|---|
| A3 | 2 | fails | a yes to run `knip` on the build machine |
| A4 | 1 | fails | the decision in QUALITY-AUDIT.md |
| A7 | 2 | part | agree that a data folder on disk is by design, or ask for a database |
| C5 | 2 | part | a word list kept outside the repo (with H4) |
| D3 | 2 | fails | there are no users yet; agree it starts at release |
| H1 | 2 | fails | a yes to install and run `gitleaks` |
| H4 | 2 | fails | the word list and the sweep |
| J1 | 1 | part | agree that a command or library call has no request to name |
| J2 | 1 | part | a price to record, or agree that size and time are enough until one is set |
| L5 | 2 | part | a yes to run a link checker that goes online |
| L6 | 2 | part | a maintainer's name |
| M1 | 2 | fails | a yes to install and run an accessibility checker |
| N3 | 2 | fails | read KNOWN_ISSUES.md |
| K1 | 1 | part | passes at the first release: there is nothing older to migrate from |
| K2 | 2 | part | passes at the first release: there is no release to upgrade from |
| K5 | 2 | part | passes at the first release: there is no release to roll back |

Quality checks that wait for a key to a real model (task 12):

| Check | Level | Stands | What it waits for |
|---|---|---|---|
| C6 | 2 | fails | key |
| D2 | 2 | fails | key |
| D4 | 2 | fails | key |
| D7 | 2 | fails | key |
| E3 | 2 | part | key |
| F1 | 2 | part | key |
| F7 | 2 | fails | key |
| J3 | 2 | part | the cost and time of a model call |
<!-- gate:end -->

## V2: the forms people are actually sent

Target: January to March 2027. Tasks 21 to 71. Tag when passed: `v0.2.0`.

**The user's problem.** "My forms are not tidy. The Word ones have content controls, footnotes, tracked changes and tables that repeat. Half of what I am sent is a PDF, some with fields, some just a printed page."

**After V2 a user can:**

- fill Word forms that use Word's own fields, repeating rows, tick boxes, pictures and nested optional clauses;
- fill a PDF form that has fields, and see the values in any viewer;
- fill a PDF with no fields by writing on its printed lines, and be told plainly when a page is only a scan;
- swap in next year's version of a form and keep the links that still fit.

**The gate:**

- Tasks 21 to 71 are ticked, each re-verified at this version. Early ticks do not count until then.
- Each kind of form is proven on **real-world files**: forms saved by Word, by Google Docs and by at least one PDF tool the project did not write, obtained with the owner's yes. Made-up forms built by this project's own code are not enough for this gate.
- Level 1 and level 2 of the quality standard still hold with these features counted in, with evidence dated at this version.
- CI is green on the tagged commit.

## V3: beyond the file

Target: April to August 2027. Tasks 72 to 153. Tag when passed: `v0.3.0`.

**The user's problem.** "Some of my forms are web pages. I fill hundreds at a time. More than one person works on them, someone will ask who filled what, and a filled form has to go somewhere next."

**After V3 a user can:**

- have a web form's fields typed in for them and look it over, with nothing ever submitted for them, no CAPTCHA solved, and no password or payment detail typed;
- fill a batch, see how many are ready and why the rest are not, and type in what a record lacks;
- give several people their own sign-in and role, and read a log of who added, changed, confirmed and filled what;
- hand a filled form on for signature, by email or to storage, each only with a person's yes for that file and that destination.

**The gate:**

- Tasks 72 to 153 are ticked, each re-verified at this version. That includes the owner's review of the web-form safety rules (72), his hand test of web filling in a real browser (104), his review of the threat model (135) and his hand test of two accounts and the log (136).
- Level 1 and level 2 of the quality standard still hold with these features counted in. The checks on anything that leaves the building (F4, F5) and on bad input at every route (B4) are re-run for every web and hand-off path.
- No path submits a web form. A test and the owner's hand test both say so.
- CI is green on the tagged commit.

## V4: 1.0

Target: September to November 2027. Tasks 154 to 200. Tag when passed: `v1.0.0`.

**The user's problem.** "I want to start from forms like mine, in my language, at my size, and I need to put this in front of my own security and engineering people."

**After V4 a user can:**

- start from a pack of made-up forms and records for their line of work;
- use forms in other languages, on a phone-width screen, with large record files;
- rely on a written promise of what will not change within 1.x, an upgrade guide, and a security review they can read.

**The gate:**

- Tasks 154 to 200 are ticked, each re-verified at this version, including the owner's final hand test (197) and his publish decision (199).
- **All three levels** of the quality standard hold: all 84 checks pass or are set aside with the owner's agreement. Level 3 is "safe to put in front of a company's security and engineering review".
- CI is green on the tagged commit.
