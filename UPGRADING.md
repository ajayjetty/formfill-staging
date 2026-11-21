# Upgrading

**There is no release to upgrade from yet.** This page says what the rule is and what is tested, so that the first upgrade is not the first time anyone thinks about it.

## What you have to keep

Everything FormFill holds is in one data folder (`FORMFILL_DATA_DIR`, by default `formfill-data`): your forms as uploaded, their maps, the filled files, the log, and the accounts and keys as hashes. It is plain files. Your records are not in it; they stay where they are.

## The rule

A new version reads what an older version wrote. A change to the stored format only adds; it does not rename or remove. If a change ever cannot keep to that, the version that makes it carries a step that brings old data forward, and this page names it.

What holds the rule today: a data folder saved on 2026-11-21 is kept in the tests, frozen (`tests/fixtures/data-2026-11-21`). Every run of the tests reads it, checks its log is whole, and fills a form from it. A change that cannot read it fails the tests.

A stored form that is not in a shape this version can read is refused in words and left untouched. It is never guessed at.

## Steps

1. Stop the web server, if you run it.
2. Copy the whole data folder somewhere safe. That copy is your way back.
3. Install the new version.
4. Check the log is whole:

```bash
FORMFILL_DATA_DIR=formfill-data npx formfill log --verify
```

5. List your forms and open one:

```bash
FORMFILL_DATA_DIR=formfill-data npx formfill forms
```

6. Start the server again.

## Going back

Install the version you had, and put the copy of the data folder from step 2 in place of the current one. Each release's entry in `CHANGELOG.md` names the version to go back to.

## Not tested

Steps 4 and 5 are run against the frozen folder above in the tests (`tests/quality.test.ts`). Nobody has upgraded a real installation, because there is none.
