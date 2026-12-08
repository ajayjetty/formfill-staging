# Quote: measured results

Every figure here has a run behind it. Rules are written before the run they judge. Failures stay listed.

## Free checks

**Pass rule (written 2026-12-07, before the rerun):** on commit of this branch, all of these hold:
1. `npm run typecheck` reports no errors.
2. `npm test` has 0 failures, and all 8 tests in `tests/quote.test.ts` pass (including the 300-case property test that no figure is made up, and the test that runs every command in `docs/QUOTE.md`).
3. `npm run break-check` catches every deliberate break (baseline 33 of 33; the 2 quote breaks must be among those caught).
4. `sh scripts/scan.sh` is clean and `npm run check:unused` reports 0 unused.
5. The example quote prices to `subtotal 287.50; tax 21.24; total 308.74`, each line naming its rate card row (checked by test 5).

**Baseline:** the `quote` branch record of 2026-12-04 (STATUS.md): typecheck clean, 271 pass and 1 skipped, scan clean, 33 of 33 breaks caught, 0 unused.

| Date | Commit | Data | Result | Pass or fail |
|---|---|---|---|---|
| 2026-12-04 | 23f6ffc..45e60f8 | made-up examples in `examples/quote/` | 271 pass, 1 skipped; 33 of 33 breaks; scan clean; 0 unused (branch record, not rerun here) | pass (recorded) |
| 2026-12-07 | 3bf2a6a | made-up examples in `examples/quote/` | typecheck clean (2 s); `npm test` 277: 273 pass, 3 fail, 1 skipped (35 s); all 8 quote tests pass; 37 of 37 breaks caught (20 s); scan clean, 218 files; 0 of 36 files unused. Run through run-heavy.sh, nice 15, 1 worker | **fail** (rule item 2) |

The 3 failures of 2026-12-07 are not in the quote code. The branch's commit acd206f (12-06, owner: roadmaps stay private) removed `ROADMAP.md` and `TASKS.md`, and three repo-wide tests still read them: test 26 (README links to `ROADMAP.md`), test 76 (ticked tasks in `TASKS.md` have evidence) and test 183 (every link between the repo's pages resolves; a page links to `ROADMAP.md`). Each fails with "no such file". Rule items 1, 3, 4 and 5 hold.

## Real-model check (not run; needs the controller and Ajay's yes)

The quote's prices never come from a model. The one model call in the quote flow is `propose`: it reads the business's quote form and links each blank to a field of the priced quote. This check measures that call on the example quote form.

**Pass rule (written 2026-12-07, before any run):**
1. Every one of the 16 data blanks in `examples/quote/quote-form.docx` (customer, site address, job, quote number, quote date, valid until, the five line fields, subtotal, discount and its percent, tax and its percent, total) is linked to the field of the same meaning.
2. The acceptance (signature) line is not linked to any data.
3. After `confirm` and the fill, the filled quote holds the rate card's prices and `total 308.74`; no figure appears that is not in `rates.csv`, `job.json` or worked from them.
Any one miss is a fail and is listed here.

**Model:** `claude-opus-5-5` (FormFill's default). One request.

**Estimated cost:** under $0.03. Basis: the 52 earlier `propose` calls on record (`evals/runs/2026-11-22` and `2026-11-30`) used 793 to 1,407 input tokens and 116 to 738 output tokens; at $4 in and $20 out per million tokens, the largest of those is $0.0204. The quote form's own token count is not measured until the run.

**Command** (run by the controller, from this worktree, with the key in `.env`):

```bash
FORMFILL_PROPOSER=anthropic FORMFILL_DATA_DIR=/tmp/b16-quote-check sh -c 'npm run cli -- quote examples/quote/job.json --rates examples/quote/rates.csv --customers examples/quote/customers.csv --save /tmp/b16-quote-check/quote.json && npm run cli -- add examples/quote/quote-form.docx --name "Quote form" && npm run cli -- propose quote-form /tmp/b16-quote-check/quote.json'
```

The model's links and its tokens are written to the audit log in the data folder; `confirm` and the fill (`docs/QUOTE.md`, last two steps) are free and follow.
