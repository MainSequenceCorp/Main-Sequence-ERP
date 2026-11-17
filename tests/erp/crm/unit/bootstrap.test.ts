import assert from "node:assert/strict";
import test from "node:test";
import { probeBootstrap } from "../../../../scripts/erp/crm/bootstrap-probe.mjs";
import { crmErrorDetail } from "../../../../src/erp/crm/api-error.ts";
import { hostedBridgeReplyTimeoutMs, isUnmatchedIframeReply } from "../../../../src/platform/command-center/iframe-session.ts";

test("late iframe replies are rejected diagnostics, not session revocations", () => {
  assert.ok(hostedBridgeReplyTimeoutMs > 120_000 && hostedBridgeReplyTimeoutMs <= 130_000);
  for (const kind of ["FastAPI credential", "FastAPI WebSocket", "platform"]) {
    for (const answer of ["response", "error"]) {
      assert.equal(isUnmatchedIframeReply(`Rejected unmatched static-site ${kind} ${answer}.`), true);
    }
  }
  for (const message of [
    "Rejected malformed static-site iframe message.",
    "Rejected insecure static-site FastAPI WebSocket response.",
    "Static-site iframe payload exceeds the configured limit.",
    "The static-site FastAPI state listener failed.",
    "access_denied", "authentication-failed", "forbidden", "unknown protocol failure",
  ]) assert.equal(isUnmatchedIframeReply(message), false);
});

const failure = {
  error: { code: "CRM_NOT_READY", message: "CRM setup is incomplete." },
  readiness: { status: "not_ready", checks: [
    { id: "catalog", status: "failed", message: "Main Sequence MetaTable catalog did not respond within 75 seconds." },
    { id: "policy", status: "ready", message: "Connected" },
  ] },
};
const url = "http://127.0.0.1:1/api/crm/v1/bootstrap/";

test("a bootstrap failure returns a non-fatal result with the backend's code and failed check", async () => {
  const result = await probeBootstrap(url, { fetchResponse: async () => Response.json(failure, { status: 503 }) });
  assert.equal(result.ready, false);
  assert.match(result.message, /HTTP 503 \(CRM_NOT_READY\): CRM setup is incomplete/);
  assert.match(result.message, /catalog: Main Sequence MetaTable catalog did not respond within 75 seconds/);
  assert.doesNotMatch(result.message, /policy: Connected/);
  // An unavailable backend is not a terminal process state: another probe can recover.
  const recovered = await probeBootstrap(url, { fetchResponse: async () => Response.json({ readiness: { status: "ready" } }) });
  assert.equal(recovered.ready, true);
});

test("an actual elapsed bootstrap deadline resolves without throwing or claiming API reachability", async () => {
  const result = await probeBootstrap(url, { timeoutMs: 20, fetchResponse: (_url, { signal }) => new Promise((_resolve, reject) => {
    const pending = setTimeout(() => reject(new Error("The probe did not abort")), 1000);
    signal.addEventListener("abort", () => { clearTimeout(pending); reject(signal.reason); }, { once: true });
  }) });
  assert.equal(result.ready, false);
  assert.match(result.message, /did not complete within 0.02 seconds/);
  assert.match(result.message, /No complete backend response/);
  assert.doesNotMatch(result.message, /is reachable|ready \(bootstrap/);
});

test("HTTP 200 with failed readiness is not reported as a ready stack", async () => {
  const result = await probeBootstrap(url, { fetchResponse: async () => Response.json(failure) });
  assert.equal(result.ready, false);
  assert.match(result.message, /catalog: Main Sequence MetaTable catalog/);
});

test("the deadline also covers a response body that stalls after HTTP headers", async () => {
  const result = await probeBootstrap(url, { timeoutMs: 20, fetchResponse: async (_url, { signal }) => ({
    ok: false, status: 503,
    json: () => new Promise((_resolve, reject) => {
      const pending = setTimeout(() => reject(new Error("The body did not abort")), 1000);
      signal.addEventListener("abort", () => { clearTimeout(pending); reject(signal.reason); }, { once: true });
    }),
  }) });
  assert.equal(result.ready, false);
  assert.match(result.message, /No complete backend response was received/);
});

test("non-JSON upstream errors retain their status without exposing raw HTML or tracebacks", async () => {
  const result = await probeBootstrap(url, { fetchResponse: async () => new Response("<html>PRIVATE_TRACE</html>", { status: 502 }) });
  assert.equal(result.ready, false);
  assert.match(result.message, /HTTP 502/);
  assert.doesNotMatch(result.message, /PRIVATE_TRACE|<html>/);
});

test("network failure is diagnostic and public error extraction tolerates malformed bodies", async () => {
  const result = await probeBootstrap(url, { fetchResponse: async () => { throw new Error("fetch failed"); } });
  assert.equal(result.ready, false);
  assert.match(result.message, /request failed: fetch failed/);
  for (const body of [null, [], "bad", { error: "bad", readiness: { status: "not_ready", checks: [null, 1, {}, { id: "catalog", status: "failed" }] } }]) {
    assert.deepEqual(crmErrorDetail(body, 503), { message: "CRM request failed (503)." });
  }
  assert.deepEqual(crmErrorDetail({ detail: "Local sign-in is unavailable", trace: "PRIVATE_TRACE" }, 401), { message: "Local sign-in is unavailable" });
});
