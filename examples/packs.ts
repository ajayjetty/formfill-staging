/**
 * Industry packs: small sets of made-up forms with made-up records, one set per kind of work.
 * Everything is invented. No form here copies a real one, and nothing here is certified for anything.
 *
 *   npx tsx examples/packs.ts        fills every pack into examples/out/packs/ and prints a line for each form
 *
 * Each form is written the way a person would type it in Word: {names} for blanks, a line of
 * underscores where someone signs, and [[clause:...]] around a paragraph that only sometimes applies.
 */
import { mkdirSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { confirmMap, docx as _unused, fillForm, newForm, reportMarkdown, setLinks, setRules, type ClauseRule, type Link, type RecordRow } from "../src/index.js";
import { docx, p, run } from "../src/examples.js";

void _unused;

export type PackForm = {
  name: string;
  /** One paragraph each. A line starting with "# " is a bold heading. */
  lines: string[];
  /** Links for blanks that are not a {field_name}: by the start of the blank's label. */
  links?: Record<string, Link>;
  rules?: ClauseRule[];
};
export type Pack = { id: string; title: string; who: string; enterprise: string; consumer: string; caution?: string; record: RecordRow; forms: PackForm[] };

const sign = (signer: string): Link => ({ fill: "signing", signer });

export const PACKS: Pack[] = [
  {
    id: "healthcare", title: "Healthcare administration",
    who: "A clinic's front desk and its referral coordinator.",
    enterprise: "A practice sends the same referral letters, authorization requests and consent forms every day, from details it already holds. Pre-filling them from the patient list, with a report of where each value came from, removes retyping and leaves the clinical wording alone.",
    consumer: "A carer filling a relative's details into yet another clinic form.",
    caution: "FormFill is not certified for any healthcare use and is not an implementation of any payer's authorization interface. The patient and every detail below are made up. Your own data rules decide whether records like these may go through any tool.",
    record: { patient_name: "Ada Example", date_of_birth: "1990-03-01", patient_id: "EX-0001", referring_clinician: "Dr Bea Sample", referred_to: "Example Physiotherapy Centre", reason: "Persistent lower back pain for six weeks", urgent: "no", procedure: "Course of physiotherapy, eight sessions", procedure_code: "EX-97", insurer: "Example Mutual", policy_number: "EXM-445566", interpreter_needed: "yes", language: "Spanish" },
    forms: [
      { name: "Referral letter", lines: ["# REFERRAL", "Date: ____", "To: {referred_to}", "Re: {patient_name}, born {date_of_birth}, patient number {patient_id}", "Reason for referral: {reason}", "[[clause:urgent]]This referral is URGENT. Please see the patient within two weeks.[[/clause]]", "[[clause:interpreter]]The patient needs an interpreter. Language: {language}.[[/clause]]", "Referring clinician: {referring_clinician}", "Signature: ______________"],
        links: { Date: { fill: "today" }, Signature: sign("the referring clinician"), "date of birth": { fill: "record", field: "date_of_birth", format: { kind: "date", style: "long" } } },
        rules: [{ clauseId: "urgent", describedAs: "the referral is marked urgent", when: [{ field: "urgent", op: "equals", value: "yes" }] }, { clauseId: "interpreter", describedAs: "an interpreter is needed", when: [{ field: "interpreter_needed", op: "equals", value: "yes" }] }] },
      { name: "Authorization request", lines: ["# REQUEST FOR PRIOR AUTHORIZATION (made-up form)", "Insurer: {insurer}    Policy number: {policy_number}", "Patient: {patient_name}    Date of birth: {date_of_birth}", "Treatment requested: {procedure}", "Code: {procedure_code}", "Clinical reason: {reason}", "Requested by: {referring_clinician}", "Signature: ______________    Date: ____"],
        links: { Signature: sign("the referring clinician"), Date: { fill: "today" } } },
      { name: "Consent to share records", lines: ["# CONSENT TO SHARE RECORDS", "I, {patient_name}, born {date_of_birth}, agree that my records may be shared with {referred_to} for the purpose of my care.", "Signed: ______________    Date: ______________"],
        links: { Signed: sign("the patient"), Date: sign("the patient") } },
    ],
  },
  {
    id: "hr", title: "HR and onboarding",
    who: "A people team making an offer and bringing someone in.",
    enterprise: "Offer letters and contracts are the same document with different facts and a few paragraphs that only sometimes apply: a probation period, a relocation allowance. Clause rules written once by the person who owns the wording make that choice the same way every time, and the report shows the reason.",
    consumer: "A club or a household employer writing a simple agreement for a helper.",
    caution: "This does not by itself meet any rule about employment records, such as the electronic I-9 requirements in the United States.",
    record: { candidate_name: "Carlos Sample", job_title: "Workshop Technician", start_date: "2027-02-01", salary: "32500", manager: "Dana Sample", probation_months: "3", relocation: "no", relocation_amount: "", hours: "37.5", address: "9 Demo Street, Otherville", emergency_contact: "Efua Sample, 555-0104", bank_details_received: "yes" },
    forms: [
      { name: "Offer letter", lines: ["Date: ____", "Dear {candidate_name},", "We are pleased to offer you the role of {job_title}, starting on {start_date}, at a salary of {salary} a year.", "You will report to {manager}.", "[[clause:relocation]]We will pay {relocation_amount} towards the cost of your move.[[/clause]]", "Please sign and return one copy.", "Signed for Example Workshop Ltd: ______________", "Accepted: ______________"],
        links: { Date: { fill: "today" }, "start date": { fill: "record", field: "start_date", format: { kind: "date", style: "long" } }, salary: { fill: "record", field: "salary", format: { kind: "money", currency: "USD" } }, "Signed for": sign("Example Workshop Ltd"), Accepted: sign("the candidate") },
        rules: [{ clauseId: "relocation", describedAs: "relocation is agreed", when: [{ field: "relocation", op: "equals", value: "yes" }] }] },
      { name: "Employment contract", lines: ["# CONTRACT OF EMPLOYMENT", "Between Example Workshop Ltd and {candidate_name} of {address}.", "1. Role. {job_title}, {hours} hours a week.", "[[clause:probation]]2. Probation. The first {probation_months} months are a probation period.[[/clause]]", "3. Notice. One month by either side.", "Employer: ______________    Employee: ______________"],
        links: { Employer: sign("Example Workshop Ltd"), Employee: sign("the employee") },
        rules: [{ clauseId: "probation", describedAs: "a probation period is set", when: [{ field: "probation_months", op: "greaterThan", value: 0 }] }] },
      { name: "New starter form", lines: ["# NEW STARTER DETAILS", "Name: {candidate_name}", "Home address: {address}", "Emergency contact: {emergency_contact}", "Bank details received by payroll: [ ]", "Start date: {start_date}", "Checked by: ______________"],
        links: { "Bank details": { fill: "tick", field: "bank_details_received" }, "Checked by": { fill: "by_hand" } } },
    ],
  },
  {
    id: "finance", title: "Finance and accounts",
    who: "A credit union or a lender's back office.",
    enterprise: "Account opening and loan forms repeat the same customer details across several documents. Filling them from one record keeps them consistent, and a sum on a form shows its own working in the report.",
    consumer: "Someone applying for a loan who has typed their address four times already.",
    caution: "Account numbers, card details and identity numbers are left out of these examples on purpose. FormFill never fills them on a website; in a file of your own they are yours to decide.",
    record: { customer_name: "Efua Testcase", address: "22 Mock Avenue, Anytown", account_type: "Savings", opening_deposit: "250", loan_amount: "5000", arrangement_fee: "75", term_months: "24", purpose: "Home repairs", first_payment: "2027-03-01", joint: "no", joint_name: "" },
    forms: [
      { name: "Account opening form", lines: ["# OPEN AN ACCOUNT (made-up form)", "Name: {customer_name}", "Address: {address}", "Type of account: {account_type}", "Opening deposit: {opening_deposit}", "[[clause:joint]]Joint holder: {joint_name}[[/clause]]", "Signature: ______________"],
        links: { "opening deposit": { fill: "record", field: "opening_deposit", format: { kind: "money", currency: "USD" } }, Signature: sign("the customer") },
        rules: [{ clauseId: "joint", describedAs: "it is a joint account", when: [{ field: "joint", op: "equals", value: "yes" }] }] },
      { name: "Loan application", lines: ["# LOAN APPLICATION (made-up form)", "Applicant: {customer_name}", "Amount asked for: {loan_amount}", "Arrangement fee: {arrangement_fee}", "Total to be repaid before interest: ____", "Term: {term_months} months", "Purpose: {purpose}", "First payment due: {first_payment}", "Applicant's signature: ______________"],
        links: { "Total to be repaid": { fill: "sum", fields: ["loan_amount", "arrangement_fee"], currency: "USD" }, "first payment": { fill: "record", field: "first_payment", format: { kind: "date", style: "long" } }, "Applicant's signature": sign("the applicant") } },
      { name: "Payment instruction", lines: ["# REGULAR PAYMENT INSTRUCTION (made-up form)", "I, {customer_name}, ask that my loan payments be taken monthly, starting on {first_payment}.", "Last payment expected: ____", "Signed: ______________"],
        links: { "Last payment expected": { fill: "dateplus", field: "first_payment", days: 700 }, Signed: sign("the customer") } },
    ],
  },
  {
    id: "legal", title: "Legal",
    who: "A small firm's secretary, or a legal operations team.",
    enterprise: "Engagement letters and notices are built from approved paragraphs. Marking each optional paragraph in the Word file and writing its rule keeps the lawyer in charge of the wording and makes the choice repeatable.",
    consumer: "Someone sending a formal notice to a builder who has not finished the job.",
    caution: "Nothing here is legal advice, and no form here is a court's own form.",
    record: { client_name: "Fish & Chips Sample Ltd", matter: "Dispute about a late delivery", fee_basis: "fixed", fixed_fee: "1800", hourly_rate: "", responsible_lawyer: "G. Example", court_name: "Example County Court", case_number: "EX-2027-0042", respondent: "Sample Haulage Ltd", deadline_days: "14", notice_date: "2027-01-10" },
    forms: [
      { name: "Engagement letter", lines: ["Date: ____", "Dear {client_name},", "Thank you for instructing us in the matter of: {matter}.", "[[clause:fixed]]Our fee for this work is a fixed fee of {fixed_fee}.[[/clause]]", "[[clause:hourly]]Our fee is charged at {hourly_rate} an hour.[[/clause]]", "The lawyer responsible is {responsible_lawyer}.", "Signed: ______________    Agreed by the client: ______________"],
        links: { Date: { fill: "today" }, "fixed fee": { fill: "record", field: "fixed_fee", format: { kind: "money", currency: "USD" } }, Signed: sign("the firm"), "Agreed by the client": sign("the client") },
        rules: [{ clauseId: "fixed", describedAs: "the fee is fixed", when: [{ field: "fee_basis", op: "equals", value: "fixed" }] }, { clauseId: "hourly", describedAs: "the fee is hourly", when: [{ field: "fee_basis", op: "equals", value: "hourly" }] }] },
      { name: "Court-style cover sheet", lines: ["# IN THE {court_name}", "Case number: {case_number}", "Between {client_name} (Claimant) and {respondent} (Respondent)", "Filed by: {responsible_lawyer}", "Date filed: ____"],
        links: { "Date filed": { fill: "by_hand" }, "court name": { fill: "record", field: "court_name", format: { kind: "upper" } } } },
      { name: "Notice before action", lines: ["{respondent}", "Date: {notice_date}", "We act for {client_name} in the matter of: {matter}.", "Unless we hear from you within {deadline_days} days, that is by ____, our client will start proceedings without further notice.", "{responsible_lawyer}"],
        links: { "notice date": { fill: "record", field: "notice_date", format: { kind: "date", style: "long" } }, "days, that is by": { fill: "dateplus", field: "notice_date", days: 14 } } },
    ],
  },
  {
    id: "customer-service", title: "Customer service",
    who: "A support team answering from a case record.",
    enterprise: "Replies that carry money or a decision should use approved wording and the case's own facts. A filled letter with a report lets a reviewer approve a batch from one page.",
    consumer: "A sole trader sending the same polite refund letter with the right order number.",
    record: { customer_name: "Ada Example", case_number: "C-10042", order_number: "ORD-7781", item: "Cordless drill", issue: "arrived with a cracked casing", refund_amount: "89.99", refund_method: "the card you paid with", goodwill: "yes", goodwill_amount: "10", agent_name: "Ben Sample", requested_on: "2026-12-29", new_email: "ada@example.com" },
    forms: [
      { name: "Complaint reply", lines: ["Date: ____", "Dear {customer_name},", "Thank you for telling us that your {item} {issue}. We are sorry.", "Your case number is {case_number}.", "[[clause:goodwill]]As an apology we have added a credit of {goodwill_amount} to your account.[[/clause]]", "Yours sincerely,", "{agent_name}"],
        links: { Date: { fill: "today" }, "goodwill amount": { fill: "record", field: "goodwill_amount", format: { kind: "money", currency: "USD" } } },
        rules: [{ clauseId: "goodwill", describedAs: "a goodwill credit was approved", when: [{ field: "goodwill", op: "equals", value: "yes" }] }] },
      { name: "Refund confirmation", lines: ["Dear {customer_name},", "We have refunded {refund_amount} for order {order_number} to {refund_method}.", "It can take up to five working days to show.", "{agent_name}"],
        links: { "refund amount": { fill: "record", field: "refund_amount", format: { kind: "money", currency: "USD" } } } },
      { name: "Account change letter", lines: ["Dear {customer_name},", "We have changed the email address on your account to {new_email}, as you asked on ____.", "If you did not ask for this, tell us at once, quoting {case_number}."],
        links: { "as you asked on": { fill: "record", field: "requested_on", format: { kind: "date", style: "long" } } } },
    ],
  },
  {
    id: "public", title: "Education and public services",
    who: "A school office, or a council desk.",
    enterprise: "Enrolment and permit forms are filled from a register the office already keeps. A batch with one summary page shows which records are missing something before anything is printed.",
    consumer: "A parent enrolling a child; a resident applying for a permit.",
    record: { pupil_name: "Dana Sample", year_group: "Year 4", guardian_name: "Carlos Sample", guardian_phone: "555-0103", photo_consent: "no", trips_consent: "yes", applicant_name: "Carlos Sample", street: "Demo Street", permit_type: "Resident", vehicle: "Small van", valid_from: "2027-04-01" },
    forms: [
      { name: "Enrolment form", lines: ["# ENROLMENT", "Pupil: {pupil_name}    Year group: {year_group}", "Parent or guardian: {guardian_name}    Phone: {guardian_phone}", "Photographs may be taken: [ ]", "May go on local trips: [ ]", "Signed: ______________"],
        links: { "Photographs": { fill: "tick", field: "photo_consent" }, "May go": { fill: "tick", field: "trips_consent" }, Signed: sign("the parent or guardian") } },
      { name: "Permit application", lines: ["# PARKING PERMIT APPLICATION (made-up form)", "Applicant: {applicant_name}", "Street: {street}", "Type of permit: {permit_type}", "Vehicle: {vehicle}", "Valid from: {valid_from}", "Valid until: ____", "Signature: ______________"],
        links: { "valid from": { fill: "record", field: "valid_from", format: { kind: "date", style: "long" } }, "Valid until": { fill: "dateplus", field: "valid_from", days: 364 }, Signature: sign("the applicant") } },
    ],
  },
  {
    id: "personal", title: "Personal and household",
    who: "One person with a form they are tired of filling in.",
    enterprise: "The same tool a company uses for thousands of letters works for one. That is the point of it being a library and a command, not a service.",
    consumer: "A job application, a club membership, telling everyone you have moved.",
    record: { full_name: "Ada Example", email: "ada@example.com", phone: "555-0101", old_address: "4 Placeholder Road, Anytown", new_address: "17 Specimen Close, Anytown", moved_on: "2027-01-15", role: "Volunteer repairer", available: "Saturdays", club: "Example Cycling Club", membership: "Adult" },
    forms: [
      { name: "Job application", lines: ["# APPLICATION", "Name: {full_name}", "Email: {email}    Phone: {phone}", "Role applied for: {role}", "When you can work: {available}", "Signature: ______________"], links: { Signature: sign("the applicant") } },
      { name: "Club membership", lines: ["# JOIN {club}", "Name: {full_name}", "Type of membership: {membership}", "Address: {new_address}", "Signed: ______________"], links: { Signed: sign("the member") } },
      { name: "Change of address letter", lines: ["Date: ____", "To whom it may concern,", "I moved on {moved_on}. My old address was {old_address}. My new address is {new_address}.", "Please update your records.", "{full_name}"],
        links: { Date: { fill: "today" }, "moved on": { fill: "record", field: "moved_on", format: { kind: "date", style: "long" } } } },
    ],
  },
];

/** A pack form as a Word file, typed the way a person would. */
export function packDocx(form: PackForm): Buffer {
  return docx(form.lines.map((l) => (l.startsWith("# ") ? p(run(l.slice(2), { bold: true, size: 13 })) : p(l))).join(""));
}

/** Read, link, confirm and fill one pack form from the pack's record. Blanks named for a field of the record link themselves; the rest come from the form's own list. */
export function fillPackForm(pack: Pack, form: PackForm, today = new Date("2027-01-04T12:00:00Z")) {
  const file = packDocx(form);
  let f = newForm(file, form.name);
  const fields = Object.keys(pack.record);
  const links: Record<string, Link> = {};
  const unlinked: string[] = [];
  for (const b of f.blanks) {
    const own = Object.entries(form.links ?? {}).filter(([start]) => b.label.startsWith(start)).sort((x, y) => y[0].length - x[0].length)[0]?.[1];
    const named = /^\{+\s*([A-Za-z0-9_]+)\s*\}+$/.exec(b.part)?.[1];
    if (own) links[b.id] = own;
    else if (named && fields.includes(named)) links[b.id] = { fill: "record", field: named };
    else unlinked.push(`${b.label} (${b.line})`);
  }
  if (unlinked.length) throw new Error(`${pack.id} / ${form.name}: no link for ${unlinked.join("; ")}`);
  f = setRules(setLinks(f, links, fields).form, form.rules ?? []);
  f = confirmMap(f, fields);
  return { form: f, file, ...fillForm({ form: f, file, record: pack.record, recordFrom: `${pack.id} example record`, today }) };
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  const out = join(dirname(fileURLToPath(import.meta.url)), "out", "packs");
  for (const pack of PACKS) {
    mkdirSync(join(out, pack.id), { recursive: true });
    for (const form of pack.forms) {
      const done = fillPackForm(pack, form);
      const base = join(out, pack.id, form.name.toLowerCase().replace(/[^a-z0-9]+/g, "-"));
      writeFileSync(`${base}.docx`, done.docx);
      writeFileSync(`${base}.report.md`, reportMarkdown(done.report));
      console.log(`${pack.title} / ${form.name}: ${done.report.headline}`);
    }
  }
  console.log(`\nFilled packs are in ${out}`);
}
