# How fast it is

Numbers from one real run, not a promise. Measured on 2026-11-21 on the laptop this was built on (a Mac, Node 22.20), which was running other work at the time. Run it on your own machine:

```bash
npm run measure
```

| What | Time in that run |
|---|---|
| Read a long Word form (9,000 paragraphs, about 200 pages, 900 blanks) and find its blanks | 664 ms |
| Fill all 900 blanks of that form | 1,730 ms |
| Parse a 10,000-row CSV with quoted cells | 12 ms |
| Fill a four-blank form for 1,000 records, in memory | 452 ms |
| Memory in use at the end of the whole run | 251 MB |

## Per task: the middle and the slow end

From the same command, run again on 2026-11-21 (Node 22.20, the same laptop, other work running). Each of the three example forms was read 200 times and filled 200 times, in memory, with no disk and no model.

| Task | Median | Slowest 1 in 20 took at least | Slowest of 200 |
|---|---|---|---|
| Welcome letter: read and find blanks | 0.3 ms | 0.4 ms | 0.8 ms |
| Welcome letter: fill one record | 0.5 ms | 0.7 ms | 0.9 ms |
| Loan agreement: read and find blanks | 0.4 ms | 0.4 ms | 0.8 ms |
| Loan agreement: fill one record | 0.5 ms | 0.8 ms | 1.2 ms |
| Membership application: read and find blanks | 0.4 ms | 0.5 ms | 0.6 ms |
| Membership application: fill one record | 0.6 ms | 0.9 ms | 1.2 ms |

These are one-page forms built by this project's code. A form saved by Word carries more markup and will be slower; that has not been measured.

## A real model proposing a map

One paid run on 2026-11-22 with `claude-opus-5-5`: eight small made-up forms, one request each (`evals/runs/2026-11-22-claude-opus-5-5.json`).

| Measure | Result |
|---|---|
| Time per request, median of 8 | 4.2 seconds |
| Slowest request | 6.0 seconds |
| Tokens in all | 8,180 in, 2,103 out |
| Tokens per form, on average | about 1,023 in, 263 out |

No cost in money is given, because no price is on file. Multiply the tokens by your own rate, or set the two price settings and run `formfill calls`. Eight requests in one run is a small sample.

## What these do and do not say

- Reading and filling are plain code with no model call, so the time is the file work alone.
- The long form was built by the test's own code. A long form saved by Word has more markup per paragraph and will be slower; that has not been measured.
- Writing files to disk, making PDFs, and PDF forms are not in these numbers. A PDF conversion by LibreOffice takes far longer than a fill.
- A CSV file is read a piece at a time; a 400,000-row file was read one record at a time holding under 15 MB (`tests/records.test.ts`, 2026-12-04). Its speed was not measured.
- One run on one machine is one data point.
