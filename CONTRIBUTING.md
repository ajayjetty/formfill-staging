# Contributing

Thank you for looking. FormFill is small on purpose, and the aim is to keep it that way.

## Getting set up

```bash
sh setup.sh
```

```bash
npm test
```

The tests need no key and no network. Please keep it so: a test that needs a live model key or an outside service will not be merged.

## What makes a good change

- **A form that fails.** The most useful thing you can send is a Word form FormFill reads or fills wrongly, with a test that shows it. Make the form up, or strip it of every real name, address and number first. Never send a real person's or a real organisation's document.
- **A new record source.** One function that returns a `RecordSet` and says where each record sits.
- **A fix for something in `KNOWN_ISSUES.md`.** Update that file in the same change.

Somewhere to start: [docs/GOOD-FIRST-ISSUES.md](docs/GOOD-FIRST-ISSUES.md). Every name the library exports: [docs/LIBRARY.md](docs/LIBRARY.md).

## Rules of the code

- **Blanks are found by how they are printed, never by reading their words.** No word lists that guess what a blank means. Meaning comes from the map a person confirmed.
- **Filling never calls a model.** The only model call is the proposal of a map.
- **A blank with no value stays on the page.** Never fill with an empty string or a guess.
- **The report only says what is known.** It never says a form has no blanks left, only what was found and what happened to each.
- **Leave everything else in the file alone.** A paragraph with no blank in it comes back byte for byte.
- **No real data anywhere.** Examples use made-up names, `example.com` addresses and `555-01xx` phone numbers.

## Before you open a pull request

```bash
npm run typecheck
```

```bash
npm test
```

```bash
npm run scan
```

The scan looks for secrets, private details and a few banned patterns in tracked files. It must come back clean.

## Licence

By contributing you agree that your work is released under the MIT licence of this repository.

## Security problems and conduct

Do not open a public issue for a security problem: see [SECURITY.md](SECURITY.md). Everyone here keeps to the [Code of Conduct](CODE_OF_CONDUCT.md).

## Maintainer

Ajay, hello@openjetty.ai.
