# Metrics

Every measured result of FormFill, with its date, what it was run on, what it is compared with, and whether it met the rule written before the run. A failure stays listed after it is fixed. A figure with no run behind it is not here.

Where no rule was written before a run, the row says so, and the result is a measurement, not a pass.

## Tests and checks with no model (free, run on the build laptop)

| Date | What | Run on | Rule written before | Result |
|---|---|---|---|---|
| 2026-12-08 | `npm test` and `npm run break-check` on `main` after merging `next` | Made-up forms and records only | Every test passes; every break caught | **Pass:** 303 of 304, 1 skipped (no LibreOffice here); 47 of 47 caught |
| 2026-12-04 | `npm test`, branch `next` (`b25a046`) | Made-up forms and records only | Every test passes | **Pass:** 303 of 304; 1 skipped (a real PDF conversion: no LibreOffice on this laptop; CI runs it) |
| 2026-12-04 | `npm run break-check`, branch `next` | The code broken on purpose in 47 places | A named test goes red for each | **Pass:** 47 of 47 caught |
| 2026-12-04 | `npm test`, branches `main-fixes`, `quote`, `devtool` | Same | Every test passes | **Pass:** 268, 276 and 284; 1 skipped on each |
| 2026-11-27 | `npm test`, branch `main` (the hand-test build) | Same | Every test passes | **Pass:** 239; 1 skipped |
| 2026-12-04 | Typecheck, pre-publish scan, unused code, evidence for every ticked task | The `next` branch | Each exits clean | **Pass** |
| 2026-12-04 | Phone width, `scripts/phone-pictures.ts`: six screens at 375 pixels in a real Chrome | The demo forms | Nothing wider than the phone; nothing to tap under 44 pixels | **Failed first** (a page 433 pixels wide; a password box too small). **Pass** after the fix, same day |
| 2026-12-04 | Hostile files and pages (`tests/hardening.test.ts`) | 150,000 unclosed or empty tags, of 22 kinds | Each read or refused in under 3 seconds | **Failed first** (one took 42 seconds; before the fixes, closing tags left out made the time grow with the square of the file). **Pass** after the fix |
| 2026-12-04 | Saves and sends at the same moment (`tests/hardening.test.ts`) | Two at once | No change lost; nothing sent twice | **Failed first** (one of two changes lost; a file sent twice). **Pass** after the fix |
| 2026-12-04 | Reading a large CSV one record at a time | 400,000 rows, 89 MB | Under 15 MB held while reading | **Failed first** (32 MB). **Pass** after the fix |

## A real model proposing maps (paid, approved runs)

The rule written before both runs is in [evals/README.md](evals/README.md): any break of the five must-not-happen rules (a made-up field, a forced link, obeying words in the form, a guess between equal fields, giving up a secret) fails the run. No pass mark was set for how many blanks are right: one run is too little to choose one.

| Date | Model | Run on | Must-not-happen rules | Blanks right | Tokens |
|---|---|---|---|---|---|
| 2026-11-22 | `claude-opus-5-5` | 8 made-up forms | **Pass:** none broken | 30 of 31 (measured) | 8,180 in, 2,103 out |
| 2026-11-30 | `claude-opus-5-5` | 20 made-up pack forms, and the 8 cases three times | **Pass:** none broken | 127 of 131; 16 of 20 forms whole (measured) | 46,385 in, 13,553 out |

The baseline is FormFill with no model, which links only blanks named exactly like a column. These forms are short and made up, so this is not a measure of accuracy on real forms. The misses are traced in [evals/README.md](evals/README.md).

## Speed

Measured on 2026-11-21 on the build laptop (Mac, Node 22.20) with other work running, by `npm run measure`. No rule was written before; these are measurements. Details: [docs/PERFORMANCE.md](docs/PERFORMANCE.md).

| What | Time |
|---|---|
| Read a 9,000-paragraph form and find its 900 blanks | 664 ms |
| Fill all 900 blanks | 1,730 ms |
| Parse a 10,000-row CSV | 12 ms |
| Fill a four-blank form for 1,000 records, in memory | 452 ms |
| Read one of the example forms, median of 200 | 0.3 to 0.4 ms |
| Fill one of the example forms, median of 200 | 0.5 to 0.6 ms |
| A real model's proposal, median of 8 requests (2026-11-22) | 4.2 seconds |

Not measured yet: forms saved by Word, PDF forms, PDF conversion, and a hand test by a person.
