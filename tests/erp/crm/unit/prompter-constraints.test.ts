import assert from "node:assert/strict";
import test from "node:test";
import { characterCount, draftViolations } from "../../../../src/erp/crm/records/prompter-constraints.ts";

test("preview counts Unicode code points and independent optional limits", () => {
  assert.equal(characterCount("😀é\n "), 4);
  assert.deepEqual(draftViolations("😀é\n ", null, { max_characters: 4, max_subject_characters: 1 }), []);
  assert.deepEqual(draftViolations("😀é\n x", "😀ab", { max_characters: 4, max_subject_characters: 2 }), [
    { field: "text", code: "max_characters_exceeded", actual: 5, limit: 4 },
    { field: "subject", code: "max_characters_exceeded", actual: 3, limit: 2 },
  ]);
  assert.deepEqual(draftViolations("A long unchanged legacy draft", null, {}), []);
  assert.equal(draftViolations("x".repeat(32769), null, {})[0].limit, 32768);
});
