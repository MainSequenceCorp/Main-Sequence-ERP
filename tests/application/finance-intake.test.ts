import assert from "node:assert/strict";
import test from "node:test";
import {
  choices, confirmed, documentContract, statementContract, validatePage, type Item, type Scope,
} from "../../src/erp/finance/intake.ts";

const invoice = { contract: documentContract, receipt_uid: "scan", version: 1, source: "drive",
  operating_company_uid: "company", operating_company_display_name: "Test Bikes", reference: "A-104",
  status: "review", occurred_at: null, target_uid: null, target_kind: null, target_version: null, original_confirmed: false,
  differences: ["original"], actions: ["link", "separate", "defer"],
  candidates: [{ target_uid: "bill", target_kind: "invoice", display_name: "A-104", version: 4 }] } satisfies Item;
const linked = { ...invoice, status: "linked", target_kind: "invoice", target_uid: "bill", target_version: 4, version: 2 } satisfies Item;
const scope: Scope = { review: true };
const statement = { contract: statementContract, receipt_uid: "entry", version: 1, bank_account_uid: "card",
  movement_uid: null, movement_version: null, origin: "user_upload", entry_kind: "purchase", signed_amount: "-30.00",
  currency_code: "EUR", booking_date: "2026-12-01", page: 2, row_locator: 7, reason: null,
  outcome: "review", actions: ["link", "separate"], candidates: [1, 2].map(n => ({
    movement_uid: "m" + n, display_name: "Card •1234", version: n, origin: "user_upload",
    page: 1, row_locator: n, signed_amount: "-30.00", currency_code: "EUR", booking_date: "2026-12-01",
  })) } satisfies Item;

test("history requires the requested contract, company, target kind, target ID and page", () => {
  const history: Scope = { target_kind: "invoice", target_uid: "bill", company: "company" };
  const page = { contract: documentContract, items: [linked], page_index: 0, has_next: false };
  assert.equal(validatePage(page, history, 0), page);
  assert.throws(() => validatePage(page, history, 1));
  assert.throws(() => validatePage({ ...page, contract: statementContract }, history, 0));
  assert.throws(() => validatePage({ ...page, items: [linked, linked] }, history, 0));
  for (const change of [{ company: "different" }, { target_kind: "expense" as const }, { target_uid: "other" }]) {
    assert.throws(() => validatePage(page, { ...history, ...change }, 0));
  }
});

test("a recovered decision must match the delivery, source, company, version, action and target", () => {
  const matches = (reply: Item) => confirmed(invoice, reply, scope, "link", "bill");
  assert.ok(matches(linked));
  for (const change of [{ version: 1 }, { receipt_uid: "other" }, { status: "separate" },
    { source: "inbox" as const }, { operating_company_uid: "different" },
    { target_kind: "expense" as const }, { target_uid: "other" }]) assert.ok(!matches({ ...linked, ...change }));
  assert.ok(!matches(statement));
  assert.ok(confirmed(invoice, { ...invoice, version: 2, status: "deferred" }, scope, "defer", ""));
  assert.ok(confirmed(invoice, { ...linked, status: "separate", target_uid: "distinct" }, scope, "separate", ""));
});

test("equal amounts require distinguishable evidence and the selected account and movement", () => {
  assert.equal(choices(statement).length, 2);
  assert.deepEqual(choices(statement)[1].fields, { movement_uid: "m2", expected_movement_version: 2 });
  assert.deepEqual(choices({ ...statement, candidates: statement.candidates.map(c => ({ ...c, row_locator: 1 })) }), []);
  const result = { ...statement, version: 2, outcome: "linked", movement_uid: "m2", movement_version: 2 };
  const account = { bank_account_uid: "card" };
  assert.ok(confirmed(statement, result, account, "link", "m2"));
  assert.ok(!confirmed(statement, result, account, "link", "m1"));
  assert.ok(!confirmed(statement, { ...result, row_locator: 1 }, account, "link", "m2"));
  assert.ok(!confirmed(statement, { ...result, movement_version: 3 }, account, "link", "m2"));
  assert.ok(!confirmed(statement, result, { bank_account_uid: "wrong" }, "link", "m2"));
  assert.ok(!confirmed(statement, result, account, "separate", ""));
});
