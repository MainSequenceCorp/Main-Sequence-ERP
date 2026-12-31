import test from "node:test";
import assert from "node:assert/strict";
import {
  accountError, assignmentCommand, balanced, checkScope, eligible, link, parents, sourcePath, taxValid, validPeriod,
  validPreview, type Account, type Review, type Intent,
} from "../../src/erp/finance/accounting/model.ts";

const group: Account = {uid: "group", name: "Equipment", display_name: "001 Equipment", type: "Asset", code: "001",
  description: "", parent: null, archivedAt: null, posting: false, version: 3};
const subgroup = {...group, uid: "subgroup", parent: "group", code: "002"};
const account = {...group, uid: "plant", parent: "subgroup", code: "003", posting: true};
const archived = {...account, uid: "archive", code: "004", archivedAt: "2026-01-10"};
const all = [group, subgroup, account, archived];

test("hierarchy excludes the current branch, posting accounts, archives, other types and malformed cycles", () => {
  assert.deepEqual(parents(all, "Asset", "group"), []);
  assert.deepEqual(parents(all, "Asset", "plant"), [group, subgroup]);
  assert.deepEqual(parents(all, "Expense"), []);
  assert.deepEqual(parents([{...group, parent: "subgroup"}, subgroup], "Asset"), []);
  assert.deepEqual(parents([subgroup], "Asset"), []);
  assert.equal(eligible(account, ["Asset"]), true);
  assert.equal(eligible(group, ["Asset"]), false);
  assert.equal(eligible(account, ["Liability"]), false);
  assert.equal(eligible(archived, ["Asset"]), false);
});

test("chart preserves code identity, blocks duplicate, cycle and group promotion", () => {
  assert.equal(accountError(all, {...account, code: "3"}), undefined);
  assert.equal(accountError(all, account, "plant"), undefined);
  assert.match(accountError(all, {...account, code: " 004 "})!, /in use/);
  assert.match(accountError(all, {...group, parent: "subgroup"}, "group")!, /group/);
  assert.match(accountError(all, {...group, posting: true}, "group")!, /child/);
});

test("balanced accepts repeated lines, variable precision and integers beyond binary safe range", () => {
  const valid = (...amounts: string[]) => balanced(amounts.map(amount => ({amount})));
  assert.ok(valid("0.1", "0.20", "-0.3"));
  assert.ok(valid("9007199254740993.000000000001", "-9007199254740993", "-0.000000000001"));
  assert.ok(!valid("9007199254740993", "-9007199254740992"));
  for (const value of ["", "0", "1e2", "+2", "1.", " 2", "1,23", "NaN", "Infinity"]) assert.ok(!valid(value, "-" + value));
  assert.ok(!valid());
  assert.ok(!valid("1", "-1", "-0.00"));
});

test("a balanced preview with different account assignments or amounts cannot confirm a manual entry", () => {
  const lines = ["12.00", "-12"].map((amount, ordinal) => ({
    uid: String(ordinal), ordinal, label: "Account", account: "account-" + ordinal, amount, description: "Test",
  }));
  const intent: Intent = {kind: "manual", date: "2026-01-21", description: "Test", lines};
  const preview = {...intent, lines, token: "proof", expires: "2026-01-21T18:00:00Z", company: "c", currency: "GBP"};
  assert.ok(validPreview({...preview, lines: [{...lines[0], amount: "12"}, lines[1]]}, intent));
  assert.ok(!validPreview({...preview, lines: [{...lines[0], account: "different"}, lines[1]]}, intent));
  assert.ok(!validPreview({...preview, lines: lines.map((row, i) => ({...row, amount: i ? "-8" : "8"}))}, intent));
  assert.ok(!validPreview({...preview, date: "2026-01-22"}, intent));
});

test("a reviewed tax amount needs an account when positive and cannot exceed supplied tax", () => {
  const tax = {account: "tax", types: [], amount: "20.10", assigned: "20.1000"};
  assert.ok(taxValid(tax));
  assert.ok(taxValid({...tax, fullAmountRequired: true}));
  assert.ok(!taxValid({...tax, assigned: "15.00", fullAmountRequired: true}));
  assert.ok(taxValid({...tax, account: null, assigned: "0"}));
  assert.ok(!taxValid({...tax, account: null}));
  for (const assigned of ["20.10000000001", "-1", "", "2e0"]) assert.ok(!taxValid({...tax, assigned}));
});

test("assignments submit row identities and source revision without display fields or inferred taxes", () => {
  const review: Review = {company: "c", currency: "GBP", source: {kind: "invoice", uid: "i", version: 6, display_name: "Test"},
    editable: true, rows: [{uid: "l", display_name: "Fee", account: "fees", gross: "10.10", types: ["Expense"],
      tax: {amount: "1.20", assigned: "0.50", account: "tax", types: ["Asset"]}}],
    entries: [], funding: null, canPost: false, blockers: []};
  assert.deepEqual(assignmentCommand(review), {kind: "assign", source: {kind: "invoice", uid: "i"}, version: 6,
    funding: null, rows: [{uid: "l", account: "fees", tax: {account: "tax", assigned: "0.50"}}]});
});

test("query scope cannot bleed across companies, currencies or inverted periods", () => {
  const company = {uid: "c", display_name: "Sample", currency: "USD", today: "2026-10-10", periodStart: "2026-10-01"};
  assert.throws(() => checkScope(company, {company: "x", currency: "USD"}));
  assert.throws(() => checkScope(company, {company: "c", currency: "GBP"}));
  assert.ok(validPeriod({through: "2026-10-10"}));
  assert.ok(!validPeriod({from: "2026-10-11", through: "2026-10-10"}));
  assert.ok(!validPeriod({from: "", through: "2026-10-10"}));
});

test("only known ERP sources generate record links", () => {
  assert.equal(link("review", "c", "invoice", "a/b"), "/finance/accounting/review/c/invoice/a%2Fb");
  assert.equal(sourcePath({kind: "movement", uid: "123"}), "/inventory/movements/123");
  assert.throws(() => sourcePath({kind: "constructor" as "payment", uid: "any"}));
  assert.throws(() => sourcePath({kind: "invoice", uid: ".."}));
});

test("optional operations stay independent and previews retain exact adjustment lineage", async () => {
  const {enabledExtension,explanation} = await import("../../src/erp/finance/accounting/model.ts");
  assert.equal(enabledExtension(["finance.assets@v1"],"adjustments"),false);
  assert.equal(enabledExtension(["finance.review@v1"],"assets"),false);
  assert.equal(enabledExtension(["finance.adjustments@v1"],"posted-lines"),true);
  assert.equal(enabledExtension(["finance.accounting@v1"],"grants"),false);
  assert.equal(explanation({reason:"Additional", translations:{de:"Zusätzlich"}},"de-DE"),"Zusätzlich");
  const intent = {kind:"adjustment" as const, uid:"decision",version:2};
  const preview = {adjustment:"decision",token:"token",expires:"2035-01-01",date:"2026-01-01",company:"a",
    currency:"EUR",description:"Review",lines:["20","-20"].map((amount,i)=>({amount,sourceLineUid:"one",
      account:String(i),description:"",label:"Entry",uid:String(i),ordinal:i+1}))};
  assert.ok(validPreview(preview,intent));
  assert.equal(validPreview({...preview,adjustment:"other"},intent),false);
  preview.lines[0].sourceLineUid="two";
  assert.equal(validPreview(preview,intent),false);
});
