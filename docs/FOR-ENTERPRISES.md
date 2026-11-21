# For enterprises

The question a risk or compliance reviewer asks of any document automation is the same: **where did this value come from, and who agreed the form could be filled this way?** FormFill is built around that question.

## A batch from a database, with a page to sign off

[examples/for-enterprises.ts](../examples/for-enterprises.ts) reads a table (read-only), fills an agreement for every row, and prints one line per record: ready or held, which clauses went in, and what needs a look. It is run by the test suite.

```bash
npx tsx examples/for-enterprises.ts
```

In that run two of three records are ready. The third is held because the rule for a safety clause could not be decided from an empty field: the clause is kept in, flagged, and the document is marked not ready. An empty field is never read as a no.

## What you can rely on today

- **Deterministic fills.** After a map is confirmed, the same form, map and record give the same document. No model is called.
- **A yes before any fill.** A map cannot be confirmed with an unlinked blank, and any change to a link or a rule clears the yes.
- **A changed form is refused.** A fill checks the form file against the one the map was confirmed on.
- **A report with every document.** Each blank, the value, and the source down to the row and field. Problems are listed first.
- **Clauses by written rule.** The rule's own words are printed as the reason.
- **Records stay put.** A fill makes no network call. A map proposal, if you use a model for it, sends the form's lines and your column names, never row values.
- **Runs on your own machines.** MIT licence, one runtime dependency for Word files.

## What is not there yet (and is on the roadmap)

- Single sign-on, HTTPS and password reset. The web screen has basic local accounts with roles and a two-person rule (see `SECURITY.md`). There is an append-only log of who added, confirmed and filled what, and a check that a filled file matches its report (see [AUDIT.md](AUDIT.md)), but the name in the log is whatever the caller gives.
- PDF forms (February and March 2027) and website forms (April and May 2027).
- E-signature hand-off (August 2027).
- No certification of any kind. FormFill is not a records system and does not by itself meet a rule such as the electronic I-9 requirements; see `docs/STATE-OF-THE-ART.md` for what those rules ask.

## Where it fits

| Area | Example | What to check first |
|---|---|---|
| HR | Offer letters and contracts from the new-starter record | Who may confirm a map; where filled files are kept |
| Customer service | Approved reply letters from a case | That the letter form is the approved one (the file hash) |
| Finance and insurance | Applications and certificates that change every year | The yearly form change: a new file needs a new yes |
| Legal | Engagement letters and notices with optional clauses | That each clause rule is written by the person who owns it |
| Healthcare administration | Referral and consent forms from a patient list | Your own data rules; FormFill has no healthcare certification |

Read [SECURITY.md](../SECURITY.md) before a pilot. The bundled web screen has no sign-in and is for one person on one machine.
