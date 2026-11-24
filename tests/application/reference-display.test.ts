import assert from "node:assert/strict";
import test from "node:test";
import { normalizeDisplayName, recordDisplayName } from "../../src/erp/reference-display.ts";

const uid = "c98a02e0-5f6a-4c23-93b7-143b5542f497";

test("record references prefer the canonical display name and accept legacy names", () => {
  assert.equal(recordDisplayName({ uid, display_name: "  North Branch  ", name: "Old name" }), "North Branch");
  assert.equal(recordDisplayName({ uid, display_name: uid, name: "", title: "Saved budget" }), "Saved budget");
  assert.equal(recordDisplayName({ uid, code: "EUR" }), "EUR");
});

test("record references reject missing labels and internal identifiers", () => {
  assert.equal(recordDisplayName({ uid, name: uid.toUpperCase() }), undefined);
  assert.equal(recordDisplayName({ uid: "record-42", title: "record-42" }), undefined);
  assert.equal(recordDisplayName({ uid, display_name: null, name: " undefined " }), undefined);
  assert.equal(recordDisplayName({ uid, display_name: "Unnamed record", name: uid }), undefined);
  assert.equal(normalizeDisplayName("urn:uuid:" + uid), undefined);
  assert.equal(normalizeDisplayName(undefined, uid), undefined);
});

test("record references reject UUIDs and their own shortened IDs in otherwise readable labels", () => {
  assert.equal(normalizeDisplayName("Organization " + uid), undefined);
  assert.equal(normalizeDisplayName(uid.replaceAll("-", "")), undefined);
  assert.equal(normalizeDisplayName("Organization c98a02e0", uid), undefined);
  assert.equal(normalizeDisplayName("Company · 5542f497", uid), undefined);
  assert.equal(recordDisplayName({ uid, display_name: "Record c98a02e0", name: "Northstar Studio" }), "Northstar Studio");
  assert.equal(normalizeDisplayName("Northstar 20260101 GmbH", uid), "Northstar 20260101 GmbH");
});
