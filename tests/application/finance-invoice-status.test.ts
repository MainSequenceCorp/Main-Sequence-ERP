import assert from "node:assert/strict";
import test from "node:test";
import { canReviewCollection, collectionMethod, collectionPreview, invoiceFacts, paymentConfirmation,
  proposedCollection } from "../../src/erp/finance/invoice-status.ts";

const posted = { state: "posted", total: "101.25", allocated: "0" };

const missing = { ...posted, uid: "bill", operating_company_uid: "company", version: 4, kind: "vendor",
  collection_method: null, collection_method_version: 0, collection_method_source: null,
  invoice_file: { artifact_uid: "file", filename: "bill.pdf", sha256: "f".repeat(64), media_type: "application/pdf" } };

test("review requires a writable vendor bill with a PDF and no previous method decision", () => {
  assert.ok(canReviewCollection(missing, true));
  assert.ok(canReviewCollection({ ...missing, state: "draft" }, true));
  assert.ok(!canReviewCollection(missing, false));
  for (const change of [{ kind: "customer" }, { state: "void" }, { invoice_file: null },
    { collection_method_version: 1 }, { collection_method: "cash" }, { collection_method_version: undefined },
    { collection_method: undefined }, { collection_method_source: undefined }, { operating_company_uid: "" },
    { invoice_file: { ...missing.invoice_file, media_type: "image/png" } }]) {
    assert.ok(!canReviewCollection({ ...missing, ...change }, true));
  }
});

test("Finance determines the method and the preview must match this bill and both versions", () => {
  assert.deepEqual(collectionPreview(missing, "operation"), { action: "backfill", request_uid: "operation",
    expected_invoice_version: 4, expected_version: 0, operating_company_uid: "company", execute: false });
  const ready = { status: "ready", invoice_uid: missing.uid, invoice_version: 4, collection_method_version: 0,
    collection_method: null, collection_method_source: null, proposed_method: "automatic_charge" };
  assert.equal(proposedCollection(missing, ready), "Automatic charge");
  for (const change of [{ status: "unknown" }, { status: "preserved" }, { invoice_uid: "elsewhere" },
    { invoice_version: 3 }, { collection_method_version: 1 }, { collection_method: "cash" },
    { collection_method_source: "manual" }, { proposed_method: "unsupported" }, { proposed_method: null }]) {
    assert.equal(proposedCollection(missing, { ...ready, ...change }), null);
  }
});

test("accounting, collection instructions and payment are separate facts", () => {
  for (const state of ["draft", "posted"]) {
    const row = { ...posted, state, collection_method: "automatic_charge" };
    const detail = { ...row, remaining: row.total, payment_status: "unpaid" };
    assert.deepEqual(invoiceFacts(row), invoiceFacts(detail));
    assert.deepEqual(invoiceFacts(detail).map(f => f.value),
      [state === "posted" ? "Posted" : "Draft", "Automatic charge", "Payment unconfirmed"]);
  }
  for (const missing of [undefined, null, "", "unrecognized", true]) {
    assert.equal(collectionMethod(missing), "Not recorded");
  }
  assert.equal(paymentConfirmation({ ...posted, state: "void", remaining: "0" }), "Not applicable");
});

test("the collection method survives a payment and its reversal without changing the accounting state", () => {
  for (const [collection_method, label] of Object.entries({
    automatic_charge: "Automatic charge", direct_debit: "Direct debit", bank_transfer: "Bank transfer",
    card: "Card", cash: "Cash",
  })) {
    const row = { ...posted, collection_method };
    for (const [allocated, expected] of [["0", "Payment unconfirmed"], ["1", "Partially paid"],
      [row.total, "Paid"], ["0", "Payment unconfirmed"]]) {
      assert.deepEqual(invoiceFacts({ ...row, allocated }).map(f => f.value), ["Posted", label, expected]);
    }
  }
});

test("the client never guesses the method from invoice text, posting policy or settlement", () => {
  const bill = { ...posted, notes: "Automatic charge", due_date: "2026-10-31", automatic_posting: true,
    snapshot: { collection_method: "automatic_charge" }, allocated: posted.total, payment_status: "paid" };
  assert.deepEqual(invoiceFacts(bill).map(f => f.value), ["Posted", "Not recorded", "Paid"]);
  for (const method of ["automatic", "Automatic charge", "paid", "unknown", "constructor", ["card"], {}]) {
    assert.equal(collectionMethod(method), "Not recorded");
  }
});

test("only positive, consistent allocations confirm payment, including after reversal", () => {
  const full = { ...posted, allocated: "101.2500" };
  const partial = { ...posted, allocated: "101.249999999999" };
  assert.equal(paymentConfirmation(partial), "Partially paid");
  assert.equal(paymentConfirmation({ ...partial, remaining: "0.000000000001", payment_status: "partial" }), "Partially paid");
  assert.equal(paymentConfirmation(full), "Paid");
  assert.equal(paymentConfirmation({ ...full, payment_status: "paid", remaining: "0.00" }), "Paid");
  assert.equal(paymentConfirmation({ ...full, allocated: "0" }), "Payment unconfirmed");
  for (const data of [
    { ...full, state: "draft" }, { ...full, remaining: "1.00" }, { ...full, payment_status: "unpaid" },
    { ...partial, payment_status: "paid" }, { ...posted, total: "0" },
    ...["101.26", "-1", "", "1e2", "0.0000000000001", "unknown"].map(allocated => ({ ...posted, allocated })),
  ]) assert.equal(paymentConfirmation(data), "Payment unconfirmed");
});
