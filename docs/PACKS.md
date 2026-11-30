# Industry packs

Small sets of made-up forms with a made-up record, one set per kind of work, to show what FormFill does there. **Everything is invented.** No form copies a real one, and nothing here is certified for anything.

This page is written by `npm run docs:packs` from the packs in `examples/packs.ts`, and a test fills every form listed here.

```bash
npx tsx examples/packs.ts
```

That fills every pack into `examples/out/packs/`, with a report beside each file.

| Pack | Forms |
|---|---|
| [Healthcare administration](#healthcare-administration) | Referral letter, Authorization request, Consent to share records |
| [HR and onboarding](#hr-and-onboarding) | Offer letter, Employment contract, New starter form |
| [Finance and accounts](#finance-and-accounts) | Account opening form, Loan application, Payment instruction |
| [Legal](#legal) | Engagement letter, Court-style cover sheet, Notice before action |
| [Customer service](#customer-service) | Complaint reply, Refund confirmation, Account change letter |
| [Education and public services](#education-and-public-services) | Enrolment form, Permit application |
| [Personal and household](#personal-and-household) | Job application, Club membership, Change of address letter |
| Insurance | A certificate in two yearly versions, as a PDF with no fields: see [FLAT-PDFS.md](FLAT-PDFS.md) |

## Healthcare administration

**Who:** A clinic's front desk and its referral coordinator.

**For a company:** A practice sends the same referral letters, authorization requests and consent forms every day, from details it already holds. Pre-filling them from the patient list, with a report of where each value came from, removes retyping and leaves the clinical wording alone.

**For one person:** A carer filling a relative's details into yet another clinic form.

**Take care:** FormFill is not certified for any healthcare use and is not an implementation of any payer's authorization interface. The patient and every detail below are made up. Your own data rules decide whether records like these may go through any tool.

### Referral letter

As typed in Word:

```text
REFERRAL
Date: ____
To: {referred_to}
Re: {patient_name}, born {date_of_birth}, patient number {patient_id}
Reason for referral: {reason}
[[clause:urgent]]This referral is URGENT. Please see the patient within two weeks.[[/clause]]
[[clause:interpreter]]The patient needs an interpreter. Language: {language}.[[/clause]]
Referring clinician: {referring_clinician}
Signature: ______________
```

Filled from the pack's record:

```text
REFERRAL
Date: January 4, 2027
To: Example Physiotherapy Centre
Re: Ada Example, born March 1, 1990, patient number EX-0001
Reason for referral: Persistent lower back pain for six weeks
The patient needs an interpreter. Language: Spanish.
Referring clinician: Dr Bea Sample
Signature: ______________
```

Clauses: urgent out (the referral is marked urgent); interpreter in (an interpreter is needed).

### Authorization request

As typed in Word:

```text
REQUEST FOR PRIOR AUTHORIZATION (made-up form)
Insurer: {insurer}    Policy number: {policy_number}
Patient: {patient_name}    Date of birth: {date_of_birth}
Treatment requested: {procedure}
Code: {procedure_code}
Clinical reason: {reason}
Requested by: {referring_clinician}
Signature: ______________    Date: ____
```

Filled from the pack's record:

```text
REQUEST FOR PRIOR AUTHORIZATION (made-up form)
Insurer: Example Mutual    Policy number: EXM-445566
Patient: Ada Example    Date of birth: 1990-03-01
Treatment requested: Course of physiotherapy, eight sessions
Code: EX-97
Clinical reason: Persistent lower back pain for six weeks
Requested by: Dr Bea Sample
Signature: ______________    Date: January 4, 2027
```

### Consent to share records

As typed in Word:

```text
CONSENT TO SHARE RECORDS
I, {patient_name}, born {date_of_birth}, agree that my records may be shared with {referred_to} for the purpose of my care.
Signed: ______________    Date: ______________
```

Filled from the pack's record:

```text
CONSENT TO SHARE RECORDS
I, Ada Example, born 1990-03-01, agree that my records may be shared with Example Physiotherapy Centre for the purpose of my care.
Signed: ______________    Date: ______________
```

## HR and onboarding

**Who:** A people team making an offer and bringing someone in.

**For a company:** Offer letters and contracts are the same document with different facts and a few paragraphs that only sometimes apply: a probation period, a relocation allowance. Clause rules written once by the person who owns the wording make that choice the same way every time, and the report shows the reason.

**For one person:** A club or a household employer writing a simple agreement for a helper.

**Take care:** This does not by itself meet any rule about employment records, such as the electronic I-9 requirements in the United States.

### Offer letter

As typed in Word:

```text
Date: ____
Dear {candidate_name},
We are pleased to offer you the role of {job_title}, starting on {start_date}, at a salary of {salary} a year.
You will report to {manager}.
[[clause:relocation]]We will pay {relocation_amount} towards the cost of your move.[[/clause]]
Please sign and return one copy.
Signed for Example Workshop Ltd: ______________
Accepted: ______________
```

Filled from the pack's record:

```text
Date: January 4, 2027
Dear Carlos Sample,
We are pleased to offer you the role of Workshop Technician, starting on February 1, 2027, at a salary of $32,500.00 a year.
You will report to Dana Sample.
Please sign and return one copy.
Signed for Example Workshop Ltd: ______________
Accepted: ______________
```

Clauses: relocation out (relocation is agreed).

### Employment contract

As typed in Word:

```text
CONTRACT OF EMPLOYMENT
Between Example Workshop Ltd and {candidate_name} of {address}.
1. Role. {job_title}, {hours} hours a week.
[[clause:probation]]2. Probation. The first {probation_months} months are a probation period.[[/clause]]
3. Notice. One month by either side.
Employer: ______________    Employee: ______________
```

Filled from the pack's record:

```text
CONTRACT OF EMPLOYMENT
Between Example Workshop Ltd and Carlos Sample of 9 Demo Street, Otherville.
1. Role. Workshop Technician, 37.5 hours a week.
2. Probation. The first 3 months are a probation period.
3. Notice. One month by either side.
Employer: ______________    Employee: ______________
```

Clauses: probation in (a probation period is set).

### New starter form

As typed in Word:

```text
NEW STARTER DETAILS
Name: {candidate_name}
Home address: {address}
Emergency contact: {emergency_contact}
Bank details received by payroll: [ ]
Start date: {start_date}
Checked by: ______________
```

Filled from the pack's record:

```text
NEW STARTER DETAILS
Name: Carlos Sample
Home address: 9 Demo Street, Otherville
Emergency contact: Efua Sample, 555-0104
Bank details received by payroll: [x]
Start date: 2027-02-01
Checked by: ______________
```

## Finance and accounts

**Who:** A credit union or a lender's back office.

**For a company:** Account opening and loan forms repeat the same customer details across several documents. Filling them from one record keeps them consistent, and a sum on a form shows its own working in the report.

**For one person:** Someone applying for a loan who has typed their address four times already.

**Take care:** Account numbers, card details and identity numbers are left out of these examples on purpose. FormFill never fills them on a website; in a file of your own they are yours to decide.

### Account opening form

As typed in Word:

```text
OPEN AN ACCOUNT (made-up form)
Name: {customer_name}
Address: {address}
Type of account: {account_type}
Opening deposit: {opening_deposit}
[[clause:joint]]Joint holder: {joint_name}[[/clause]]
Signature: ______________
```

Filled from the pack's record:

```text
OPEN AN ACCOUNT (made-up form)
Name: Efua Testcase
Address: 22 Mock Avenue, Anytown
Type of account: Savings
Opening deposit: $250.00
Signature: ______________
```

Clauses: joint out (it is a joint account).

### Loan application

As typed in Word:

```text
LOAN APPLICATION (made-up form)
Applicant: {customer_name}
Amount asked for: {loan_amount}
Arrangement fee: {arrangement_fee}
Total to be repaid before interest: ____
Term: {term_months} months
Purpose: {purpose}
First payment due: {first_payment}
Applicant's signature: ______________
```

Filled from the pack's record:

```text
LOAN APPLICATION (made-up form)
Applicant: Efua Testcase
Amount asked for: 5000
Arrangement fee: 75
Total to be repaid before interest: $5,075.00
Term: 24 months
Purpose: Home repairs
First payment due: March 1, 2027
Applicant's signature: ______________
```

### Payment instruction

As typed in Word:

```text
REGULAR PAYMENT INSTRUCTION (made-up form)
I, {customer_name}, ask that my loan payments be taken monthly, starting on {first_payment}.
Last payment expected: ____
Signed: ______________
```

Filled from the pack's record:

```text
REGULAR PAYMENT INSTRUCTION (made-up form)
I, Efua Testcase, ask that my loan payments be taken monthly, starting on 2027-03-01.
Last payment expected: January 29, 2029
Signed: ______________
```

## Legal

**Who:** A small firm's secretary, or a legal operations team.

**For a company:** Engagement letters and notices are built from approved paragraphs. Marking each optional paragraph in the Word file and writing its rule keeps the lawyer in charge of the wording and makes the choice repeatable.

**For one person:** Someone sending a formal notice to a builder who has not finished the job.

**Take care:** Nothing here is legal advice, and no form here is a court's own form.

### Engagement letter

As typed in Word:

```text
Date: ____
Dear {client_name},
Thank you for instructing us in the matter of: {matter}.
[[clause:fixed]]Our fee for this work is a fixed fee of {fixed_fee}.[[/clause]]
[[clause:hourly]]Our fee is charged at {hourly_rate} an hour.[[/clause]]
The lawyer responsible is {responsible_lawyer}.
Signed: ______________    Agreed by the client: ______________
```

Filled from the pack's record:

```text
Date: January 4, 2027
Dear Fish & Chips Sample Ltd,
Thank you for instructing us in the matter of: Dispute about a late delivery.
Our fee for this work is a fixed fee of $1,800.00.
The lawyer responsible is G. Example.
Signed: ______________    Agreed by the client: ______________
```

Clauses: fixed in (the fee is fixed); hourly out (the fee is hourly).

### Court-style cover sheet

As typed in Word:

```text
IN THE {court_name}
Case number: {case_number}
Between {client_name} (Claimant) and {respondent} (Respondent)
Filed by: {responsible_lawyer}
Date filed: ____
```

Filled from the pack's record:

```text
IN THE EXAMPLE COUNTY COURT
Case number: EX-2027-0042
Between Fish & Chips Sample Ltd (Claimant) and Sample Haulage Ltd (Respondent)
Filed by: G. Example
Date filed: ____
```

### Notice before action

As typed in Word:

```text
{respondent}
Date: {notice_date}
We act for {client_name} in the matter of: {matter}.
Unless we hear from you within {deadline_days} days, that is by ____, our client will start proceedings without further notice.
{responsible_lawyer}
```

Filled from the pack's record:

```text
Sample Haulage Ltd
Date: January 10, 2027
We act for Fish & Chips Sample Ltd in the matter of: Dispute about a late delivery.
Unless we hear from you within 14 days, that is by January 24, 2027, our client will start proceedings without further notice.
G. Example
```

## Customer service

**Who:** A support team answering from a case record.

**For a company:** Replies that carry money or a decision should use approved wording and the case's own facts. A filled letter with a report lets a reviewer approve a batch from one page.

**For one person:** A sole trader sending the same polite refund letter with the right order number.

### Complaint reply

As typed in Word:

```text
Date: ____
Dear {customer_name},
Thank you for telling us that your {item} {issue}. We are sorry.
Your case number is {case_number}.
[[clause:goodwill]]As an apology we have added a credit of {goodwill_amount} to your account.[[/clause]]
Yours sincerely,
{agent_name}
```

Filled from the pack's record:

```text
Date: January 4, 2027
Dear Ada Example,
Thank you for telling us that your Cordless drill arrived with a cracked casing. We are sorry.
Your case number is C-10042.
As an apology we have added a credit of $10.00 to your account.
Yours sincerely,
Ben Sample
```

Clauses: goodwill in (a goodwill credit was approved).

### Refund confirmation

As typed in Word:

```text
Dear {customer_name},
We have refunded {refund_amount} for order {order_number} to {refund_method}.
It can take up to five working days to show.
{agent_name}
```

Filled from the pack's record:

```text
Dear Ada Example,
We have refunded $89.99 for order ORD-7781 to the card you paid with.
It can take up to five working days to show.
Ben Sample
```

### Account change letter

As typed in Word:

```text
Dear {customer_name},
We have changed the email address on your account to {new_email}, as you asked on ____.
If you did not ask for this, tell us at once, quoting {case_number}.
```

Filled from the pack's record:

```text
Dear Ada Example,
We have changed the email address on your account to ada@example.com, as you asked on December 29, 2026.
If you did not ask for this, tell us at once, quoting C-10042.
```

## Education and public services

**Who:** A school office, or a council desk.

**For a company:** Enrolment and permit forms are filled from a register the office already keeps. A batch with one summary page shows which records are missing something before anything is printed.

**For one person:** A parent enrolling a child; a resident applying for a permit.

### Enrolment form

As typed in Word:

```text
ENROLMENT
Pupil: {pupil_name}    Year group: {year_group}
Parent or guardian: {guardian_name}    Phone: {guardian_phone}
Photographs may be taken: [ ]
May go on local trips: [ ]
Signed: ______________
```

Filled from the pack's record:

```text
ENROLMENT
Pupil: Dana Sample    Year group: Year 4
Parent or guardian: Carlos Sample    Phone: 555-0103
Photographs may be taken: [ ]
May go on local trips: [x]
Signed: ______________
```

### Permit application

As typed in Word:

```text
PARKING PERMIT APPLICATION (made-up form)
Applicant: {applicant_name}
Street: {street}
Type of permit: {permit_type}
Vehicle: {vehicle}
Valid from: {valid_from}
Valid until: ____
Signature: ______________
```

Filled from the pack's record:

```text
PARKING PERMIT APPLICATION (made-up form)
Applicant: Carlos Sample
Street: Demo Street
Type of permit: Resident
Vehicle: Small van
Valid from: April 1, 2027
Valid until: March 30, 2028
Signature: ______________
```

## Personal and household

**Who:** One person with a form they are tired of filling in.

**For a company:** The same tool a company uses for thousands of letters works for one. That is the point of it being a library and a command, not a service.

**For one person:** A job application, a club membership, telling everyone you have moved.

### Job application

As typed in Word:

```text
APPLICATION
Name: {full_name}
Email: {email}    Phone: {phone}
Role applied for: {role}
When you can work: {available}
Signature: ______________
```

Filled from the pack's record:

```text
APPLICATION
Name: Ada Example
Email: ada@example.com    Phone: 555-0101
Role applied for: Volunteer repairer
When you can work: Saturdays
Signature: ______________
```

### Club membership

As typed in Word:

```text
JOIN {club}
Name: {full_name}
Type of membership: {membership}
Address: {new_address}
Signed: ______________
```

Filled from the pack's record:

```text
JOIN Example Cycling Club
Name: Ada Example
Type of membership: Adult
Address: 17 Specimen Close, Anytown
Signed: ______________
```

### Change of address letter

As typed in Word:

```text
Date: ____
To whom it may concern,
I moved on {moved_on}. My old address was {old_address}. My new address is {new_address}.
Please update your records.
{full_name}
```

Filled from the pack's record:

```text
Date: January 4, 2027
To whom it may concern,
I moved on January 15, 2027. My old address was 4 Placeholder Road, Anytown. My new address is 17 Specimen Close, Anytown.
Please update your records.
Ada Example
```

