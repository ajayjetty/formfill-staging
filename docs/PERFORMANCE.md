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

## What these do and do not say

- Reading and filling are plain code with no model call, so the time is the file work alone.
- The long form was built by the test's own code. A long form saved by Word has more markup per paragraph and will be slower; that has not been measured.
- Writing files to disk, making PDFs, and PDF forms are not in these numbers. A PDF conversion by LibreOffice takes far longer than a fill.
- A CSV is read whole into memory. At these sizes that costs little; a file of millions of rows has not been tried.
- One run on one machine is one data point.
