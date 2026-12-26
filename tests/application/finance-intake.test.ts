import assert from "node:assert/strict";
import test from "node:test";
import {
  choices, confirmed, documentContract, exportCitation, exportContract, exportPath, operationPath, pathFor,
  queryFor, statementContract, validatePage, type Item, type Scope,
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

const { page: _page, ...occurrence } = statement;
const account = { bank_account_uid: "card", source: "export" } as const;
const csv = { ...occurrence, contract: exportContract, source_format: "csv", coverage: "partial",
  csv_record: 2, json_pointer: null, account_kind: "credit_card", evidence_uid: "evidence" } satisfies Item;
const json = { ...csv, source_format: "json", csv_record: null, json_pointer: "/bank~1card/0" } satisfies Item;

test("export requests use the account and movement only, with independent statement and export contracts", () => {
  const scoped = { ...account, movement_uid: "m1" };
  assert.equal(pathFor(account), exportPath);
  assert.equal(operationPath(account), "/api/finance/v1/intake/operations/");
  assert.deepEqual(queryFor(scoped), { bank_account_uid: "card", movement_uid: "m1" });
  const page = { contract: exportContract, items: [csv], page_index: 0, has_next: false };
  assert.equal(validatePage(page, account, 0), page);
  assert.throws(() => validatePage(page, scoped, 0));
  assert.throws(() => validatePage(page, { bank_account_uid: "card" }, 0));
  assert.throws(() => validatePage(page, { ...account, bank_account_uid: "other" }, 0));
  assert.throws(() => validatePage({ ...page, items: [statement] }, account, 0));
});

test("source locations must be authorized and valid, never inferred from an ordinal", () => {
  const read = (item: unknown) => validatePage({
    contract: exportContract, items: [item as Item], page_index: 0, has_next: false,
  }, account, 0);
  assert.equal(exportCitation(csv), "CSV record 2");
  assert.equal(exportCitation(json), "JSON path /bank~1card/0");
  const privateRow = { ...json, evidence_uid: null, json_pointer: null };
  read(privateRow);
  assert.equal(exportCitation(privateRow), "JSON entry 7 · Location private");
  for (const json_pointer of ["/0", "/x~0y/1", "/nested/0/items/23", "/" + "𐐀".repeat(509) + "/0"]) {
    read({ ...json, json_pointer });
  }
  read({ ...csv, account_kind: "bank", evidence_uid: null, csv_record: 2_147_483_647 });
  for (const json_pointer of ["$.items[0]", "/rows/01", "0", "/-1", "/rows/*", "/~3/4", "/a\n/0", "/" + "x".repeat(511) + "/0"]) {
    assert.throws(() => read({ ...json, json_pointer }));
  }
  for (const invalid of [{ ...json, evidence_uid: null }, { ...json, csv_record: 2 }, { ...csv, page: 1 },
    { ...csv, csv_record: 0 }, { ...csv, coverage: "complete" }, { ...csv, row_locator: -1 },
    { ...csv, account_kind: "other" }, { ...csv, evidence_uid: " " }, { ...csv, csv_record: 2_147_483_648 },
    { ...json, row_locator: 2_147_483_648 }]) {
    assert.throws(() => read(invalid));
  }
});

test("export recovery must prove the same occurrence and the approved match", () => {
  const saved = { ...json, version: 2, outcome: "linked", movement_uid: "m2", movement_version: 2 };
  assert.ok(confirmed(json, saved, account, "link", "m2"));
  for (const change of [{ evidence_uid: "another" }, { row_locator: 2 }, { json_pointer: "/bank~1card/1" },
    { movement_version: 3 }, { version: 1 }, { entry_kind: "refund" }]) {
    assert.ok(!confirmed(json, { ...saved, ...change }, account, "link", "m2"));
  }
  assert.ok(!confirmed(csv, saved, account, "link", "m2"));
  assert.ok(confirmed(csv, { ...csv, version: 2, outcome: "separate", movement_uid: "other", movement_version: 1 },
    account, "separate", ""));
});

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
