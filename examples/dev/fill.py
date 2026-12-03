"""Fill a Word form from Python through FormFill's JSON command. Standard library only.

    python3 examples/dev/fill.py examples/forms/welcome-letter.docx filled.docx

The command is `npx formfill json` once the package is installed; set FORMFILL_CMD to run it another way.
Everything in the record below is made up."""
import base64, json, os, shlex, subprocess, sys

def formfill(request):
    cmd = shlex.split(os.environ.get("FORMFILL_CMD", "npx formfill json"))
    done = subprocess.run(cmd, input=json.dumps(request), capture_output=True, text=True)
    return json.loads(done.stdout)

form_path, out_path = sys.argv[1], sys.argv[2]
form = base64.b64encode(open(form_path, "rb").read()).decode()

seen = formfill({"action": "inspect", "file": form})
for blank in seen["blanks"]:
    print(blank["id"], blank["label"])

links = {
    "b1": {"fill": "today"}, "b2": {"fill": "record", "field": "full_name"}, "b3": {"fill": "record", "field": "membership_number"},
    "b4": {"fill": "record", "field": "plan"}, "b5": {"fill": "record", "field": "annual_fee"}, "b6": {"fill": "record", "field": "fee_due_date"},
    "b7": {"fill": "signing"},
}
record = {"full_name": "Ada Example", "membership_number": "M-1000", "plan": "Family", "annual_fee": "45.00", "fee_due_date": "January 31, 2027"}
answer = formfill({"action": "fill", "file": form, "links": links, "record": record, "recordFrom": "fill.py", "today": "2027-01-04T12:00:00Z"})
if not answer["ok"]:
    sys.exit(f"{answer['code']}: {answer['error']}")
open(out_path, "wb").write(base64.b64decode(answer["file"]))
print(answer["report"]["headline"])
