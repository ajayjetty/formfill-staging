"""
Builds the corpus: twelve made-up forms written as HTML, RTF and plain text, then saved as .docx by
macOS `textutil` (Apple's own text system), so the Word files are NOT written by FormFill's own
example builder. Run on a Mac:  python3 examples/corpus/build.py
Finding: textutil drops HTML tables when it writes .docx (each cell becomes a paragraph), so this
corpus has no tables. Table forms from another writer are still wanted.
The .docx files are committed, so the tests need neither a Mac nor textutil.
"""
import json, os, subprocess, html
here = os.path.dirname(os.path.abspath(__file__))
FORMS = [
 ("gym-membership", "html", 5, [], ["<b>GYM MEMBERSHIP</b>", "Name: ________", "Start date: ________", "Plan: [ ] Monthly [ ] Yearly", "Signature: ____________"]),
 ("parking-permit", "html", 6, [], ["<b>PARKING PERMIT REQUEST</b>", "Vehicle registration: ________", "Make: ________", "Colour: ________", "Permit zone: [ ] A [ ] B", "Date: ________"]),
 ("reference-letter", "html", 6, [], ["Date: {{date}}", "To whom it may concern,", "I confirm that {{employee_name}} worked at Example Bakery from {{start_date}} to {{end_date}} as a {{job_title}}.", "Signed: ____________"]),
 ("volunteer-agreement", "html", 4, ["driving"], ["<b>VOLUNTEER AGREEMENT</b>", "Volunteer: <volunteer name>", "Role: <role>", "Hours per week: ____", "[[clause:driving]]", "The volunteer will drive a vehicle and holds licence number ________.", "[[/clause]]"]),
 ("room-booking", "rtf", 5, [], ["ROOM BOOKING", "Room: ________", "Date: ________", "From ____ to ____", "Booked by: ________"]),
 ("pet-adoption", "rtf", 4, [], ["PET ADOPTION", "Adopter: {adopter_name}", "Animal: {animal_name}", "Fee paid: $______", "Signature: __________"]),
 ("library-card", "txt", 3, [], ["LIBRARY CARD REQUEST", "Full name: ________________", "Address: ________________", "Postcode: ________"]),
 ("equipment-return", "txt", 4, [], ["EQUIPMENT RETURN", "Item: [          ]", "Returned on: [          ]", "Condition: [          ]", "Checked by: ____________"]),
 ("course-enrolment", "html", 6, [], ["<b>COURSE ENROLMENT</b>", "Student name: {{student_name}}", "Course: {{course}} in the {{term}} term", "Fee: $______", "I agree to the terms. Signature: __________ Date: __________"]),
 ("change-of-address", "html", 4, [], ["<b>CHANGE OF ADDRESS</b>", "Old address: ________", "New address: ________", "Moving date: <<moving_date>>", "Account number: (______)"]),
 ("expense-claim", "html", 4, [], ["<b>EXPENSE CLAIM</b>", "<b>Claimant:</b> ________", "<b>Amount:</b> $________", "<i>Reason:</i> ________", "Approved by: ________ (manager)"]),
 ("consent-form", "html", 6, [], ["<b>CONSENT FORM</b>", "I, {{participant_name}}, agree to take part in {{study_title}}.", "[ ] I agree to be recorded", "[ ] I agree to be contacted again", "Signed ____________ on ____________"]),
]
def esc_keep_tags(line):
    out = html.escape(line, quote=False)
    for t in ("b", "i"): out = out.replace(f"&lt;{t}&gt;", f"<{t}>").replace(f"&lt;/{t}&gt;", f"</{t}>")
    return out
manifest = []
for name, kind, blanks, clauses, lines in FORMS:
    src = os.path.join(here, "src", f"{name}.{kind}")
    if kind == "html":
        body = "".join(f"<table border='1'>{''.join(f'<tr><td>{c}</td><td></td></tr>' for c in l[1])}</table>" if isinstance(l, tuple) else f"<p>{esc_keep_tags(l)}</p>" for l in lines)
        text = f"<html><head><meta charset='utf-8'></head><body>{body}</body></html>"
    elif kind == "rtf":
        rtf = lambda s: s.replace("\\", "\\\\").replace("{", "\\{").replace("}", "\\}")
        text = "{\\rtf1\\ansi " + "".join(rtf(l) + "\\par\n" for l in lines) + "}"
    else:
        text = "\n".join(lines) + "\n"
    open(src, "w").write(text)
    out = os.path.join(here, f"{name}.docx")
    subprocess.run(["textutil", "-convert", "docx", "-output", out, src], check=True)
    manifest.append({"file": f"{name}.docx", "writtenFrom": kind, "blanks": blanks, "clauses": clauses})
json.dump({"writer": "macOS textutil", "forms": manifest}, open(os.path.join(here, "manifest.json"), "w"), indent=2)
print("built", len(manifest))
