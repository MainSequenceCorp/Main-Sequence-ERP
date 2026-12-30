import test from "node:test";
import assert from "node:assert/strict";
import {
  enabledIntake, intakeContract as contract, matchesUpload, matchesSync, pageSize, uploadCommand,
  verifyPage, type Capabilities, type Revision,
} from "../../src/erp/base/documents.ts";

const company = crypto.randomUUID();
const other = crypto.randomUUID();
const access: Capabilities = { contract, can_upload: true, enabled: true,
  companies: [{ uid: company, display_name: "Alpine Films" }],
  media_types: ["image/jpeg", "application/pdf", "text/html"], max_bytes: 3000000 };
const file = new File(["test"], "private-original.pdf", {type: "application/pdf"});
const head: Revision = { contract, operating_company_uid: company, document_uid: crypto.randomUUID(),
  version: 3, revision: 2, is_head: true, source: "upload", display_name: "Document 9", media_type: file.type,
  byte_length: file.size, created_at: "2026-12-30T12:23:02Z", status: "queued", can_sync: true, can_replace: true,
  retry_after: null };
const old = { ...head, version: 8, revision: 1, is_head: false, can_sync: false, can_replace: false };
const page = (...items: Revision[]) => ({contract, items, page_index: 0, page_size: pageSize, total: items.length});

test("Base intake only enables trusted, bounded file formats and unambiguous companies", () => {
  assert.equal(enabledIntake({...access, enabled: false}), undefined);
  assert.equal(enabledIntake({...access, contract: "future" as typeof contract}), undefined);
  assert.equal(enabledIntake(access)?.max_bytes, 2000000);
  assert.deepEqual(enabledIntake(access)?.media_types, ["application/pdf", "image/jpeg"]);
  assert.equal(enabledIntake({...access, media_types: ["text/html"]})?.can_upload, false);
  assert.throws(() => enabledIntake({...access, companies: [{uid: company, display_name: other}]}));
  assert.throws(() => enabledIntake({...access, companies: [...access.companies, {uid: other, display_name: "Alpine Films"}]}));
});

test("heads, pagination and history reject mixed identities, missing versions and out-of-order results", () => {
  assert.ok(verifyPage(page(head), company, 0));
  assert.ok(verifyPage(page(head, old), company, 0, head));
  assert.throws(() => verifyPage(page(head), other, 0));
  assert.throws(() => verifyPage(page(head), company, 1));
  assert.throws(() => verifyPage(page(old), company, 0));
  assert.throws(() => verifyPage(page(head, head), company, 0));
  assert.throws(() => verifyPage(page(old, head), company, 0, head));
  assert.throws(() => verifyPage(page(head, {...old, can_sync: true}), company, 0, head));
  assert.throws(() => verifyPage(page(head, {...old, document_uid: other}), company, 0, head));
  assert.throws(() => verifyPage(page({...head, retry_after: -30}), company, 0));
  assert.throws(() => verifyPage(page({...head, status: "succeeded"}), company, 0));
  assert.throws(() => verifyPage(page({...head, display_name: head.document_uid}), company, 0));
  const later = { ...page(old), page_index: 1, total: pageSize + 1 };
  assert.ok(verifyPage(later, company, 1, head));
  assert.throws(() => verifyPage({...later, total: pageSize + 2}, company, 1, head));
});

test("only file bytes and a scoped head guard go into the new upload or replacement", () => {
  const cmd = uploadCommand(company, file, "dGVzdA==");
  assert.match(cmd.request_uid, /^[0-9a-f-]{36}$/);
  assert.deepEqual(cmd, { request_uid: cmd.request_uid, operating_company_uid: company,
    media_type: "application/pdf", content_base64: "dGVzdA==", expected_head_revision: 0 });
  const next = uploadCommand(company, file, "dGVzdA==", head);
  assert.notEqual(next.request_uid, cmd.request_uid);
  assert.equal(next.document_uid, head.document_uid);
  assert.equal(next.expected_head_revision, 2);
  assert.throws(() => uploadCommand(company, file, "", old));
  assert.throws(() => uploadCommand(other, file, "", head));
  assert.throws(() => uploadCommand(company, file, "", {...head, can_replace: false}));
});

test("a replay can identify an older revision but a different company or document cannot confirm a write", () => {
  assert.ok(matchesUpload(old, company, file));
  assert.ok(matchesUpload({...head, status: "duplicate", revision: 3, can_sync: false}, company, file, head));
  assert.ok(!matchesUpload({...head, revision: 3, document_uid: other}, company, file, head));
  assert.ok(!matchesUpload(old, other, file));
  assert.ok(!matchesUpload({...old, source: "artifact"}, company, file));
  assert.ok(!matchesUpload({...old, byte_length: 10}, company, file));
  assert.ok(matchesSync({...head, version: 4, status: "review", can_sync: false}, head));
  assert.ok(!matchesSync({...head, version: 2}, head));
  assert.ok(!matchesSync({...head, document_uid: other}, head));
  assert.ok(!matchesSync({...head, operating_company_uid: other}, head));
  assert.ok(!matchesSync(old, head));
});
