# Using the web screen without a mouse, or with a screen reader

What has been done, what was checked, and what has not. This is a first pass, not an audit.

## Done

| Need | What the screen does |
|---|---|
| Reach everything by keyboard | Every control is a real button, link, select or input. A "skip to the form" link is the first stop. Blanks on the PDF page view can be reached with Tab and chosen with Enter or Space |
| See where you are | A visible outline on whatever has focus |
| Know what a control is | Every select and input has a name a screen reader reads: "Where Phone is filled from", "The record to fill the form from" |
| Hear what happened | Notes about the map, problems before a yes, and the result of a fill are announced when they change |
| Read it enlarged, or on a phone | The layout is one column at narrow widths, tables turn into stacked rows, touch targets are 44 pixels high |
| Not rely on colour | A problem is said in words ("Still blank", "Not written") as well as coloured |
| Dark and light | Follows the system setting |

## Checked

- A test (`tests/a11y.test.ts`) fails if a select or input in the page is built without a name, if the result region stops being announced, or if a button has no words.
- The page was looked at in a browser at desktop and phone width while it was built.

## Not checked

- Nobody has used it with a real screen reader yet.
- Colour contrast has not been measured with a tool.
- The PDF page view is a drawing: its words are there for a screen reader, but a blank is added by tapping a place on the page, which has no keyboard way yet. The command does everything the page view does.
- Only English.
