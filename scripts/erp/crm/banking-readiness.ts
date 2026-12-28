const reconciliation = "/api/finance/v1/bank-movements/{movement_uid}/reconciliation/";
const settlement = ["vendor-candidates/", "vendor-settlement/"];
const banking = ["vendor-directory/", "vendor-assignment/", ...settlement];
const isObject = (value: unknown) => value !== null && typeof value === "object" && !Array.isArray(value);
type Bootstrap = { modules: { key: string; provisioned: boolean; active: boolean; can_access: boolean }[] };
type Catalog = { connectors: { key: string; enabled?: boolean }[] };
type OpenApi = { openapi: string; paths: Record<string, { post?: unknown }> };

// Shared by the launcher, Vite and the port check. Never send a business
// command, follow a redirect, or print an API response body in startup logs.
export async function checkBanking(port: number, { financeIncluded = true, timeoutMs = 10_000 } = {}) {
  if (!Number.isInteger(port) || port < 1 || port > 65535) throw new Error("Expected a loopback API port from 1 to 65535.");
  const origin = `http://127.0.0.1:${port}`;
  const signal = AbortSignal.timeout(timeoutMs);
  const skip = (reason: string) => ({ ready: true, message: `Banking check skipped (${reason}).` });
  if (!financeIncluded) return skip("Finance excluded from the site");
  async function read<T>(endpoint: string): Promise<T> {
    const response = await fetch(origin + endpoint, { method: "GET", signal, redirect: "error" })
      .catch(() => { throw new Error(`${endpoint} unavailable`); });
    if (!response.ok) throw new Error(`${endpoint} returned HTTP ${response.status}`);
    return response.json().catch(() => { throw new Error(`${endpoint} returned invalid JSON`); }) as Promise<T>;
  }
  const retry = `Retry with node scripts/erp/crm/check-banking.mjs ${port}.`;
  try {
    const bootstrap = await read<Bootstrap>("/api/erp/v1/bootstrap/");
    if (!Array.isArray(bootstrap?.modules) || !bootstrap.modules.every(item => typeof item?.key === "string")) {
      throw new Error("invalid ERP bootstrap modules");
    }
    const module = bootstrap.modules.find(item => item.key === "finance");
    if (module && [module.provisioned, module.active, module.can_access].some(value => typeof value !== "boolean")) {
      throw new Error("invalid Finance activation");
    }
    // Hidden sidebar entries still allow direct Finance links.
    if (!module?.provisioned) return skip("Finance unprovisioned");
    if (!module.active) return skip("Finance disabled");
    if (!module.can_access) return skip("Finance access denied");

    const catalog = await read<Catalog>("/api/erp/v1/connector-catalog/");
    if (!Array.isArray(catalog?.connectors) || !catalog.connectors.every(item => typeof item?.key === "string")) {
      throw new Error("invalid ERP connector catalog");
    }
    const connector = catalog.connectors.find(item => item.key === "banking");
    if (connector && typeof connector.enabled !== "boolean") throw new Error("Banking activation unknown");
    if (!connector?.enabled) {
      // Posting a previously saved debit does not require the connector.
      const finance = await read<{ capabilities: string[] }>("/api/finance/v1/ready/");
      if (!Array.isArray(finance?.capabilities) || !finance.capabilities.every(value => typeof value === "string")) {
        throw new Error("invalid Finance capabilities");
      }
      if (!finance.capabilities.includes("finance.post")) return skip("Banking off and no Finance posting access");
    }
    const operations = connector?.enabled ? banking : settlement;
    const scope = connector?.enabled ? "Banking" : "Finance settlement (Banking off)";
    const schema = await read<OpenApi>("/openapi.json");
    if (typeof schema?.openapi !== "string" || !schema.openapi.startsWith("3.") || !isObject(schema.paths)) {
      throw new Error("invalid OpenAPI 3 document");
    }
    const missing = operations.map(action => reconciliation + action).filter(route => !isObject(schema.paths[route]?.post));
    if (missing.length) {
      return { ready: false, message: [
        `${scope} incompatible with ERP API at ${origin}. Missing operations:`,
        ...missing.map(route => `  POST ${route}`),
        "Check ERP_LOCAL_API_CHECKOUT and the running API port. Restart with an ERP API revision that provides these operations.",
        retry,
      ].join("\n") };
    }
    return { ready: true, message: `${scope}: all ${operations.length} required vendor POST operations found at ${origin}.` };
  } catch (error) {
    const reason = signal.aborted ? `timeout after ${timeoutMs} ms` : error instanceof Error ? error.message : "request failed";
    return { ready: false, message: `Banking compatibility unverified at ${origin} (${reason}). Check ERP API access and /openapi.json. ${retry}` };
  }
}

export function stackStatus(siteUrl: string, { ready, tauReady, bankingReady }: {
  ready: boolean; tauReady: boolean; bankingReady: boolean;
}) {
  const problems = [];
  if (!ready) problems.push("backend not ready");
  if (!tauReady) problems.push("Tau not ready");
  if (!bankingReady) problems.push("Banking or Finance vendor operations unavailable or unverified");
  return problems.length
    ? `ERP frontend remains available: ${siteUrl} (${problems.join(", ")})`
    : `ERP local stack is ready: ${siteUrl}`;
}
