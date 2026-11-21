import { test } from "node:test";
import assert from "node:assert/strict";
import { newForm } from "../src/form.js";
import { proposalRequest, proposeStandIn, readProposal } from "../src/propose.js";
import { config } from "../src/config.js";
import { membershipApplication, welcomeLetter } from "../examples/make-forms.js";

const FIELDS = ["full_name", "email", "phone", "date_of_birth", "plan", "annual_fee", "fee_due_date", "membership_number"];

test("the stand-in is deterministic and never invents a field", () => {
  const form = newForm(welcomeLetter(), "Welcome letter");
  const a = proposeStandIn(form, FIELDS), b = proposeStandIn(form, FIELDS);
  assert.deepEqual(a, b);
  assert.equal(a.by, "stand-in");
  for (const link of Object.values(a.links)) if (link.fill === "record") assert.ok(FIELDS.includes(link.field));
  assert.deepEqual(a.links.b1, { fill: "today" });
  assert.deepEqual(a.links.b7, { fill: "signing" });
  assert.deepEqual(proposeStandIn(form, []).links.b2, undefined, "no fields, no record links");
});

test("the stand-in leaves a tie unlinked and says so", () => {
  const form = newForm(membershipApplication(), "Application");
  const p = proposeStandIn(form, ["home_phone", "work_phone"]);
  const phone = form.blanks.find((b) => b.label === "Phone")!;
  assert.equal(p.links[phone.id], undefined);
  assert.match(p.notes.join(" "), /could be home_phone or work_phone/);
});

test("what would be sent to a model holds field names and form lines, and no record values", () => {
  const form = newForm(welcomeLetter(), "Welcome letter");
  const sent = proposalRequest(form, FIELDS);
  assert.match(sent, /"full_name"/);
  assert.match(sent, /membership number/);
  assert.deepEqual(Object.keys(JSON.parse(sent)).sort(), ["blanks", "fields", "form"]);
});

test("a model's answer is checked: unknown blanks and fields are dropped and said", () => {
  const form = newForm(welcomeLetter(), "Welcome letter");
  const p = readProposal({ links: [
    { blank: "b2", fill: "record", field: "full_name" },
    { blank: "b3", fill: "record", field: "made_up" },
    { blank: "b99", fill: "today", field: "" },
    { blank: "b7", fill: "signing", field: "" },
    { blank: "b4", fill: "nonsense", field: "" },
  ], notes: ["check the date"] }, form, FIELDS, "some-model");
  assert.deepEqual(p.links, { b2: { fill: "record", field: "full_name" }, b7: { fill: "signing" } });
  assert.equal(p.notes.length, 4);
  assert.deepEqual(readProposal("garbage", form, FIELDS, "m").links, {});
});

test("with no key the stand-in is used; asking for the model with no key is an error", () => {
  const saved = { ...process.env };
  try {
    delete process.env.ANTHROPIC_API_KEY; delete process.env.FORMFILL_PROPOSER;
    assert.equal(config().proposer, "standin");
    process.env.FORMFILL_PROPOSER = "anthropic";
    assert.throws(() => config(), /ANTHROPIC_API_KEY is empty/);
    process.env.ANTHROPIC_API_KEY = "placeholder-for-test"; process.env.FORMFILL_PROPOSER = "standin";
    assert.equal(config().proposer, "standin", "the stand-in can be forced even with a key");
  } finally { process.env = saved; }
});
