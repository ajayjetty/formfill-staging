# The demo, step by step

About three minutes, for recording a screen. Everything shown is made up, needs no key, and sends nothing anywhere. The results named here are the ones in `HAND-TEST.md`, case 2; run that first, so what you record matches.

**Before recording:** run `sh setup.sh` once. Start the screen with `npm run web` and open `http://127.0.0.1:4173`. Have `examples/forms/loan-agreement.docx` open in Word, beside the browser.

| Time | Do | Say |
|---|---|---|
| 0:00 | Show the loan agreement in Word | "This is an ordinary Word form. I did not design it for a computer, and I fill it in for every person on a list." |
| 0:15 | On the screen, press **Upload a form** and pick it | "I give FormFill the form as it is. It finds the nine blanks by how they are printed." |
| 0:30 | Press **Choose a CSV or JSON file** and pick `examples/records/members.csv` | "And my records: three members, in a spreadsheet saved as CSV. They stay on this machine." |
| 0:45 | Press **Propose a map**, then set the other lists as `HAND-TEST.md` says | "Each blank is linked to a column. With a model's key it proposes these itself. Either way, I read them." |
| 1:30 | Press **Yes, this map is right** | "I say yes once. From here on no model is involved: the same form and the same record always give the same file." |
| 1:40 | Pick **row 3** and press **Fill the form** | "Now I fill it for Carlos." |
| 1:50 | Point at the orange line and the first row | "It says what it could not fill. There is no late fee on his record, so that blank is left standing. It never guesses." |
| 2:10 | Point at the **Where it came from** column | "And each value says which file, which row and which column it came from." |
| 2:25 | Press **Download the Word file** and open it | "This is the same form, with its own layout. The signature lines are left for people to sign." |
| 2:45 | Stop on the filled form | "FormFill is open source. Your form, your records, and a report of what went where." |

**Leave out:** real forms, real names, and anything about speed or accuracy that is not in `docs/PERFORMANCE.md` or `evals/README.md`. Say "is open source" only once it has been published.
