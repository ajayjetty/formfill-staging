# FormFill browser extension

Types a plan made by `formfill plan` into the page you have open. It never submits.

**Status: written, not yet tried in a browser.** The typing code it uses is tested in a DOM (`tests/inpage.test.ts`), but nobody has loaded this extension. It is waiting for a hand test (task 104).

## Try it

```bash
npm run extension
```

That builds the library and copies the in-page code into this folder. Then, in a Chromium browser: open the extensions page, turn on developer mode, choose "Load unpacked", and pick this `extension` folder.

1. Make a plan: `formfill plan <form> <records>` writes a `.plan.json` file.
2. Open the page the plan was made for.
3. Click the FormFill button, choose the plan file, and press "Type the plan into this page".
4. Read the page. Press its button yourself.

## What it asks for

`activeTab` and `scripting`: it can act only on the tab you are looking at, and only after you click its button. It reads no other tab, keeps nothing, and sends nothing anywhere.
