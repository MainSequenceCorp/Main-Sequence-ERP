import { crmErrorDetail } from "../../../src/erp/crm/api-error.ts";

/** A failed readiness probe is a diagnostic result, not a process-lifecycle error. */
export async function probeBootstrap(url, { timeoutMs = 100_000, fetchResponse = fetch } = {}) {
  const signal = AbortSignal.timeout(timeoutMs);
  try {
    const response = await fetchResponse(url, { signal });
    const payload = await response.json().catch(error => {
      if (signal.aborted) throw error;
      return null;
    });
    if (response.ok && payload?.readiness?.status === "ready") {
      return { ready: true, message: `Vite to CRM API: ready (bootstrap HTTP ${response.status})` };
    }
    const { message, code } = crmErrorDetail(payload, response.status,
      response.ok ? "CRM bootstrap did not confirm readiness." : undefined);
    return { ready: false, message: `CRM bootstrap HTTP ${response.status}${code ? ` (${code})` : ""}: ${message}` };
  } catch (error) {
    return { ready: false, message: signal.aborted
      ? `CRM bootstrap did not complete within ${timeoutMs / 1000} seconds. No complete backend response was received.`
      : `CRM bootstrap request failed: ${error instanceof Error ? error.message : "No backend response received"}.` };
  }
}
