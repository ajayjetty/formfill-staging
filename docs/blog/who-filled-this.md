# DRAFT, not published: Who filled this, and from what

*Draft post in the owner's voice. Lines in [square brackets] are for the owner. Every claim is true of the code today.*

---

Months after a form goes out, someone asks about it. Usually one of three questions.

**Why does it say that?** That one FormFill has answered from the start. Every filled form comes with a report: each blank, the value, and the row and column it came from.

**Who decided it could be filled this way?** And **is this the file that was actually made?** Those two are new.

## Who decided

FormFill now keeps a log beside your forms. It records who put a form on file, who changed its map, who said yes to it, and who filled it for which record. It never records what was in the record, only which one.

The log is only added to. Each line carries a fingerprint of the line before it, so if someone edits a line later, or takes one out, one command finds it.

I want to be straight about what that is worth. It catches a change made after the fact. It does not stop someone who controls the machine from deleting the whole file. If that matters to you, keep a copy somewhere else. I would rather say so than let "tamper-evident" do more work than it can.

## Is this the file

Every report now carries three fingerprints: the form it was filled from, the map that was used, and the filled file itself. One command checks a file against its report. Edit one letter of the file and it no longer matches.

[One sentence from the owner on why this matters to him.]

## More than one person

If you run FormFill for a team, you can now give people roles. One person sets up forms. Another says yes to the map. A third fills. There is a switch that stops the person who changed a map from being the one who approves it.

The sign-in is basic on purpose, and the docs list everything it does not do: no HTTPS, no single sign-on, no password reset. For anything bigger, the right move is still to use FormFill as a library inside an app that already has those.

[Link to the repository once it is public.]
