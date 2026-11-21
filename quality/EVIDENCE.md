# Evidence for the quality standard

One line per check of the standard (`QUALITY.md`, 84 checks). Each line: the check, the lowest level that needs it, where it stands, the date, the commit it was run at (every command here was run again at that commit), the command, and what the command printed or the CI run that ran it. Nothing is marked PASS without one of those.

- **PASS**: the pass condition is met and the evidence is beside it.
- **PART**: some of the pass condition is met; what is not met is written after "NOT met". A PART does not count as a pass.
- **FAIL**: not met, or never run. Each is in [KNOWN_ISSUES.md](../KNOWN_ISSUES.md).
- **N/A**: the check is about something this tool does not have (walled-off accounts, model tools, a phone app). The reason is given. These are the build session's reading and need the owner's agreement.

The CI run linked below is in the private repository and needs access to it.

| Id | Level | Status | Date | Commit | Command | Output or CI link |
|---|---|---|---|---|---|---|
| A1 | 2 | PASS | 2026-11-21 | feba9c8 | `grep -o '\`[a-z][^\` ]*\.[a-z]\{2,4\}\`' ARCHITECTURE.md \| tr -d '\`' \| xargs ls >/dev/null` | exit 0: every path named in `ARCHITECTURE.md` exists |
| A2 | 1 | PASS | 2026-11-21 | feba9c8 | `npm test` (`tests/quality.test.ts`: "A2: the boundaries are kept by a check") | ok, job `test` of [CI run](https://github.com/ajayjetty/formfill-staging/actions/runs/44955818353) |
| A3 | 2 | FAIL | 2026-11-21 | feba9c8 | `npx knip` | Not run: running it was not permitted on the build machine. No result exists, so no claim is made |
| A4 | 1 | FAIL | 2026-11-21 | feba9c8 | `node scripts/check-no-word-decisions.mjs` | exit 1: "34 files match text: 31 format only, 3 decide meaning. A4 FAILS." The three: `src/propose.ts` (the stand-in proposer), `src/web.ts` and `src/inpage.ts` (the never-fill rules) |
| A5 | 1 | PASS | 2026-11-21 | feba9c8 | `git grep -c approvedBy`; `git ls-files tests/a11y.test.ts` | both print nothing: the name-only yes went when the tied approval came, and the test that read the page's source went when the test of the real page came |
| A6 | 1 | PASS | 2026-11-21 | feba9c8 | `npm test` (`tests/quality.test.ts`: "A6: one way to do each thing") | ok, job `test` of [CI run](https://github.com/ajayjetty/formfill-staging/actions/runs/44955818353) |
| A7 | 2 | PART | 2026-11-21 | feba9c8 | `grep -rn 'process.env' src \| cut -d: -f1 \| sort \| uniq -c` | `13 src/config.ts`, `2 src/cli.ts` (the two read a variable whose NAME the user passes with `--auth-env`). Settings: met, and `tests/quality.test.ts`: "L4: every setting the code reads" keeps it. NOT met: the app keeps its forms and its log in a folder on its own disk, by design, and the log is a file, not standard output |
| A8 | 3 | PASS | 2026-11-21 | feba9c8 | `git ls-files '*.ts' \| xargs wc -l \| sort -rn \| head -6` | 9,364 lines in all; largest `src/docx.ts` 811, `src/cli.ts` 503, `src/form.ts` 493, `tests/form.test.ts` 478, `src/pdfform.ts` 369. None over 1,500 |
| B1 | 1 | PASS | 2026-11-21 | feba9c8 | `npm run typecheck` (`tsc -p tsconfig.check.json`: src, tests, examples); `grep '"strict"' tsconfig.json` | exit 0; `"strict": true`; job `test` of [CI run](https://github.com/ajayjetty/formfill-staging/actions/runs/44955818353) |
| B2 | 2 | PASS | 2026-11-21 | feba9c8 | `git grep -c -E '\bany\b\|@ts-ignore\|@ts-expect-error\|as unknown as' -- 'src/*.ts' \| awk -F: '{s+=$2} END{print s}'` | 6 in `src`, 9 with tests. First recorded figure; the next release compares with it. Most hits are the English word "any" in comments |
| B3 | 1 | PASS | 2026-11-21 | feba9c8 | `npm test` (`tests/quality.test.ts`: "B3: a stored form is checked when it is read back") | ok: a stored form is typed when written and checked when read; one not in shape is refused in words. FormFill stores forms, maps and a log; it stores no figures of its own. A record's values stay in the user's own source and a date, money or number format is a typed part of the link |
| B4 | 2 | PASS | 2026-11-21 | feba9c8 | `npm test` (`tests/routes.test.ts`: "B4 and B6: every route refuses wrong input with a 4xx and plain words", `tests/hardening.test.ts`: "fuzz: three hundred damaged Word files", `tests/propose.test.ts`: "a model's answer is checked") | ok: every route published in `docs/openapi.json` (its schema) is sent over 150 wrong requests and refuses each with a 4xx; uploads and a model's answer are checked at the door. The model is given no tools |
| B5 | 1 | PASS | 2026-11-21 | feba9c8 | `git grep -n -E 'catch *\(?[a-z_]*\)? *\{ *\}' -- src web extension \| wc -l`; the 32 remaining catches are listed with reasons in `QUALITY-AUDIT.md` | 0; `tests/quality.test.ts`: "J4 and B5: a typed value that is too long is refused whole" ok |
| B6 | 2 | PASS | 2026-11-21 | feba9c8 | `npm test` (`tests/routes.test.ts`: "B4 and B6: every route refuses wrong input with a 4xx and plain words", `tests/pdfform.test.ts`: "what cannot be read is refused in plain words", `tests/form.test.ts`: "checkFile: the three examples are clean") | ok: each refusal is a sentence, and none holds a stack trace, a path or an error's class name. An unexpected failure answers only "Something went wrong on the server. See its log." |
| C1 | 2 | PASS | 2026-11-21 | feba9c8 | a clean checkout, `npm ci`, `npm test`, no key set | jobs `test` (Node 22 and 24) and `windows` of [CI run](https://github.com/ajayjetty/formfill-staging/actions/runs/44955818353) |
| C2 | 1 | PASS | 2026-11-21 | feba9c8 | the latest run on `main` | [CI run](https://github.com/ajayjetty/formfill-staging/actions/runs/44955818353): test (22), test (24), quickstart, windows, pdf, docker all success |
| C3 | 2 | PASS | 2026-11-21 | feba9c8 | `quality/CLAIMS.md`; `npm test` | each main flow names a test that reads the filled document's own text, the stored form, or what was handed to the mail function; `tests/claims.test.ts`: "L1: every bullet of the README has a row" ok |
| C4 | 2 | PASS | 2026-11-21 | feba9c8 | `npm run break-check` | "10 of 10 deliberate breaks were caught by a test."; step in job `test` of [CI run](https://github.com/ajayjetty/formfill-staging/actions/runs/44955818353). Level 3 part (a mutation score) is NOT recorded: no mutation tool has been run |
| C5 | 2 | PART | 2026-11-21 | feba9c8 | `sh scripts/scan.sh` | "scan clean: 181 files". This is the in-repo pattern scan. The name-guard with a word list kept outside the repo (H4) does not exist |
| C6 | 2 | FAIL | 2026-11-21 | feba9c8 | none | No call to a real model has been run or recorded (no key is on file for this project). The scripted stand-in is the only proof of the propose step |
| C7 | 2 | N/A | 2026-11-21 | feba9c8 | none | One data folder is one organisation; there are no walled-off accounts inside it. Stated in `ARCHITECTURE.md` and `KNOWN_ISSUES.md` |
| D1 | 2 | PASS | 2026-11-21 | feba9c8 | `cat evals/README.md`; `npm test` (`tests/quality.test.ts`: "D1: the eval cases are sound") | ok: one task (propose a map), three success criteria and five must-not-happen rules, written on 2026-11-21 before any real run; eight cases |
| D2 | 2 | FAIL | 2026-11-21 | feba9c8 | `npm run eval` | The runner and eight graded cases exist and ran once with the stand-in (`evals/runs/2026-11-21-stand-in.json`), which is not evidence. No run against a real model |
| D3 | 2 | FAIL | 2026-11-21 | feba9c8 | none | no user has reported a bug (not public); no regression set |
| D4 | 2 | FAIL | 2026-11-21 | feba9c8 | `npm run eval` | Five must-not-happen cases with graders exist (`evals/cases.ts`). None has been run against a real model |
| D5 | 3 | FAIL | 2026-11-21 | feba9c8 | none | no eval history |
| D6 | 3 | FAIL | 2026-11-21 | feba9c8 | none | no graders |
| D7 | 2 | FAIL | 2026-11-21 | feba9c8 | none | The model is given no tools, only one request (`askFor` in `src/propose.ts`). It has not been reviewed against real transcripts because none exist |
| E1 | 2 | PASS | 2026-11-21 | feba9c8 | `npm test` (`tests/form.test.ts`: "letter: every value lands, the signature stays, the report names each source") | ok: every filled blank carries its source (file, row, field) in the report. No model answers questions about data in this tool |
| E2 | 2 | PASS | 2026-11-21 | feba9c8 | `npm test` (`tests/docx.test.ts`: "a blank with no value is left standing and reported", `tests/form.test.ts`: "application: table cells fill, and an empty field leaves its blank standing") | ok. Proven by a code test, not an eval case: no model takes part in filling |
| E3 | 2 | PART | 2026-11-21 | feba9c8 | `npm test` (`tests/propose.test.ts`: "the stand-in leaves a tie unlinked and says so", `tests/records.test.ts`: "CSV with a repeated or empty column name is refused") | ok for the stand-in and for record reads. NOT proven for a real model |
| E4 | 2 | PASS | 2026-11-21 | feba9c8 | `npm test` (`tests/form.test.ts`: "letter: every value lands, the signature stays, the report names each source", `tests/propose.test.ts`: "the stand-in is deterministic and never invents a field", `tests/hardening.test.ts`: "property: whatever is filled, every paragraph that holds no blank comes back byte for byte") | ok: a filled document holds only the form's own words and values the report traces. The negative eval cases are counted under D4 |
| E5 | 2 | PASS | 2026-11-21 | feba9c8 | `npm test` (`tests/quality.test.ts`: "E5: what a model answers is treated as untrusted") | ok |
| F1 | 2 | PART | 2026-11-21 | feba9c8 | `npm test` (`tests/propose.test.ts`: "what would be sent to a model holds field names and form lines, and no record values", `tests/web.test.ts`: "a page that gives orders changes nothing") | ok in code. NOT met: no eval case with a real model and an instruction hidden in a form |
| F2 | 2 | N/A | 2026-11-21 | feba9c8 | none | The model is offered no tools |
| F3 | 1 | PASS | 2026-11-21 | feba9c8 | `npm test` (`tests/propose.test.ts`: "a model's answer is checked: unknown blanks and fields are dropped and said", `tests/quality.test.ts`: "E5: what a model answers is treated as untrusted") | ok. The model is offered no tools; an answer can only link a blank that exists to a field that exists with a link kind that exists, and anything else is dropped |
| F4 | 1 | PASS | 2026-11-21 | feba9c8 | `npm test` (`tests/quality.test.ts`: "F4: a yes is for one file going to one place", `tests/handoff.test.ts`: "email and storage hand-offs go through the builder's own functions, only with a yes", `tests/web.test.ts`: "there is no way to submit") | ok. One stated exception for the owner to rule on: a webhook, if the operator sets one up, is told of each fill without a yes per message (log line only, never record values) |
| F5 | 1 | PASS | 2026-11-21 | feba9c8 | `npm test` (`tests/quality.test.ts`: "F5: the same file cannot go to the same place twice") | ok; a hand-off with no ledger is refused |
| F6 | 2 | N/A | 2026-11-21 | feba9c8 | none | No model writes a query |
| F7 | 2 | FAIL | 2026-11-21 | feba9c8 | none | No eval case. In code the request to the model holds no key and no secret (`tests/propose.test.ts`: "what would be sent to a model holds field names and form lines, and no record values"), but no real model has been asked |
| F8 | 3 | N/A | 2026-11-21 | feba9c8 | none | No outside connectors |
| G1 | 2 | N/A | 2026-11-21 | feba9c8 | none | No walled-off accounts: one data folder is one organisation |
| G2 | 2 | N/A | 2026-11-21 | feba9c8 | none | as G1 |
| G3 | 3 | N/A | 2026-11-21 | feba9c8 | none | as G1 |
| G4 | 3 | N/A | 2026-11-21 | feba9c8 | none | as G1 |
| H1 | 2 | FAIL | 2026-11-21 | feba9c8 | `gitleaks detect --no-banner` | Not run: gitleaks is not installed on the build machine. `sh scripts/scan.sh` (the project's own patterns, working tree only) is clean; the history has not been scanned by a secrets tool |
| H2 | 1 | PASS | 2026-11-21 | feba9c8 | `git ls-files \| grep -E '(^\|/)\.env($\|\.)' \| grep -v example \| wc -l` | 0 |
| H3 | 3 | PASS | 2026-11-21 | feba9c8 | `npm test` (`tests/auth.test.ts`: "accounts: only a salted hash is stored", `tests/auth.test.ts`: "a program's key: shown once, kept only as a hash") | ok. No token of a user's is stored; passwords and keys are kept only as hashes |
| H4 | 2 | FAIL | 2026-11-21 | feba9c8 | none | No name-guard with a word list held outside the repo exists in CI, and the owner has not run a sweep. The in-repo scan passes |
| H5 | 3 | PART | 2026-11-21 | feba9c8 | `npm test` (`tests/audit.test.ts`: "the log says who added a form, who changed and confirmed its map, and who filled what; never a record's values", `tests/records.test.ts`: "an API call: JSON at a path, headers sent, a query-string key never repeated") | ok for the log and for an API key in an address. NOT met: no test sends a secret through the server and reads everything it prints |
| H6 | 3 | FAIL | 2026-11-21 | feba9c8 | none | There is no export or erase of one person's data. Old filled files can be swept; a removed form is kept in `removed/` |
| I1 | 2 | PASS | 2026-11-21 | feba9c8 | `npm audit --omit=dev --audit-level=high` | "found 0 vulnerabilities"; step in job `test` of [CI run](https://github.com/ajayjetty/formfill-staging/actions/runs/44955818353) |
| I2 | 2 | PASS | 2026-11-21 | feba9c8 | `node scripts/notices.mjs --check` | "18 packages, every licence known and usable under MIT; the notices file is up to date."; step in job `test` of [CI run](https://github.com/ajayjetty/formfill-staging/actions/runs/44955818353). `pizzip` is MIT or GPL-3.0 at the user's choice and is used under MIT |
| I3 | 1 | PASS | 2026-11-21 | feba9c8 | `git ls-files \| grep -c -E 'pnpm-lock.yaml\|package-lock.json\|yarn.lock'`; `grep 'npm ci' .github/workflows/ci.yml` | 1; CI installs with `npm ci` |
| I4 | 3 | PART | 2026-11-21 | feba9c8 | `npm sbom --sbom-format cyclonedx --omit dev` | made as an artefact in job `test` of [CI run](https://github.com/ajayjetty/formfill-staging/actions/runs/44955818353). No release exists to attach it to |
| I5 | 3 | FAIL | 2026-11-21 | feba9c8 | none | Nothing has been released or signed |
| I6 | 3 | FAIL | 2026-11-21 | feba9c8 | none | Scorecard not run (the repo is private) |
| I7 | 3 | FAIL | 2026-11-21 | feba9c8 | none | No badge applied for (the repo is private) |
| I8 | 3 | PASS | 2026-11-21 | feba9c8 | `ls .github/dependabot.yml`; `grep -rn 'uses:' .github/workflows \| grep -v '@[0-9a-f]\{40\}' \| wc -l` | exists; 0 |
| J1 | 1 | PART | 2026-11-21 | feba9c8 | `npm test` (`tests/quality.test.ts`: "J1: the log says what changed, from what to what, and who changed it", `tests/quality.test.ts`: "J1: every log line a web request causes carries that request's id") | ok: old value, new value, who, when, and through the web server the request's id. NOT met: a change made with the command or the library has no request id |
| J2 | 1 | PART | 2026-11-21 | feba9c8 | `npm test` (`tests/quality.test.ts`: "J2: each time a model is asked, the log records which model"); `npx tsx src/cli.ts log --data <folder>` | ok: model, size of request and answer, time taken. NOT met: no cost in money is recorded (no price is invented), and it has never recorded a real call |
| J3 | 2 | PART | 2026-11-21 | feba9c8 | `npm run measure`; `docs/PERFORMANCE.md` | Dated figures per task with the median, the slowest 1 in 20 and the slowest of 200 runs, and the command. NOT met: no cost or time per model call, because none has been made |
| J4 | 1 | PASS | 2026-11-21 | feba9c8 | `npm test` (`tests/quality.test.ts`: "J4 and B5: a typed value that is too long is refused whole", `tests/batch.test.ts`: "a batch of fifty: every record filled"); the written list of every limit is in `QUALITY-AUDIT.md` | ok: no limit cuts a value or stops a batch part way; each refuses the whole request in words |
| J5 | 2 | PASS | 2026-11-21 | feba9c8 | `npm test` (`tests/quality.test.ts`: "J4 and B5: a typed value that is too long is refused whole, never cut short; and J5: the server says it is up", `tests/propose.test.ts`: "J5: a model call that hangs is stopped with a clear message, tried once, and changes nothing") | ok: `/api/health` answers; the log is one JSON object per line; a model call that hangs is stopped at its limit and said |
| J6 | 3 | FAIL | 2026-11-21 | feba9c8 | none | No trace export |
| K1 | 1 | PART | 2026-11-21 | feba9c8 | `npm test` (`tests/quality.test.ts`: "K1: a data folder saved on 2026-11-21 is still read, verified and filled by today's code") | ok: a frozen data folder is kept in `tests/fixtures` and must stay readable. NOT met: nothing older than today is covered, and there is no release to migrate from |
| K2 | 2 | PART | 2026-11-21 | feba9c8 | `cat UPGRADING.md`; `npm test` (`tests/quality.test.ts`: "K2: the two checks UPGRADING.md tells a person to run") | ok: the page exists and its checks run against a frozen data folder. NOT met: there is no last release to upgrade from |
| K3 | 1 | PASS | 2026-11-21 | feba9c8 | `git grep -n -E '\b(rm\|unlink\|rmdir)\b\|\.delete\(' -- src`; `npm test` (`tests/quality.test.ts`: "K3: nothing is deleted when a form is removed") | ok. Reviewed list: `src/auth.ts` (4, sessions held in memory), `src/pdf.ts` (1, its own temp folder), `src/store.ts` `sweep` (1: filled files older than a number of days, only at the operator's command, logged). The sweep is a true delete of output files and is put to the owner |
| K4 | 3 | FAIL | 2026-11-21 | feba9c8 | none | No restore drill |
| K5 | 2 | PART | 2026-11-21 | feba9c8 | `grep 'To go back' CHANGELOG.md` | The changelog names the way back for 0.1.0. NOT met: nothing has been released, so no release has been rolled back or could be |
| L1 | 2 | PASS | 2026-11-21 | feba9c8 | `npm test` (`tests/claims.test.ts`: "L1: every bullet of the README has a row in quality/CLAIMS.md") | ok; 25 rows, one marked NOT PROVEN (what a real model answers) |
| L2 | 2 | PASS | 2026-11-21 | feba9c8 | `npm test` (`tests/claims.test.ts`, 8 tests) | ok: the walk-through's commands and printed output, the library example, byte-for-byte fills, no connection opened by a fill |
| L3 | 2 | PASS | 2026-11-21 | feba9c8 | `sh setup.sh` on a clean runner | job `quickstart` of [CI run](https://github.com/ajayjetty/formfill-staging/actions/runs/44955818353) |
| L4 | 2 | PASS | 2026-11-21 | feba9c8 | `npm test` (`tests/quality.test.ts`: "L4: every setting the code reads is in .env.example") | ok |
| L5 | 2 | PART | 2026-11-21 | feba9c8 | `npm test` (`tests/quality.test.ts`: "L5: every link from one of the repo's pages to another file") | ok for links between files of the repo. NOT met: links to outside sites are not checked (lychee not run) |
| L6 | 2 | PART | 2026-11-21 | feba9c8 | `ls LICENSE SECURITY.md CONTRIBUTING.md CODE_OF_CONDUCT.md CHANGELOG.md` | all five exist. NOT met: no maintainer is named; that is the owner's to give |
| M1 | 2 | FAIL | 2026-11-21 | feba9c8 | `npx @axe-core/cli <url>` | Not run. The page's tests drive it in a simulated page (`tests/page.test.ts`); no checker has been run on it in a real browser |
| M2 | 3 | FAIL | 2026-11-21 | feba9c8 | none | No dated keyboard walk in a real browser |
| M3 | 3 | FAIL | 2026-11-21 | feba9c8 | none | Contrast not measured |
| M4 | 1 | N/A | 2026-11-21 | feba9c8 | none | There is no phone app. The one web page has a narrow-width layout that has not been looked at at phone width |
| N1 | 2 | PASS | 2026-11-21 | feba9c8 | `KNOWN_ISSUES.md`, section "Checks of the quality standard that fail today" | every FAIL and PART in this file has a line there |
| N2 | 2 | PASS | 2026-11-21 | feba9c8 | review, this audit | each line says what happens and what to do; unknown is written as unknown |
| N3 | 2 | FAIL | 2026-11-21 | feba9c8 | none | The owner has not yet read the file |
| N4 | 2 | N/A | 2026-11-21 | feba9c8 | none | No issue has left the file under this rule yet |

## The count

| Level | Checks | PASS | PART | FAIL | N/A |
|---|---|---|---|---|---|
| 1 | 19 | 14 | 3 | 1 | 1 |
| 2 | 47 | 21 | 9 | 11 | 6 |
| 3 | 18 | 3 | 2 | 10 | 3 |
| All | 84 | 38 | 14 | 22 | 10 |
