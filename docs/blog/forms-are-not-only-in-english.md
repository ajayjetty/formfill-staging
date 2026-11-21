# DRAFT, not published: Forms are not only in English

*Draft post in the owner's voice. Lines in [square brackets] are for the owner. Every claim is true of the code today.*

---

Most tools that read forms quietly assume the form is in English. They look for the word "Name" or the word "Date".

FormFill does not look for words at all when it finds blanks. It looks at how the page is printed: a line of underscores, an empty box, an empty table cell beside a label. Those look the same in Spanish, in German and in Hindi. So a form in any of them is read the same way, and the test suite fills one in each.

[One sentence from the owner on forms he has seen in more than one language.]

## Where language does matter

Working out which of your columns a blank wants is a reading job, and that is where a model earns its place: it reads the form in whatever language it is in.

Without a key, the built-in stand-in knows a short list of common form words in five languages. It is enough to try the tool. It is not enough to rely on, and the docs say so.

And you still confirm the map yourself, in your own language, before anything is filled.

## What is not done

Right-to-left forms and forms in Chinese, Japanese or Korean have not been tested. PDF forms take Western European letters only for now. The screen itself is in English.

I would rather list those than have you find them.

[Link to the repository once it is public.]
