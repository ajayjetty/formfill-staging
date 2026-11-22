# The record of what was done

Two questions come up about any filled form, sometimes months later: **who agreed it could be filled this way**, and **is this file the one that was made?** FormFill keeps what is needed to answer both.

## The log

Every store of forms has a log beside it (`formfill-data/log.jsonl`). It is only ever added to.

To see it, put a form on file, confirm its map and fill it once (every command on this page is run by the test suite):

```bash
npm run cli -- add examples/forms/welcome-letter.docx --name "Welcome letter" --by Ada
```

```bash
npm run cli -- propose welcome-letter examples/records/members.csv --by Ada --proposer examples/word-matcher.ts
```

```bash
npm run cli -- confirm welcome-letter examples/records/members.csv --by Ben
```

```bash
npm run cli -- fill welcome-letter examples/records/members.csv --row 1 --out examples/out/audit --by Ben
```

```bash
npm run cli -- log
```

| It records | For example |
|---|---|
| A form put on file, replaced, removed (moved aside, never deleted) or brought back | `Ada  form.added  welcome-letter  (welcome-letter.docx, 7 blanks)` |
| A map changed, link by link, from what to what | `Ada  map.changed  welcome-letter  (b1: not linked -> today, b2: not linked -> record full_name, ...; 7 of 7 blanks linked; proposed by stand-in)` |
| A map confirmed | `Ben  map.confirmed  welcome-letter` |
| A form filled for a record | `Ben  form.filled  welcome-letter  (members.csv, row 2; nothing to check; file 3fa9...)` |
| A model asked for a proposal | `Ada  model.called  welcome-letter  (claude-opus-5-5; 812 tokens in, 240 out; 3100 ms)` (the figures here are made up to show the shape) |
| A filled form handed on | `Ben  form.handed  welcome-letter  (members.csv, row 2; emailed; approved by Ben; file 3fa9...)` |
| A plan made for a web form | `Ben  plan.made  contact-form  (people.json, item 1; nothing to check)` |

Each line also holds the form file's fingerprint and the map's at that moment. **It never holds a record's values**: it names the record ("members.csv, row 3"), not what was in it.

Who is acting is a name the caller gives: `--by "Ben"` on the command, the `FORMFILL_USER` setting, or your user name on the machine. With accounts on the web screen, the log holds the signed-in person's name; with none it writes "web screen". On the command the name is as trustworthy as whoever typed it.

## Has the log been changed?

Each line carries a fingerprint of the line before it. Change a line, add one in the middle or take one out, and the chain no longer joins up.

```bash
npm run cli -- log --verify
```

This finds a change made to the file afterwards. It does not stop someone with access to the machine from deleting the whole log, or from rewriting it end to end with a tool of their own. Keep a copy somewhere the people being recorded cannot write to if that matters to you. Nothing in FormFill itself rewrites the log, and the web server can read it but has no route that changes it.

## Is this file the one that was made?

Every report now carries three fingerprints: the form file it was filled from, the map and rules used, and the filled file itself.

```bash
npm run cli -- verify examples/out/audit/welcome-letter-row-2.docx examples/out/audit/welcome-letter-row-2.report.json --form welcome-letter
```

It says whether the file is the one the report was made for, unchanged; whether it was filled from the form now on file; and whether the map has changed since. A file edited after filling no longer matches its report.

## What this is not

- Sign-in, roles and a two-person rule exist for the web screen only, and are basic: see `SECURITY.md`.
- Not a records system, and not evidence of who a person is.
- Not proof against someone who controls the machine.
