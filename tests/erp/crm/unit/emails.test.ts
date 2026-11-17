import test from "node:test";
import assert from "node:assert/strict";
import { safeEmailUrl } from "../../../../src/erp/crm/emails/types.ts";

test("email source links admit HTTPS and reject executable, relative and credential URLs", () => {
  for (const value of [null, "javascript:alert(1)", "data:text/html,<script>alert(1)</script>", "/emails/secret", "http://mail.google.com", "https://user:secret@mail.google.com/"]) {
    assert.equal(safeEmailUrl(value), undefined, String(value));
  }
  const gmail = "https://mail.google.com/mail/?authuser=owner%40example.com#search/rfc822msgid%3Afixture";
  assert.equal(safeEmailUrl(gmail), gmail);
});
