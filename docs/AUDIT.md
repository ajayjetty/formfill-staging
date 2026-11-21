# The record of what was done

Two questions come up about any filled form, sometimes months later: **who agreed it could be filled this way**, and **is this file the one that was made?** FormFill keeps what is needed to answer both.

## The log

Every store of forms has a log beside it (`formfill-data/log.jsonl`). It is only ever added to.

```bash
npm run cli -- log
```

| It records | For example |
|---|---|
| A form put on file, replaced or removed | `Ada  form.added  loan-agreement  (loan-agreement.docx, 9 blanks)` |
| A map changed | `Ada  map.changed  loan-agreement  (9 of 9 blanks linked; proposed by stand-in)` |
| A map confirmed | `Ben  map.confirmed  loan-agreement` |
| A form filled for a record | `Ben  form.filled  loan-agreement  (members.csv, row 3; nothing to check; file 3fa9...)` |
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
npm run cli -- verify filled.docx filled.report.json --form loan-agreement
```

It says whether the file is the one the report was made for, unchanged; whether it was filled from the form now on file; and whether the map has changed since. A file edited after filling no longer matches its report.

## What this is not

- Sign-in, roles and a two-person rule exist for the web screen only, and are basic: see `SECURITY.md`.
- Not a records system, and not evidence of who a person is.
- Not proof against someone who controls the machine.
