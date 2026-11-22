# Forms on websites

**What exists today:** reading, mapping and planning, from the command and the library; and the code that types a plan into a page, tested in a simulated page. **What has not been tried:** that typing code inside a real browser. A browser extension is written and waits for a hand test. **What will never exist:** a way for FormFill to submit a page. The rules it follows are in [WEB-FORMS-SAFETY.md](WEB-FORMS-SAFETY.md).

Every command on this page is run by the test suite, against saved copies of a made-up website in `examples/web/`.

## Look at a page

```bash
npm run cli -- page examples/web/join.html --url https://site.example/join
```

It lists each field as "can be filled" or "NEVER FILLED", with the reason. On this made-up joining page the name and the email can be filled; the password, the texted code, the card number, the security code and the social security number never are.

Give `page` a saved `.html` file as above, or an `https://` address. With an address it makes one plain request for the page and sends nothing else.

## Map it, confirm it, plan a fill

```bash
npm run cli -- page examples/web/contact.html --url https://site.example/contact --add --name "Contact form"
```

```bash
npm run cli -- propose contact-form examples/web/people.json --proposer examples/word-matcher.ts
```

```bash
npm run cli -- link contact-form b4 topic
```

```bash
npm run cli -- link contact-form b6 newsletter --tick
```

```bash
npm run cli -- confirm contact-form examples/web/people.json
```

```bash
npm run cli -- plan contact-form examples/web/people.json --html examples/web/contact.html
```

The plan says what would be typed, chosen or ticked, field by field, each with the record field it came from. It ends by saying that nothing was typed and nothing was sent. The same plan is written beside the report as a `.plan.json` file, for a tool of your own to act on after a person has said yes.

Asking to fill a web form is refused, by design:

```bash
npm run cli -- fill contact-form examples/web/people.json
```

## Typing a plan into a page

A plan is typed into a page by one small piece of code, `applyPlanInPage`, that runs inside the page. It can set a text box, choose an option, and tick or untick a box. The code for submitting a form, clicking a button or pressing a key is not in it, and a test fails if any of those words ever appears in it.

Before it types anything it checks the page again:

- the form's fields must be exactly the ones the plan was made for, or nothing is typed;
- every field is checked again for the never-fill rules, so a plan edited by hand to name a password or a card number is still refused;
- a field the browser says a person cannot see is left alone, including one hidden by a style sheet.

After typing it reports what it typed, what it left alone and why, and anything the page itself says is not valid yet (a required field still empty, an email that is not one). Then it stops. You read the page and press the button.

**Ways to run it:**

- **The browser extension** in `extension/`: choose a `.plan.json` file, press one button, the page you have open is filled. Written, not yet tried in a browser; see `extension/README.md`.
- **Your own tool:** hand `applyPlanInPage` to a page with whatever drives your browser. It is self-contained for that reason.
- A browser driven by the `formfill` command is not built.

## Many records

```bash
npm run cli -- plan contact-form examples/web/people.json --all --html examples/web/contact.html
```

One plan file per record and a summary of how many need a look. Each plan still needs its own yes before anyone acts on it.

## What is read, and what stops it

| On the page | What FormFill does |
|---|---|
| Text, email, phone, number and date boxes; large text boxes | Readable and fillable. A date box takes a date only, a number box a number only, an email box an address only |
| Lists and choose-one groups | Take one of their own options. The report lists the options when a value is not one of them |
| Tick boxes | A tick rule, or a yes or no in the record |
| A field marked required | Said in the report when it has no value |
| Passwords, one-time codes, card and bank details, identity numbers | Never filled. Listed as left alone, with the reason |
| Hidden fields and traps for robots | Never filled |
| File boxes | Never filled; left for the person |
| A sign-in form | Refused: sign in yourself |
| A CAPTCHA or bot check | FormFill stops |
| A page with several forms (steps) | Each form is its own step, with its own map |
| A form in a frame on the same site | Read. A frame on another site is not followed |
| A page that builds its form with scripts | Cannot be read from its HTML; FormFill says so |
| A page that has changed since the map was confirmed | The plan is refused until the map is confirmed again |

## For builders

```ts
import { fetchWebPage, newWebForm, planWebFill, confirmMap, setLinks } from "formfill";

const page = await fetchWebPage(url, (u) => fetch(u).then((r) => r.text()));
let form = newWebForm(page, "Supplier registration", 1);      // throws on a CAPTCHA or a sign-in form
form = setLinks(form, links, fields).form;                     // a person reads this map
form = confirmMap(form, fields);                               // and says yes
const plan = planWebFill({ form, page, record, recordFrom });  // actions + report; plan.submits is always false
```

A plan's actions are only `type`, `choose`, `tick` and `untick`. Showing the plan to a person, acting on it in a browser, and pressing the button are yours to build, with their yes for each page and each record.

## Limits

- The typing code has run only in a simulated page (jsdom), never in a real browser. The extension is untried.
- Static HTML only. Most modern sites build at least part of their forms with scripts.
- The made-up test site is the only site this has been tested on.
- Which fields are "never filled" is decided from their type, their autocomplete hint, their name and their label. A site can name a card field in a way the rules do not catch; read the plan before acting on it.
