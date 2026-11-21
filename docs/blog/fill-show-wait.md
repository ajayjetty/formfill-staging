# DRAFT, not published: Fill, show, wait

*Draft post in the owner's voice. Lines in [square brackets] are for the owner. Every claim is true of the code today.*

---

Last time I wrote about a form filler that will not press submit. This is the next piece: the part that actually types into the page.

It does three things, in this order. It fills. It shows you. It waits.

## Fill

You have a plan: a list of steps a person has already agreed to. Type this name here. Choose this option there. Tick this box. Each step came from a row and a column of your own records, through a map you confirmed.

The code that carries out the plan is deliberately small. It can set the value of a text box, choose from a list, and tick or untick a box. That is the whole list.

## Show

When it has finished, it tells you what it typed, what it left alone and why, and what the page itself is unhappy about: a required field that is still empty, an email address the page does not accept.

## Wait

Then it stops. The form is filled in, on your screen, not sent. You read it. You press the button.

## How I know it cannot do more

"Trust me, it will not submit" is not good enough for something that touches other people's websites with your details. So the claim is checked three ways.

1. **The words are not there.** One test reads the source of the typing code and fails if it finds anything that submits, clicks, presses a key, opens a page or sends a request.
2. **Everything is counted.** The tests load made-up pages, count every submit, click and key press on them, run the plan, and check the counts are still zero.
3. **It checks again at the last moment.** Even if someone edits a plan by hand to name a password box or a card number, the typing code refuses it on the page. And if the page has changed since the plan was made, it types nothing at all.

There is also a made-up page in the tests that tries to boss it around: a notice saying it is authorised to submit, a box labelled as wanting your password, a field hidden with a style sheet. It fills the one honest field and leaves the rest.

## Where this stands

The typing code has been proven in a simulated page, not yet in a real browser. A small browser extension is written and is waiting for me to try it by hand. [Owner: update after the hand test.]

[Link to the repository once it is public.]
