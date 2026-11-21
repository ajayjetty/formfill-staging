# Forms that are not in English

## What works in any language

Finding blanks does not read words. A line of underscores, a box, a name in braces, an empty table cell beside a label: these are found the same way whatever language the form is written in, and the value is written into the blank's own letters. A test fills forms in Spanish, French, German, Portuguese and Hindi.

A model that proposes the map reads the form in whatever language it is in. The person who confirms the map reads it in their own.

## What is English-leaning

- **The stand-in proposer** (no key) matches a blank's label against your field names by their words. It knows a short list of common form words in Spanish, French, German, Portuguese and Hindi (name, date of birth, address, city, phone, email, signature and a few more) and nothing else. It is for trying the tool, not for real use in those languages.
- **The never-fill rules for web forms** (passwords, card details, identity numbers) read English names and labels, plus each field's own type and browser hint. On a page in another language they will miss fields that are named only in that language. Read the plan.
- **The screen, the command and every report** are in English.
- **The date of the fill** can be written in another style (`--date-locale de-DE`), and so can formatted dates and money.

## Not yet done

- Right-to-left forms (Arabic, Hebrew) and forms in Chinese, Japanese or Korean have not been tested.
- PDF forms and flat PDFs take Western European letters only, because a built-in font is used.
- A value's own text is never translated.
