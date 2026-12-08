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

**Result:** not run yet.

## Free test suite rerun

**Rule:** `npm run typecheck` clean and `npm test` with 0 failures. Baseline: 279 pass, 1 skipped (PDF output, needs LibreOffice), laptop, `devtool`, 2026-12-04.

**Result:** not run yet.
