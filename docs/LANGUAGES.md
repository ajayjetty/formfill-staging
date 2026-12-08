# Forms that are not in English

## What works in any language

Finding blanks does not read words. A line of underscores, a box, a name in braces, an empty table cell beside a label: these are found the same way whatever language the form is written in, and the value is written into the blank's own letters. Tests fill forms in Spanish, French, German, Portuguese, Hindi, Arabic, Hebrew, Japanese, Chinese and Korean.

A model that proposes the map reads the form in whatever language it is in. The person who confirms the map reads it in their own.

## What is English-leaning

- **The stand-in proposer** (no key) matches a blank's label against your field names by their words. It knows a short list of common form words in Spanish, French, German, Portuguese and Hindi (name, date of birth, address, city, phone, email, signature and a few more) and nothing else. It is for trying the tool, not for real use in those languages.
- **The never-fill rules for web forms** (passwords, card details, identity numbers) read English names and labels, plus each field's own type and browser hint. On a page in another language they will miss fields that are named only in that language. Read the plan.
- **The web screen** is in English and Spanish: pick at the top right, or it follows the browser. The words are in `web/strings.json`; to add a language, copy a block there and translate it. The Spanish has not been read by a native speaker.
- **The command, every report and the server's own messages** are in English, on the Spanish screen too.
- **The date of the fill** can be written in another style (`--date-locale de-DE`), and so can formatted dates and money.

## Not yet done

- **Right-to-left forms** are tested on made-up markup: the value goes into the blank's own run, so it keeps that run's direction. No Arabic or Hebrew form saved by Word has been tried.
- **Chinese, Japanese and Korean:** wide underscores (＿＿＿), wide boxes (［　］) and wide brackets (（　　）) are read as blanks. No form saved by a local edition of Word has been tried. A unit the form prints after the blank (円, 元) is not taken off a value that already has it, as "months" is in English.
- **Fonts:** FormFill names no font for a value; Word uses the blank's own, and swaps in another when that one lacks the letters. A PDF made from the file needs a font with those letters on the machine that makes it.
- PDF forms and flat PDFs take Western European letters only, because a built-in font is used.
- A value's own text is never translated.
