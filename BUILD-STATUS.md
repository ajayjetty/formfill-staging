# Build 16: quote (status 2026-12-05)

Worktree `OpenJetty-work/builds/b16-quote`, branch `build/b16-quote`, cut from FormFill `quote` at 45e60f8. Repo `formfill-staging` (private). No code changed in this lane yet.

## What it does

Writes a priced quote from the business's own rate card and customer records, then fills the business's own quote form with it.
Each line is quantity times the rate on file; discount and tax are the job's own percentages; sums are plain code in whole cents.
Every price names the rate card row it came from. No model sets a price.

Anything that cannot be priced stops the quote and is said: a code with no rate, a price that is not an amount, a quantity that
is not a number above zero, two rates for one code, a second currency, or a job whose customer details disagree with the records.

Code: `src/quote.ts`, command `formfill quote`, library `priceQuote` and `quoteRecord`. Guide: `docs/QUOTE.md`. Made-up example: `examples/quote/`.

What it does not do: choose which codes a job needs (the business does), track rate changes after a quote is made, mix currencies or tax rates in one quote.

## Status

| Item | State |
|---|---|
| Built | Yes (e79c065 on 12-03, customer from records and validity date in 23f6ffc on 12-04) |
| Free checks | Recorded 12-04 on the `quote` branch, not rerun in this lane: typecheck clean; `npm test` 271 pass, 1 skipped; scan clean; break-check 33 of 33 caught (2 are quote breaks); 0 unused |
| Quote tests | `tests/quote.test.ts`, 8 tests, including a property test over 300 made-up rate cards and jobs that no figure is made up, and a test that runs every command in `docs/QUOTE.md` |
| AI or real-data test | None. The pricing uses no model. A real-data test needs a business's real rate card and quote form |
| Hand test | Not done |
| Merged | No. `quote` is not merged into FormFill `main` |
| Pass rules | Written 2026-12-07 in `METRICS.md`, before any run: one for the free checks, one for the real-model check |
| Real-model check (12-07) | Pass by its written rule: `claude-opus-5-5`, 1 request, $0.0157; 17 of 17 data blanks linked, signature line left for signing, filled quote total $308.74 with every figure from the rate card or job. Details in `METRICS.md` |
| Date defect (found 12-07) | The quote's date is the UTC day (`src/quote.ts:112`): made at 17:42 Pacific on 12-07, it was dated December 8. Fixed 12-07: the business's own calendar day, with a test (quote tests now 9 of 9) |
| Free-check rerun (12-07, 3bf2a6a) | Fail by the written rule: 273 pass, 3 fail, 1 skipped. All 8 quote tests pass; typecheck clean; 37 of 37 breaks; scan clean; 0 unused. The 3 failures are repo-wide tests that still read `ROADMAP.md` and `TASKS.md`, removed by acd206f on 12-06 |
| Open | The 3 repo-wide failures are with the FormFill lane (controller, 12-07). Packages are linked from the FormFill checkout (same lock file) |

## How to run the tests

```bash
npm install && npm run typecheck && npm test -- tests/quote.test.ts && npm run break-check
```

## Next

1. Rerun the free checks here (through run-heavy.sh) and record the counts in this file.
2. Hand test: price and fill the example quote end to end, following `docs/QUOTE.md`.
3. Optional later version: a model suggests the codes for a job; it would still never set a price. Any paid run goes to the orchestrator with its cost first.

## Only Ajay decides

- Merging `quote` into FormFill `main` and any release.
- Testing on a real business's rate card and quote form.
- Any paid model run.
