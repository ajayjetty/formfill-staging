# METRICS: the form filler toolkit

Every measured result, with its date, the data used, the baseline and pass or fail against a rule written before the run. Failures stay listed. Free checks only: no model is called.

## Clean-install test (rule written 2026-12-07, before the run)

**What it proves:** a developer with only the repo and Node can pack FormFill, install it into an empty folder with no network, and use the toolkit from outside the repo, through the installed package only.

**Steps, as written before the run:**
1. In the repo: `npm run build`, then `npm pack` into a fresh `mktemp -d` folder.
2. In an empty `app` folder inside it: `npm init -y`, then `npm install --offline <tarball>` (dependencies only from the local npm cache, no network).
3. Run three examples from that folder, each importing or calling only the installed package, never `../src`:
   - **A. TypeScript library:** `examples/dev/fill.ts` copied in, its import changed from `../../src/index.js` to `formfill/tool`, run with `node` (Node 22 type stripping) on `welcome-letter.docx`.
   - **B. Python through the JSON command:** `examples/dev/fill.py` unchanged, run with `python3 -I` and `FORMFILL_CMD="npx --offline formfill json"`.
   - **C. Batch from the shell:** one `fill_many` request with two records piped into `npx --offline formfill json`.
4. Every step runs through `run-heavy.sh` with `nice -n 10`.

**Pass rule (all must hold):**
- The pack and the offline install both exit 0. No network fetch is needed (an `ENOTCACHED` or `ENOTFOUND` error is a fail).
- A: exits 0, prints 7 blank lines from `inspect` and a report headline, and writes a file that starts with the `PK` bytes of a `.docx`.
- B: exits 0, prints the blanks and a headline, and writes a `.docx` (starts with `PK`).
- C: exits 0, the answer is JSON with `ok: true` and a `results` list of 2, each `ok: true` with a base64 file that decodes to `PK`.
- Nothing in the test folder resolves `formfill` from the repo: the installed package path is under `app/node_modules/formfill`.

Fail on any one: the test fails, and the failure is listed here as measured.

**Result (2026-12-07, laptop, branch commit `93214cd`, Node 22.20.0, Python 3.9.6): PASS.**

| Check | Measured | Rule |
|---|---|---|
| Build and pack | exit 0; `formfill-0.1.0.tgz`, 159,427 bytes, 78 files | pass |
| Offline install | exit 0, `added 19 packages`, no network error | pass |
| Resolves from the install | `formfill` and `formfill/tool` resolve to `app/node_modules/formfill/dist/` | pass |
| A. TypeScript library | exit 0; 7 blanks listed; "Filled 6 blanks, each with its source. 1 blank left for hand or signature."; `.docx` starts `PK` | pass |
| B. Python through `formfill json` | exit 0; same 7 blanks and headline; `.docx` starts `PK` | pass |
| C. `fill_many` from the shell | exit 0; `ok: true`; 2 results, both `ok: true`, both files start `PK` | pass |

Notes, as measured:
- The offline install worked because the 19 dependency packages were already in this Mac's npm cache. A developer with an empty cache needs the network once for them.
- One check in the run script failed on its own wording: `require.resolve("formfill/package.json")` is refused because the package's `exports` does not list `package.json`. The resolution was then checked with `import.meta.resolve` (row above). Not a toolkit fault; noted because it was part of the run.
- To build in the worktree, `node_modules` is a link to the FormFill folder's own install (lockfile identical to `main`).

## Free test suite rerun

**Rule:** `npm run typecheck` clean and `npm test` with 0 failures. Baseline: 279 pass, 1 skipped (PDF output, needs LibreOffice), laptop, `devtool`, 2026-12-04.

**Result (2026-12-07, laptop, commit `93214cd`): FAIL.** Typecheck clean. `npm test`: 285 tests, 281 pass, **3 fail**, 1 skipped (the same PDF test).

| Failing test | Cause |
|---|---|
| `tests/claims.test.ts`: README, every file it links to exists | README links to `ROADMAP.md` |
| `tests/evidence.test.ts`: every ticked task in TASKS.md has evidence | `TASKS.md` is gone |
| `tests/quality.test.ts` L5: every link between the repo's pages points at a file | a page links to `ROADMAP.md` |

All three come from commit `e9f33a0` ("roadmaps stay private"), which removed `ROADMAP.md` and `TASKS.md` but left the links and the tests that read them. No toolkit test failed (`tests/tool.test.ts` all pass). Fix not made yet: it means removing those links and retiring or repointing the TASKS.md test, which is beyond this test and is with the orchestrator to approve.
