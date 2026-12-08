# BUILD-STATUS: build 18, the form filler toolkit

Updated: 2026-12-05. Branch `build/b18-formfill-kit`, cut from FormFill `devtool` at `6e9d3a4`. Private repo `ajayjetty/formfill-staging`. Nothing is published.

## What it does

FormFill cut out for developers to build on. A program hands FormFill a form and the facts, and gets the filled form back, or a refusal with a stable code it can act on.

- TypeScript library: `inspect` (what blanks a form has), `fillWith` (fill one form), `fillMany` (fill one form for many records). Refusals are `FormFillError` with stable codes. Code: `src/tool.ts`.
- Any language: `formfill json` reads one JSON request on standard input and answers in JSON. Actions: `inspect`, `fill`, `fill_many`. Code: `src/cli.ts`.
- Examples: `examples/dev/fill.ts` (TypeScript) and `examples/dev/fill.py` (Python through the JSON command; the tests run it).
- Docs: `docs/DEVELOPERS.md`, `docs/LIBRARY.md`.

What it does not do: it calls no model on its own in these paths, it is not on npm, and it sends nothing anywhere.

## Where it stands

| Part | State |
|---|---|
| Built | Yes, on `devtool` (commits `d733687`, `0335991`) |
| Clean-install test (2026-12-07) | PASS: packed, installed offline into an empty folder, 3 examples run from the installed package. See METRICS.md |
| Free suite rerun (2026-12-07) | 281 pass, 3 fail, 1 skipped. The 3 are links to the removed ROADMAP.md and TASKS.md, not the toolkit. See METRICS.md |
| AI or real-data test | Not run for the toolkit. Free tests only. |
| Hand test | Not run |
| Open or closed | Open |

## Tests on record (copied from the `devtool` STATUS, laptop, 2026-12-04; not rerun on this branch yet)

| Check | Result |
|---|---|
| `npm run typecheck` | clean |
| `npm test` | 279 pass, 1 skipped (PDF output, needs LibreOffice) |
| `sh scripts/scan.sh` | clean |
| `npm run break-check` | 36 of 36 deliberate breaks caught |
| `npm run check:unused` | 0 unused |
| JSON protocol fuzz test | 400 malformed requests, each gets a coded answer |
| `scripts/pack-check.sh` | not run: it installs from the network |

How to run them: see `tests/` and `package.json` scripts; every run goes through `run-heavy.sh` (BUILD-RULES rule 2).

## What is next (later turns)

1. Developer docs pass: one page from install to first filled form, every refusal code listed.
2. More examples (a plain shell call of `formfill json`, a batch with `fill_many`).
3. A clean install test: pack the library and install it into an empty folder, offline, through `run-heavy.sh`.
4. Rerun the free checks on this branch and record them here and in METRICS.

## What only Ajay decides

- Publishing the toolkit as an npm package, or making the repo public.
- Any paid real-model test (none is proposed now).
- Whether the product lane merges this branch into `devtool` or `main`.
