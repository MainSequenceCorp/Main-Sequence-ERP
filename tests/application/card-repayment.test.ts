import test from "node:test";
import assert from "node:assert/strict";
import {
  asBooking, decision, optionsFor, reflects, repaymentContract, sides, validReview, verifies,
  type Leg, type Review, type Transfer,
} from "../../src/erp/finance/card-repayment.ts";

const uid = (n: number) => "10000000-0000-4000-8000-00000000000" + n;
const debit: Leg = {
  movement_uid: uid(1), version: 3, bank_account_uid: uid(2), display_name: "Operating •1234",
  account_kind: "bank", entry_kind: "debit", booking_date: "2026-12-01",
  signed_amount: "-50.00", currency_code: "EUR", state: "needs_review", source_label: "CSV record 2",
};
const repayment: Leg = {
  ...debit, movement_uid: uid(3), version: 1, bank_account_uid: uid(4), display_name: "Card •4321",
  booking_date: "2026-12-08", signed_amount: "50", entry_kind: "repayment", account_kind: "credit_card",
  state: "unmatched", source_label: "JSON entry 5",
};
const review: Review = { contract: repaymentContract, movement: debit, candidates: [repayment],
  page_index: 0, has_next: false, actions: ["confirm"], reason: null, transfer: null };
const attempt = { debit, repayment, reason: "Checked both bookings", request: uid(5), undo: null };
const linked = (row: Leg) => ({ ...row, state: "internal_transfer", version: row.version + 1 });
const match: Transfer = { contract: repaymentContract, transfer_uid: uid(6), version: 1, status: "confirmed",
  reason: attempt.reason, debit: linked(debit), repayment: linked(repayment) };

test("either side can initiate one match with explicit versions and a separate undo", () => {
  assert.ok(validReview(review, asBooking(debit), 0));
  assert.ok(validReview({ ...review, movement: repayment, candidates: [debit] }, asBooking(repayment), 0));
  assert.deepEqual(sides(repayment, debit), { debit, repayment });
  assert.deepEqual(decision(attempt), { request_uid: uid(5), expected_debit_version: 3, expected_repayment_version: 1,
    reason: attempt.reason, debit_uid: uid(1), repayment_uid: uid(3) });
  assert.ok(verifies(attempt, match));
  const undo = { undo: match, reason: "Incorrect card", request: uid(7), debit: match.debit, repayment: match.repayment };
  assert.deepEqual(decision(undo), { request_uid: uid(7), expected_debit_version: 4, expected_repayment_version: 2,
    expected_version: 1, reason: "Incorrect card" });
  const undone: Transfer = { ...match, version: 2, status: "undone", reason: undo.reason,
    debit: { ...debit, version: 5 }, repayment: { ...repayment, version: 3 } };
  assert.ok(verifies(undo, undone));
  assert.ok(!verifies(undo, { ...undone, transfer_uid: uid(8) }));
  assert.ok(!verifies(undo, { ...undone, repayment: match.repayment }));
});

test("reject switched accounts, dates beyond seven days, mismatched signs, currency and precise decimals", () => {
  for (const change of [{ movement_uid: debit.movement_uid }, { bank_account_uid: debit.bank_account_uid },
    { signed_amount: "50.000000000000001" }, { signed_amount: "-50" }, { booking_date: "2026-12-09" },
    { booking_date: "2026-11-31" }, { state: "internal_transfer" }, { account_kind: "bank" as const },
    { currency_code: "USD" }, { entry_kind: "refund" }, { entry_kind: "fee" }, { entry_kind: "reversal" },
    { display_name: uid(4) }, { version: 0 }]) {
    assert.equal(validReview({ ...review, candidates: [{ ...repayment, ...change }] }, asBooking(debit), 0), false);
  }
  assert.ok(!validReview(review, asBooking(repayment), 0));
  assert.ok(!validReview(review, asBooking(debit), 1));
  assert.ok(!validReview({ ...review, candidates: [repayment, repayment] }, asBooking(debit), 0));
  assert.ok(!validReview({ ...review, actions: ["undo"] }, asBooking(debit), 0));
});

test("same amounts require distinct references, never a default winner", () => {
  const other = { ...repayment, movement_uid: uid(8) };
  assert.deepEqual(optionsFor([repayment, other]), []);
  const choices = optionsFor([repayment, { ...other, source_label: "JSON entry 6" }]);
  assert.equal(choices.length, 2);
  assert.notEqual(choices[0].subtitle, choices[1].subtitle);
});

test("recovery requires the exact pair, unchanged facts and the same result from both accounts", () => {
  for (const change of [{ movement_uid: uid(8) }, { version: 1 }, { bank_account_uid: uid(9) },
    { state: "unmatched" }, { signed_amount: "52.00" }, { booking_date: "2026-12-05" }]) {
    assert.ok(!verifies(attempt, { ...match, repayment: { ...match.repayment, ...change } }));
  }
  for (const movement of [match.repayment, match.debit]) {
    const view: Review = { ...review, movement, candidates: [], transfer: match, actions: ["undo"] };
    assert.ok(validReview(view, asBooking(movement), 0));
    assert.ok(reflects(view, match));
    assert.ok(!reflects(view, { ...match, transfer_uid: uid(9) }));
    assert.ok(!validReview({ ...view, transfer: null }, asBooking(movement), 0));
  }
});
