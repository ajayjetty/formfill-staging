# How blanks are found

FormFill finds a blank by **how the form prints it**, never by reading what the words mean. No model is involved. This page lists every style it knows, with an example of each. Every row of every table below is run as a test (`tests/docs.test.ts`), so this page cannot drift from the code.

## Styles that are found

| A line of the form | Blanks found on it |
|---|---|
| `Name: ________` | `________` |
| `Name: ___` | `___` |
| `Tick here [ ] to agree` | `[ ]` |
| `Reference [          ]` | `[          ]` |
| `Initials (     ) here` | `(     )` |
| `Made on <date> at <place of signing>` | `<date>`, `<place of signing>` |
| `City: <<city>>` | `<<city>>` |
| `Dear {first_name},` | `{first_name}` |
| `Dear {{first_name}},` | `{{first_name}}` |
| `From ____ to ____ inclusive` | `____`, `____` |
| `Fee of $______ per month` | `______` |
| `______________ (signature)` | `______________` |

Also found: **an empty table cell straight after a cell with text** in the same row. The label cell names it.

Also found, by the name the form's author gave in Word: **content controls** (plain and rich text), **text form fields**, and **mail-merge fields**. A content control named "Client name" is the blank `{Client name}`.

## What is deliberately not a blank

| A line of the form | Blanks found on it |
|---|---|
| `The Library ("the Lender") agrees` | none |
| `See note (2) and item [a]` | none |
| `Use: ` | none |
| `Name: __` | none |
| `Total - see over - page 2` | none |
| `a_b_c and snake_case_name` | none |
| `Price is < 10 and > 5` | none |
| `(Start Date)` | none |
| `Initials ( ) here` | none |

Two underscores are not enough (three or more are). Round brackets need three or more spaces inside. A bare label with nothing after it, and a name in round brackets, are not found: retype them as a line of underscores or a `{name}`.

## How each blank gets its name

The name you see when you confirm the map comes from the form itself, in this order:

1. The blank's own name, when it has one: `{first_name}` is "first name".
2. A caption printed straight after it: `______ (phone)` is "(phone)", led by the words that open its line.
3. The words between the blank before it and itself: in `From ____ to ____`, the second is "to".
4. The words to its left on the line, or the line above it.

## Where blanks are looked for

The body of the document, its headers and footers, and its footnotes and endnotes. Not in text boxes, shapes or comments yet (see `KNOWN_ISSUES.md`).

## One blank, one place

Each blank is a single place. The same placeholder printed in two places is two blanks, each linked on its own. The exception is a header or footer printed on several pages: the same blank there is one blank.

Two blanks that cannot be told apart by the words around them (the same label on two lines, nothing else different) are reported, and the map cannot be confirmed until the form is changed.
