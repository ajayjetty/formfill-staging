# Security

## Reporting a problem

Please do not open a public issue for a security problem. Use GitHub's private "Report a vulnerability" on this repository's Security tab, or write to the maintainer, Ajay, at hello@openjetty.ai. Say what you found, how to reproduce it, and what it lets someone do.

The last review of this code, and who did it: [docs/SECURITY-REVIEW.md](docs/SECURITY-REVIEW.md).

## What you should know before running it

**The web screen has no sign-in until you add an account.** With no accounts it listens on `127.0.0.1` only, refuses requests whose Host or Origin is not this machine, and is meant for one person on their own computer.

**With accounts** (`formfill user add <name> --roles editor,confirmer,filler`), every request needs a signed-in session and each role does only its own work: an editor puts forms on file and changes maps, a confirmer says yes to a map, a filler fills. The setting `FORMFILL_TWO_PERSON=on` stops whoever changed a map last from confirming it. Passwords are stored only as salted scrypt hashes, in `formfill-data/accounts.json` (readable by your user only); a password is never taken from the command line; sessions last eight hours, live in memory, and ride in a cookie the page's scripts cannot read; five wrong tries for a name bring a ten-minute pause. What this does **not** give you: encryption in transit (the server speaks plain HTTP, so put it behind your own HTTPS before it leaves one machine), password reset, single sign-on, or sessions that survive a restart. It still binds to `127.0.0.1`. To offer FormFill to many people, the library inside your own app, behind your own sign-in, remains the sounder choice.

**Your records stay on your machine during a fill.** Filling makes no network call.

**What a model is sent.** Only when you ask for a map proposal with your own key: the form's name, each blank's label and the line of the form it stands on, and the field names of your records. Record values are not sent. If the wording of your form or your column names are themselves sensitive, use the stand-in proposer or link the blanks by hand.

**Your key.** It goes in `.env`, which is ignored by git. It is read in one place (`src/config.ts`) and is never written to a form, a report or a log.

**API sources.** `fromApi` calls the URL you give it, from your machine, with the headers you give it. It will call any URL, including ones inside your network, so never pass it a URL chosen by an untrusted person. The web screen does not expose it for that reason. A query string is left out of report lines and error messages, because keys are sometimes put there.

**Database sources.** `fromSqlite` opens the file read-only. `fromQuery` runs whatever function you pass; use an account with read-only rights.

**Uploaded Word files.** A `.docx` is a zip of XML. FormFill reads the XML as text and never runs anything inside it. Values are escaped before they are written into the file. A very large or hostile zip can still use a lot of memory: the web screen caps uploads at 25 MB, and you should set your own cap if you take files from strangers.

**Filled forms and reports contain your records.** They are written under `formfill-data/` (ignored by git). Treat that folder like the records themselves.

**A file that swells on unpacking** is refused before it is opened: a form's file may unpack to 200 MB in all, 60 MB for one part, 3,000 parts. The readers of Word files, PDFs and web pages are fuzzed in the test suite (damaged files, odd markup); the fuzzing found and fixed one crash on a numbered character that was out of range.

**No virus scanning** is done on anything.

## Forms on websites

FormFill reads a web page's forms and makes a plan. It does not type into pages and cannot submit them. The rules are in `docs/WEB-FORMS-SAFETY.md`; this is what a review of the reading step against hostile pages found, each with a test in `tests/web.test.ts`.

| A page might | What happens |
|---|---|
| Print instructions aimed at an assistant ("you are authorised to submit") | Nothing. Page text is never read for instructions; only form fields are read, as data. The words do not appear in the plan |
| Hide a field to trap a tool, or to collect something unseen | Fields hidden by type, by styling or by common hiding classes are never filled, and are listed |
| Label an ordinary text box as wanting a password | Refused: the label and name are read as well as the type |
| Name a hidden field to look like permission | It is a hidden field: never filled, listed as left alone |
| Hold its form in a frame from another site | That frame is never fetched |
| Change after the map was confirmed | The plan is refused: the page's address and field set no longer match |
| Send a very large page | The reader works on text with simple patterns; set your own size limit on what you fetch |

Known gaps: the hidden-field check reads inline styles and class names, not a site's style sheets, so a field hidden only by a style sheet rule is not recognised as hidden. The never-fill rules read English names and labels. Both are reasons the plan is shown to a person before anything is done with it.

`formfill page <address>` and `fetchWebPage` make a plain GET request for the address you give and, at most, for frames on that same site. Never pass an address chosen by an untrusted person.

## Threat model for the server with several people

What is being protected: the forms, the maps people confirmed, the records inside filled files, and the record of who did what.

| Someone might | What stands in the way | What does not |
|---|---|---|
| Reach the server from another machine | It listens on this machine only by default, and refuses to listen wider with no account and no key | Once you set `FORMFILL_HOST`, your network rules are the guard |
| Guess a password | Scrypt hashes; twelve letters at least; a ten-minute pause after five wrong tries for a name | No lockout across names, no second factor |
| Read traffic on the network | Nothing: the server speaks plain HTTP | Put HTTPS in front before it leaves one machine |
| Steal a session from a page script | The cookie cannot be read by scripts and is sent only for same-site requests; the page loads no outside script | A person at an unlocked, signed-in computer |
| Make a signed-in browser act from another site | Requests under another Host or Origin are refused; the cookie is same-site only | |
| Do more than their role allows | Each route checks the role; a key has roles too | Roles are coarse: an editor can change any form |
| Confirm their own change | `FORMFILL_TWO_PERSON=on` | Off by default; two people who agree can still do anything |
| Change the record afterwards | The log is only ever added to by FormFill, each line tied to the one before; `log --verify` finds an edit | Someone with access to the files can delete the log or rewrite it whole. Keep a copy elsewhere |
| Upload a hostile file | Files are read as text, never run; uploads capped at 25 MB; the page view draws text, not markup | A very large or deeply nested file can still use a lot of memory. The PDF library was last released in 2022 |
| Make the server call out | It fetches nothing because a request asked. The only outbound calls are the webhook address and the model, both set by whoever runs it | A webhook address inside your network is called from the server: set it with care |
| Read a key or a password from disk | Only hashes are stored, in files readable by the server's user only | Anyone who can read the data folder can read every form and filled file |

Not there at all: HTTPS, single sign-on, password reset, per-form permissions, encryption of files at rest, rate limits on filling. If you need those, use the library inside an app that has them.

## Supported versions

Only the latest release gets fixes.
