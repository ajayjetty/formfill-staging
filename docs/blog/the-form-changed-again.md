# DRAFT, not published: The form changed again this year

*Draft post in the owner's voice. Lines in [square brackets] are for the owner. Every claim is true of the code today.*

---

Some forms come out new every year. The layout moves a little, a line is added, a box is renamed. Whoever automated last year's version finds out when the output looks wrong, usually after a few have gone out.

[One sentence from the owner on a form that changed under him.]

FormFill treats a changed form as what it is: a different file that nobody has agreed to yet.

## It notices

When you confirm a map, FormFill keeps a fingerprint of the exact file you confirmed it on. Hand it a file that differs by one letter and it refuses to fill. There is no setting to turn that off.

## It does not make you start again

Refusing is the safe half. The useful half is this command:

```bash
npm run cli -- replace certificate certificate-2027.pdf
```

It reads the new version and carries over every link whose blank is still there under the same name. It tells you what it carried, what is new and needs you, and what has gone. Then it asks for your yes again, because it is a new form.

The rule for carrying a link over is deliberately narrow. Exactly one blank in the old version and exactly one in the new must have that name. If two lines are both called "Date", it will not guess which is which.

## Also new: PDFs you cannot click into

Many of those yearly forms are flat PDFs: lines printed on a page, no fields. FormFill now finds lines of underscores, dotted lines and tick boxes on such pages and writes onto them, in the size of the words beside them.

What it does not do yet: lines drawn as graphics, and scans. It tells you which of those it is looking at.

[Link to the repository once it is public.]
