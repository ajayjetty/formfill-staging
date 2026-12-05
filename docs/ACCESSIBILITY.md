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

- `tests/page.test.ts` runs the real page against a real server in a simulated browser, uses it as a person would, and fails if any select or text box on screen has no name, if a button has no words, if the announced regions are not marked, or if a blank on the PDF page view cannot be reached and chosen with the keyboard. (It found one unnamed control that an earlier, weaker check had passed.)
- The page was looked at in a real browser at desktop and phone width while it was built. The simulated browser does no layout, so nothing here checks how it looks.
- `scripts/phone-pictures.ts` opens every screen at 375 pixels in a real Chrome, saves a picture of each in `docs/proof/`, and fails if anything runs off the side or is under 44 pixels high. Run by hand on 2026-12-04; it found a page too wide for long blanks and a password box too small, both fixed.

## Not checked

- Nobody has used it with a real screen reader yet.
- Colour contrast has not been measured with a tool.
- The PDF page view is a drawing: its words are there for a screen reader, but a blank is added by tapping a place on the page, which has no keyboard way yet. The command does everything the page view does.
- English and Spanish only; the Spanish has not been read by a native speaker.
