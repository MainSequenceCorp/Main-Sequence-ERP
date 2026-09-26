import assert from "node:assert/strict";
import test from "node:test";
import { localTauMessage, localTauResponseText } from "../src/local-tau.ts";

test("local Tau uses A2A requester role and text parts", () => {
  assert.deepEqual(localTauMessage("context-1", "Hello", "message-1"), {
    message: { messageId: "message-1", contextId: "context-1", role: "ROLE_REQUESTER", parts: [{ text: "Hello" }] },
  });
  assert.equal(localTauResponseText({ message: { role: "ROLE_RESPONDER", parts: [{ text: "First" }, { text: "Second" }] } }), "First\nSecond");
  assert.throws(() => localTauResponseText({ task: {} }), /no message/);
});
