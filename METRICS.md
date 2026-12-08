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

## Real-model check: result (2026-12-07, run by the controller)

| Item | Measured |
|---|---|
| Model | `claude-opus-5-5`, 1 request (log.jsonl: request 014921b9-2f67-4c20-bdbb-8961614f73e8) |
| Tokens | 1,392 in, 509 out, 6.25 s (from the run's own log) |
| Cost | $0.0157 (1,392 x $4 + 509 x $20 per million tokens); estimate was under $0.03 |
| Rule item 1: data blanks linked | 17 of 17. The 12 single blanks (quote number, quote date, customer, site address, job, subtotal, discount percent, discount, tax percent, tax, total, valid until) each linked to the field of the same name; the 5 line fields (description, quantity, unit, price, amount) are one repeating row over `lines`. The rule text said "16" but its own list names 17; all 17 are linked |
| Rule item 2: acceptance line | left for signing, no data linked |
| Rule item 3: filled quote | map confirmed and filled with no model call (on a copy of the run's data folder). Every price is the rate card's (45.00, 65.00, 89.50, 12.75, 30.00), every quantity the job's, every amount the product; subtotal $287.50, discount (0%) $0.00, tax (8.25%) $21.24 on the taxable $257.50, total $308.74. No figure that is not in `rates.csv`, `job.json` or worked from them |
| Verdict | **pass** |

The model also wrote 4 notes for the person confirming (quote date against today, stored amounts against the lines, valid until against valid days, signature left blank). Notes are advice only; they change nothing filled.

**Found during the check, not part of its rule:** the quote's date is the UTC day (`src/quote.ts:112`). The run was made on 2026-12-07 at 17:42 Pacific and the filled quote says "December 8, 2026", valid until "January 7, 2027". Any quote made in the US after 16:00 Pacific (19:00 Eastern) carries the next day's date and a validity a day too long.

**Fixed 2026-12-07** (controller's yes): the date is the business's own calendar day (the machine's time zone, `TZ`). Test written first and seen to fail, then passing after the fix: "a quote is dated by the business's local day" (17:42 on 7 December in Los Angeles gives December 7, valid until January 6, 2027; 05:00 on 8 December in Tokyo gives December 8). After the fix: typecheck clean; quote tests 9 of 9; `npm test` 278: 274 pass, 3 fail (the same 3 repo-wide failures, with the FormFill lane), 1 skipped; 37 of 37 breaks caught; scan clean; 0 unused. No paid re-run: the model call does not touch the date.

## Real-model check: plan (written before the run)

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
