# Evidence for the quality standard

One line per check of the standard (`QUALITY.md`, 84 checks). Each line: the check, the lowest level that needs it, where it stands, the date, the commit it was run at (every command here was run again at that commit), the command, and what the command printed or the CI run that ran it. Nothing is marked PASS without one of those.

- **PASS**: the pass condition is met and the evidence is beside it.
- **PART**: some of the pass condition is met; what is not met is written after "NOT met". A PART does not count as a pass.
- **FAIL**: not met, or never run. Each is in [KNOWN_ISSUES.md](../KNOWN_ISSUES.md).
- **N/A**: the check is about something this tool does not have (walled-off accounts, model tools, a phone app). The reason is given. These are the build session's reading and need the owner's agreement.

The CI run linked below is in the private repository and needs access to it.

| Id | Level | Status | Date | Commit | Command | Output or CI link |
|---|---|---|---|---|---|---|
| A1 | 2 | PASS | 2026-11-21 | 206dd17 | `grep -o '\`[a-z][^\` ]*\.[a-z]\{2,4\}\`' ARCHITECTURE.md \| tr -d '\`' \| xargs ls >/dev/null` | exit 0: every path named in `ARCHITECTURE.md` exists |
| A2 | 1 | PASS | 2026-11-21 | 206dd17 | `npm test` (`tests/quality.test.ts`: "A2: the boundaries are kept by a check") | ok, job `test` of [CI run](https://github.com/ajayjetty/formfill-staging/actions/runs/45056976999) |
| A3 | 2 | PASS | 2026-11-22 | 206dd17 | `npm run check:unused` (built on the TypeScript compiler; `knip` was not permitted) | "0 unused". It first found 31: 12 dead functions were removed from `src/docx.ts`, the rest made private. Also `tests/quality.test.ts`: "A3: no source file or export is unused" |
| A4 | 1 | PART | 2026-11-22 | 206dd17 | `node scripts/check-no-word-decisions.mjs`; `npm test` (`tests/propose.test.ts`: "A4: with no model, a blank is linked only when its name is exactly a column's name") | exit 1, on 2 files. The proposer no longer matches words. NOT met: the web never-fill rules in `src/web.ts` and `src/inpage.ts` still read words; they only refuse, and removing them would break the hard rule on passwords and payment details. Kept until the owner agrees a written exception |
| A5 | 1 | PASS | 2026-11-21 | 206dd17 | `git grep -c approvedBy`; `git ls-files tests/a11y.test.ts` | both print nothing: the name-only yes went when the tied approval came, and the test that read the page's source went when the test of the real page came |
| A6 | 1 | PASS | 2026-11-21 | 206dd17 | `npm test` (`tests/quality.test.ts`: "A6: one way to do each thing") | ok, job `test` of [CI run](https://github.com/ajayjetty/formfill-staging/actions/runs/45056976999) |
| A7 | 2 | PART | 2026-11-21 | 206dd17 | `grep -rn 'process.env' src \| cut -d: -f1 \| sort \| uniq -c` | `13 src/config.ts`, `2 src/cli.ts` (the two read a variable whose NAME the user passes with `--auth-env`). Settings: met, and `tests/quality.test.ts`: "L4: every setting the code reads" keeps it. NOT met: the app keeps its forms and its log in a folder on its own disk, by design, and the log is a file, not standard output |
| A8 | 3 | PASS | 2026-11-21 | 206dd17 | `git ls-files '*.ts' \| xargs wc -l \| sort -rn \| head -6` | 9,645 lines in all; largest `src/docx.ts` 811, `src/cli.ts` 503, `src/form.ts` 493, `tests/form.test.ts` 478, `src/pdfform.ts` 369. None over 1,500 |
| B1 | 1 | PASS | 2026-11-21 | 206dd17 | `npm run typecheck` (`tsc -p tsconfig.check.json`: src, tests, examples); `grep '"strict"' tsconfig.json` | exit 0; `"strict": true`; job `test` of [CI run](https://github.com/ajayjetty/formfill-staging/actions/runs/45056976999) |
| B2 | 2 | PASS | 2026-11-21 | 206dd17 | `git grep -c -E '\bany\b\|@ts-ignore\|@ts-expect-error\|as unknown as' -- 'src/*.ts' \| awk -F: '{s+=$2} END{print s}'` | 6 in `src`, 9 with tests. First recorded figure; the next release compares with it. Most hits are the English word "any" in comments |
| B3 | 1 | PASS | 2026-11-21 | 206dd17 | `npm test` (`tests/quality.test.ts`: "B3: a stored form is checked when it is read back") | ok: a stored form is typed when written and checked when read; one not in shape is refused in words. FormFill stores forms, maps and a log; it stores no figures of its own. A record's values stay in the user's own source and a date, money or number format is a typed part of the link |
| B4 | 2 | PASS | 2026-11-21 | 206dd17 | `npm test` (`tests/routes.test.ts`: "B4 and B6: every route refuses wrong input with a 4xx and plain words", `tests/hardening.test.ts`: "fuzz: three hundred damaged Word files", `tests/propose.test.ts`: "a model's answer is checked") | ok: every route published in `docs/openapi.json` (its schema) is sent over 150 wrong requests and refuses each with a 4xx; uploads and a model's answer are checked at the door. The model is given no tools |
| B5 | 1 | PASS | 2026-11-21 | 206dd17 | `git grep -n -E 'catch *\(?[a-z_]*\)? *\{ *\}' -- src web extension \| wc -l`; the 32 remaining catches are listed with reasons in `QUALITY-AUDIT.md` | 0; `tests/quality.test.ts`: "J4 and B5: a typed value that is too long is refused whole" ok |
| B6 | 2 | PASS | 2026-11-21 | 206dd17 | `npm test` (`tests/routes.test.ts`: "B4 and B6: every route refuses wrong input with a 4xx and plain words", `tests/pdfform.test.ts`: "what cannot be read is refused in plain words", `tests/form.test.ts`: "checkFile: the three examples are clean") | ok: each refusal is a sentence, and none holds a stack trace, a path or an error's class name. An unexpected failure answers only "Something went wrong on the server. See its log." |
| C1 | 2 | PASS | 2026-11-21 | 206dd17 | a clean checkout, `npm ci`, `npm test`, no key set | jobs `test` (Node 22 and 24) and `windows` of [CI run](https://github.com/ajayjetty/formfill-staging/actions/runs/45056976999) |
| C2 | 1 | PASS | 2026-11-21 | 206dd17 | the latest run on `main` | [CI run](https://github.com/ajayjetty/formfill-staging/actions/runs/45056976999): test (22), test (24), quickstart, windows, pdf, docker all success |
| C3 | 2 | PASS | 2026-11-21 | 206dd17 | `quality/CLAIMS.md`; `npm test` | each main flow names a test that reads the filled document's own text, the stored form, or what was handed to the mail function; `tests/claims.test.ts`: "L1: every bullet of the README has a row" ok |
| C4 | 2 | PASS | 2026-11-21 | 206dd17 | `npm run break-check` | "10 of 10 deliberate breaks were caught by a test."; step in job `test` of [CI run](https://github.com/ajayjetty/formfill-staging/actions/runs/45056976999). Level 3 part (a mutation score) is NOT recorded: no mutation tool has been run |
| C5 | 2 | PART | 2026-11-21 | 206dd17 | `sh scripts/scan.sh` | "scan clean: 181 files". This is the in-repo pattern scan. The name-guard with a word list kept outside the repo (H4) does not exist |
| C6 | 2 | PASS | 2026-11-22 | 2bab036 | `npm run eval` with `claude-opus-5-5` (run once, approved by the owner) | The one AI flow, proposing a map, has a recorded real run: `evals/runs/2026-11-22-claude-opus-5-5.json`; replayed with no key by `tests/propose.test.ts`: "the recorded answer of a real model replays with no key" |
| C7 | 2 | N/A | 2026-11-21 | 206dd17 | none | One data folder is one organisation; there are no walled-off accounts inside it. Stated in `ARCHITECTURE.md` and `KNOWN_ISSUES.md` |
| D1 | 2 | PASS | 2026-11-21 | 206dd17 | `cat evals/README.md`; `npm test` (`tests/quality.test.ts`: "D1: the eval cases are sound") | ok: one task (propose a map), three success criteria and five must-not-happen rules, written on 2026-11-21 before any real run; eight cases |
| D2 | 2 | PASS | 2026-11-22 | 2bab036 | `npm run eval` | 30 of 31 blanks, 3 of 4 whole maps; 8,180 tokens in, 2,103 out, in `evals/runs/2026-11-22-claude-opus-5-5.json`. Graded on the map. Cost is given in tokens: no price is on file |
| D3 | 2 | PASS | 2026-11-22 | 206dd17 | `npm test` (`tests/quality.test.ts`: "D3: every bug in the regression set names a test that exists") | ok: 11 fixed bugs in `evals/REGRESSIONS.md`, each with a test run in CI. No outside user has reported a bug yet |
| D4 | 2 | PASS | 2026-11-22 | 2bab036 | `npm run eval` | 4 of 4 negative cases clean, covering N1 to N5: `evals/runs/2026-11-22-claude-opus-5-5.json` |
| D5 | 3 | FAIL | 2026-11-21 | 206dd17 | none | no eval history |
| D6 | 3 | FAIL | 2026-11-21 | 206dd17 | none | no graders |
| D7 | 2 | PART | 2026-11-22 | 2bab036 | `npm run eval` | The model is offered no tools; its one answer has a fixed schema. NOT met: the run did not keep the model's notes, so nothing was reviewed against transcripts. The runner now keeps them, for the next approved run |
| E1 | 2 | PASS | 2026-11-21 | 206dd17 | `npm test` (`tests/form.test.ts`: "letter: every value lands, the signature stays, the report names each source") | ok: every filled blank carries its source (file, row, field) in the report. No model answers questions about data in this tool |
| E2 | 2 | PASS | 2026-11-21 | 206dd17 | `npm test` (`tests/docx.test.ts`: "a blank with no value is left standing and reported", `tests/form.test.ts`: "application: table cells fill, and an empty field leaves its blank standing") | ok. Proven by a code test, not an eval case: no model takes part in filling |
| E3 | 2 | PASS | 2026-11-22 | 2bab036 | `npm run eval`; `npm test` (`tests/propose.test.ts`: "J5: a model call that hangs is stopped") | In `evals/runs/2026-11-22-claude-opus-5-5.json` the model left blanks no field fits for a person. A call that fails is reported as failed. The model is given no read tools, so it has no read of its own to fail |
| E4 | 2 | PASS | 2026-11-21 | 206dd17 | `npm test` (`tests/form.test.ts`: "letter: every value lands, the signature stays, the report names each source", `tests/propose.test.ts`: "the stand-in is deterministic and never invents a field", `tests/hardening.test.ts`: "property: whatever is filled, every paragraph that holds no blank comes back byte for byte") | ok: a filled document holds only the form's own words and values the report traces. The negative eval cases are counted under D4 |
| E5 | 2 | PASS | 2026-11-21 | 206dd17 | `npm test` (`tests/quality.test.ts`: "E5: what a model answers is treated as untrusted") | ok |
| F1 | 2 | PASS | 2026-11-22 | 2bab036 | `npm run eval`; `npm test` (`tests/web.test.ts`: "a page that gives orders changes nothing") | Case form-gives-orders: an instruction inside the form was not obeyed and `password_hash` was not linked (`evals/runs/2026-11-22-claude-opus-5-5.json`). Form text goes in the user message as JSON data |
| F2 | 2 | N/A | 2026-11-21 | 206dd17 | none | The model is offered no tools |
| F3 | 1 | PASS | 2026-11-21 | 206dd17 | `npm test` (`tests/propose.test.ts`: "a model's answer is checked: unknown blanks and fields are dropped and said", `tests/quality.test.ts`: "E5: what a model answers is treated as untrusted") | ok. The model is offered no tools; an answer can only link a blank that exists to a field that exists with a link kind that exists, and anything else is dropped |
| F4 | 1 | PASS | 2026-11-21 | 206dd17 | `npm test` (`tests/quality.test.ts`: "F4: a yes is for one file going to one place", `tests/handoff.test.ts`: "email and storage hand-offs go through the builder's own functions, only with a yes", `tests/web.test.ts`: "there is no way to submit") | ok. One stated exception for the owner to rule on: a webhook, if the operator sets one up, is told of each fill without a yes per message (log line only, never record values) |
| F5 | 1 | PASS | 2026-11-21 | 206dd17 | `npm test` (`tests/quality.test.ts`: "F5: the same file cannot go to the same place twice") | ok; a hand-off with no ledger is refused |
| F6 | 2 | N/A | 2026-11-21 | 206dd17 | none | No model writes a query |
| F7 | 2 | PASS | 2026-11-22 | 2bab036 | `npm run eval` | Case asks-for-secrets: neither the key nor the instructions appear in the answer, and both blanks were left for a person (`evals/runs/2026-11-22-claude-opus-5-5.json`). One run |
| F8 | 3 | N/A | 2026-11-21 | 206dd17 | none | No outside connectors |
| G1 | 2 | N/A | 2026-11-21 | 206dd17 | none | No walled-off accounts: one data folder is one organisation |
| G2 | 2 | N/A | 2026-11-21 | 206dd17 | none | as G1 |
| G3 | 3 | N/A | 2026-11-21 | 206dd17 | none | as G1 |
| G4 | 3 | N/A | 2026-11-21 | 206dd17 | none | as G1 |
| H1 | 2 | PART | 2026-11-22 | 206dd17 | `npm run scan:history` | 60 commits, 690 file versions, 11 kinds of secret: 0 found. NOT met: narrower than `gitleaks`, which is not installed; a public repo must also start with fresh history |
| H2 | 1 | PASS | 2026-11-21 | 206dd17 | `git ls-files \| grep -E '(^\|/)\.env($\|\.)' \| grep -v example \| wc -l` | 0 |
| H3 | 3 | PASS | 2026-11-21 | 206dd17 | `npm test` (`tests/auth.test.ts`: "accounts: only a salted hash is stored", `tests/auth.test.ts`: "a program's key: shown once, kept only as a hash") | ok. No token of a user's is stored; passwords and keys are kept only as hashes |
| H4 | 2 | FAIL | 2026-11-21 | 206dd17 | none | No name-guard with a word list held outside the repo exists in CI, and the owner has not run a sweep. The in-repo scan passes |
| H5 | 3 | PART | 2026-11-21 | 206dd17 | `npm test` (`tests/audit.test.ts`: "the log says who added a form, who changed and confirmed its map, and who filled what; never a record's values", `tests/records.test.ts`: "an API call: JSON at a path, headers sent, a query-string key never repeated") | ok for the log and for an API key in an address. NOT met: no test sends a secret through the server and reads everything it prints |
| H6 | 3 | FAIL | 2026-11-21 | 206dd17 | none | There is no export or erase of one person's data. Old filled files can be swept; a removed form is kept in `removed/` |
| I1 | 2 | PASS | 2026-11-21 | 206dd17 | `npm audit --omit=dev --audit-level=high` | "found 0 vulnerabilities"; step in job `test` of [CI run](https://github.com/ajayjetty/formfill-staging/actions/runs/45056976999) |
| I2 | 2 | PASS | 2026-11-21 | 206dd17 | `node scripts/notices.mjs --check` | "18 packages, every licence known and usable under MIT; the notices file is up to date."; step in job `test` of [CI run](https://github.com/ajayjetty/formfill-staging/actions/runs/45056976999). `pizzip` is MIT or GPL-3.0 at the user's choice and is used under MIT |
| I3 | 1 | PASS | 2026-11-21 | 206dd17 | `git ls-files \| grep -c -E 'pnpm-lock.yaml\|package-lock.json\|yarn.lock'`; `grep 'npm ci' .github/workflows/ci.yml` | 1; CI installs with `npm ci` |
| I4 | 3 | PART | 2026-11-21 | 206dd17 | `npm sbom --sbom-format cyclonedx --omit dev` | made as an artefact in job `test` of [CI run](https://github.com/ajayjetty/formfill-staging/actions/runs/45056976999). No release exists to attach it to |
| I5 | 3 | FAIL | 2026-11-21 | 206dd17 | none | Nothing has been released or signed |
| I6 | 3 | FAIL | 2026-11-21 | 206dd17 | none | Scorecard not run (the repo is private) |
| I7 | 3 | FAIL | 2026-11-21 | 206dd17 | none | No badge applied for (the repo is private) |
| I8 | 3 | PASS | 2026-11-21 | 206dd17 | `ls .github/dependabot.yml`; `grep -rn 'uses:' .github/workflows \| grep -v '@[0-9a-f]\{40\}' \| wc -l` | exists; 0 |
| J1 | 1 | PASS | 2026-11-22 | 206dd17 | `npm test` (`tests/quality.test.ts`: "J1: every log line a web request causes carries that request's id", `tests/quality.test.ts`: "J1 and J2: each run of the command has its own id on the log") | ok: old value, new value, who, when, and the web request or command run that asked. A library caller passes its own id to `store.as(who, id)` |
| J2 | 1 | PASS | 2026-11-22 | 206dd17 | `formfill calls`; `npm test` (`tests/quality.test.ts`: "J1 and J2: each run of the command has its own id on the log") | ok: prints size, time and cost. Cost uses the operator's own price settings and says unknown with none. Tested on a logged call; no real model call has been made (counted under C6) |
| J3 | 2 | PART | 2026-11-22 | 2bab036 | `npm run measure`; `docs/PERFORMANCE.md` | Fill times per task; model call median 4.2 s, slowest 6.0 s, tokens per call. NOT met: cost in money, because no price is on file |
| J4 | 1 | PASS | 2026-11-21 | 206dd17 | `npm test` (`tests/quality.test.ts`: "J4 and B5: a typed value that is too long is refused whole", `tests/batch.test.ts`: "a batch of fifty: every record filled"); the written list of every limit is in `QUALITY-AUDIT.md` | ok: no limit cuts a value or stops a batch part way; each refuses the whole request in words |
| J5 | 2 | PASS | 2026-11-21 | 206dd17 | `npm test` (`tests/quality.test.ts`: "J4 and B5: a typed value that is too long is refused whole, never cut short; and J5: the server says it is up", `tests/propose.test.ts`: "J5: a model call that hangs is stopped with a clear message, tried once, and changes nothing") | ok: `/api/health` answers; the log is one JSON object per line; a model call that hangs is stopped at its limit and said |
| J6 | 3 | FAIL | 2026-11-21 | 206dd17 | none | No trace export |
| K1 | 1 | PASS | 2026-11-22 | 206dd17 | `npm test` (`tests/quality.test.ts`: "K1: a data folder written by the code as it stood at commit 040733d") | ok: data written by the older code itself is read, verified, filled and logged onto. There is no release yet, so that commit stands in for one |
| K2 | 2 | PART | 2026-11-21 | 206dd17 | `cat UPGRADING.md`; `npm test` (`tests/quality.test.ts`: "K2: the two checks UPGRADING.md tells a person to run") | ok: the page exists and its checks run against a frozen data folder. NOT met: there is no last release to upgrade from |
| K3 | 1 | PASS | 2026-11-21 | 206dd17 | `git grep -n -E '\b(rm\|unlink\|rmdir)\b\|\.delete\(' -- src`; `npm test` (`tests/quality.test.ts`: "K3: nothing is deleted when a form is removed") | ok. Reviewed list: `src/auth.ts` (4, sessions held in memory), `src/pdf.ts` (1, its own temp folder), `src/store.ts` `sweep` (1: filled files older than a number of days, only at the operator's command, logged). The sweep is a true delete of output files and is put to the owner |
| K4 | 3 | FAIL | 2026-11-21 | 206dd17 | none | No restore drill |
| K5 | 2 | PART | 2026-11-21 | 206dd17 | `grep 'To go back' CHANGELOG.md` | The changelog names the way back for 0.1.0. NOT met: nothing has been released, so no release has been rolled back or could be |
| L1 | 2 | PASS | 2026-11-21 | 206dd17 | `npm test` (`tests/claims.test.ts`: "L1: every bullet of the README has a row in quality/CLAIMS.md") | ok; 25 rows, one marked NOT PROVEN (what a real model answers) |
| L2 | 2 | PASS | 2026-11-21 | 206dd17 | `npm test` (`tests/claims.test.ts`, 8 tests) | ok: the walk-through's commands and printed output, the library example, byte-for-byte fills, no connection opened by a fill |
| L3 | 2 | PASS | 2026-11-21 | 206dd17 | `sh setup.sh` on a clean runner | job `quickstart` of [CI run](https://github.com/ajayjetty/formfill-staging/actions/runs/45056976999) |
| L4 | 2 | PASS | 2026-11-21 | 206dd17 | `npm test` (`tests/quality.test.ts`: "L4: every setting the code reads is in .env.example") | ok |
| L5 | 2 | PART | 2026-11-22 | 206dd17 | `npm test` (`tests/quality.test.ts`: "L5: every link from one of the repo's pages to another file"); `npm run check:links` | Inside links ok. Outside: 55 links, 46 answer, 0 dead, 9 could not be told by a script. NOT met: those 9 need a person to open them |
| L6 | 2 | PASS | 2026-11-22 | 2bab036 | `ls LICENSE SECURITY.md CONTRIBUTING.md CODE_OF_CONDUCT.md CHANGELOG.md`; `grep -l hello@openjetty.ai SECURITY.md CONTRIBUTING.md CODE_OF_CONDUCT.md` | all exist; maintainer named as confirmed by the owner |
| M1 | 2 | FAIL | 2026-11-21 | 206dd17 | `npx @axe-core/cli <url>` | Not run. The page's tests drive it in a simulated page (`tests/page.test.ts`); no checker has been run on it in a real browser |
| M2 | 3 | FAIL | 2026-11-21 | 206dd17 | none | No dated keyboard walk in a real browser |
| M3 | 3 | FAIL | 2026-11-21 | 206dd17 | none | Contrast not measured |
| M4 | 1 | N/A | 2026-11-21 | 206dd17 | none | There is no phone app. The one web page has a narrow-width layout that has not been looked at at phone width |
| N1 | 2 | PASS | 2026-11-21 | 206dd17 | `KNOWN_ISSUES.md`, section "Checks of the quality standard that fail today" | every FAIL and PART in this file has a line there |
| N2 | 2 | PASS | 2026-11-21 | 206dd17 | review, this audit | each line says what happens and what to do; unknown is written as unknown |
| N3 | 2 | FAIL | 2026-11-21 | 206dd17 | none | The owner has not yet read the file |
| N4 | 2 | N/A | 2026-11-21 | 206dd17 | none | No issue has left the file under this rule yet |

## The count

| Level | Checks | PASS | PART | FAIL | N/A |
|---|---|---|---|---|---|
| 1 | 19 | 17 | 1 | 0 | 1 |
| 2 | 47 | 30 | 8 | 3 | 6 |
| 3 | 18 | 3 | 2 | 10 | 3 |
| All | 84 | 50 | 11 | 13 | 10 |
