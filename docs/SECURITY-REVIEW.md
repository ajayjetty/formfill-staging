# Security review, 2026-12-04

**A self-review: nobody outside the project has reviewed FormFill.** It was done by the session that builds it, by reading the code and attacking it: changes made at the same moment, files built to hang it, and the server with its accounts taken away. Each fault below was seen to happen before it was fixed, unless it says "read in the code".

## Found and fixed

| Severity | What could happen | Now | Proof |
|---|---|---|---|
| High | Two people saving one form at the same moment both succeeded, and one person's change was lost without a word | Changes take turns; the second save is refused in words | `tests/hardening.test.ts`: "two people saving one form" |
| High | Two forms of one name added at the same moment: the second wrote over the first | Both are kept, each with its own id | same test |
| High | A hand-off asked for twice at the same moment sent the file twice | It goes once | "a file sent twice at the same moment" |
| High | A small Word file or web page with its closing tags missing could hold the server for minutes or hours | A damaged Word file is refused; pages are read in one pass | "files and pages built to hold the reader" |
| High | With the last account removed while the server ran, a server other machines could reach was open to all of them (read in the code) | It then answers nobody | "a server other machines can reach" |
| Medium | LibreOffice used a settings folder with a known name in the shared temp folder, where another user of the machine could have put macros first (read in the code) | A new folder for each run of the program | none: the folder's name is made by the system |
| Low | An address that cannot be decoded, or a server set to listen on an IPv6 address, gave "something went wrong" | Refused in words; any address works | "a server other machines can reach" |

## Known and left

| What | Why |
|---|---|
| The command and the server changing one form at the same moment can still lose a change | Turns are taken inside one program. Make changes in one place at a time |
| Someone who can write to the log file can cut lines off its end unseen | The check finds a changed or missing line in the middle. Keep a copy of the log elsewhere |
| No HTTPS, no encryption at rest, no limit on how often a form is filled | See `SECURITY.md`: use your own HTTPS, or the library inside your own app |
| A reply to a person's typed value can start with "=", which Excel reads as a formula when saved back to a CSV | It is the person's own value in their own file |
| The PDF library (pdf-lib) was last released in 2022 | No known fault in what FormFill uses; watched |

## What was read

Sign-in, roles and keys; every server route; the store and the log; the readers of Word files, PDFs, web pages, CSV and Excel; hand-offs; the webhook; PDF conversion. Not reviewed: the code of the libraries FormFill uses.
