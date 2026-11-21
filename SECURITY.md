# Security

## Reporting a problem

Please do not open a public issue for a security problem. Use GitHub's private "Report a vulnerability" on this repository's Security tab. Say what you found, how to reproduce it, and what it lets someone do.

## What you should know before running it

**The web screen has no sign-in.** It listens on `127.0.0.1` only, refuses requests whose Host or Origin is not this machine, and is meant for one person on their own computer. Do not put it on a network or behind a public address as it is. To offer FormFill to other people, use the library inside your own app, behind your own sign-in and access rules.

**Your records stay on your machine during a fill.** Filling makes no network call.

**What a model is sent.** Only when you ask for a map proposal with your own key: the form's name, each blank's label and the line of the form it stands on, and the field names of your records. Record values are not sent. If the wording of your form or your column names are themselves sensitive, use the stand-in proposer or link the blanks by hand.

**Your key.** It goes in `.env`, which is ignored by git. It is read in one place (`src/config.ts`) and is never written to a form, a report or a log.

**API sources.** `fromApi` calls the URL you give it, from your machine, with the headers you give it. It will call any URL, including ones inside your network, so never pass it a URL chosen by an untrusted person. The web screen does not expose it for that reason. A query string is left out of report lines and error messages, because keys are sometimes put there.

**Database sources.** `fromSqlite` opens the file read-only. `fromQuery` runs whatever function you pass; use an account with read-only rights.

**Uploaded Word files.** A `.docx` is a zip of XML. FormFill reads the XML as text and never runs anything inside it. Values are escaped before they are written into the file. A very large or hostile zip can still use a lot of memory: the web screen caps uploads at 25 MB, and you should set your own cap if you take files from strangers.

**Filled forms and reports contain your records.** They are written under `formfill-data/` (ignored by git). Treat that folder like the records themselves.

**No virus scanning** is done on anything.

## Supported versions

Only the latest release gets fixes.
