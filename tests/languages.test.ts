/** Forms written right to left, and in Chinese, Japanese and Korean. All made up. */
import { test } from "node:test";
import assert from "node:assert/strict";
import PizZip from "pizzip";
import { textOf } from "../src/docx.js";
import { confirmMap, fillForm, newForm, setLinks } from "../src/form.js";
import { docx, p } from "../examples/make-forms.js";

const links = (...fields: string[]) => Object.fromEntries(fields.map((field, i) => [`b${i + 1}`, { fill: "record", field }]));
function filled(body: string, fields: string[], record: Record<string, string>) {
  const file = docx(body), form = newForm(file, "Form");
  const set = setLinks(form, links(...fields));
  assert.deepEqual(set.refused, []);
  const out = fillForm({ form: confirmMap(set.form), file, record, recordFrom: "x" });
  assert.equal(out.report.problems, 0, JSON.stringify(out.report.rows));
  return { form, file: out.docx, text: textOf(out.docx).trim(), xml: new PizZip(out.docx).file("word/document.xml")!.asText() };
}
/** A paragraph set right to left, as Word writes one: the paragraph and each run say so. */
const rtl = (text: string) => `<w:p><w:pPr><w:bidi/></w:pPr><w:r><w:rPr><w:rtl/></w:rPr><w:t xml:space="preserve">${text}</w:t></w:r></w:p>`;

test("Arabic and Hebrew: blanks are found by their marks, and the value goes into the blank's own right-to-left run", () => {
  const ar = filled(rtl("الاسم الكامل: ________") + rtl("المدينة: ________ الهاتف: ________"), ["name", "city", "phone"], { name: "آدا مثال", city: "مدينة تجريبية", phone: "555-0100" });
  assert.deepEqual(ar.form.blanks.map((b) => b.label), ["الاسم الكامل", "المدينة", "الهاتف"]);
  assert.equal(ar.text, "الاسم الكامل: آدا مثال\nالمدينة: مدينة تجريبية الهاتف: 555-0100");
  for (const value of ["آدا مثال", "555-0100"]) assert.match(ar.xml, new RegExp(`<w:rPr><w:rtl/></w:rPr><w:t[^>]*>[^<]*${value}`), "the value keeps the run's direction");
  const he = filled(rtl("שם מלא: ________") + rtl("תאריך: ________"), ["name", "date"], { name: "עדה דוגמה", date: "2027-01-15" });
  assert.equal(he.text, "שם מלא: עדה דוגמה\nתאריך: 2027-01-15");
});

test("Japanese, Chinese and Korean: wide underscores, wide brackets and wide colons are read as the same marks", () => {
  const ja = filled(p("氏名：＿＿＿＿＿＿　電話番号：＿＿＿＿＿＿") + p("住所（　　　　　　）") + p("金額：＿＿＿＿円"), ["name", "phone", "address", "amount"], { name: "見本 花子", phone: "555-0100", address: "見本市一丁目", amount: "1,000" });
  assert.deepEqual(ja.form.blanks.map((b) => b.label), ["氏名", "電話番号", "住所", "金額"]);
  assert.equal(ja.form.blanks[0]!.leadingMark, undefined, "a wide colon is not a currency sign");
  assert.equal(ja.text, "氏名：見本 花子　電話番号：555-0100\n住所（見本市一丁目）\n金額：1,000円");
  const zh = filled(p("姓名：__________") + p("单位：＿＿＿＿＿＿"), ["name", "unit"], { name: "示例", unit: "示例公司" });
  assert.equal(zh.text, "姓名：示例\n单位：示例公司");
  const ko = filled(p("성명: ________ (인)") + p("주소: ________"), ["name", "address"], { name: "홍보기", address: "예시시 1길" });
  assert.equal(ko.text, "성명: 홍보기 (인)\n주소: 예시시 1길");
});

test("a wide tick box is ticked on a yes and left on a no", () => {
  const file = docx(p("同意する［　］") + p("送付を希望する［　］"));
  const form = confirmMap(setLinks(newForm(file, "Form"), { b1: { fill: "tick", field: "agree" }, b2: { fill: "tick", field: "post" } }).form);
  assert.equal(textOf(fillForm({ form, file, record: { agree: "yes", post: "no" }, recordFrom: "x" }).docx).trim(), "同意する［x］\n送付を希望する［　］");
});
