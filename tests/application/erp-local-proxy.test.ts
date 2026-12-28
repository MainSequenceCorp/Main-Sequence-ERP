import assert from "node:assert/strict";
import test from "node:test";

test("Reporting and Commerce use the shared ERP proxy even with legacy module origins", async t => {
  const original = process.env;
  t.after(() => { process.env = original; });
  const clean = { ...original };
  for (const key of ["ERP", "CRM", "COMMERCE", "REPORTING"]) delete clean[`${key}_LOCAL_API_ORIGIN`];

  const defaultOrigin = "http://127.0.0.1:38641";
  const commerce = { COMMERCE_LOCAL_API_ORIGIN: "http://127.0.0.1:49871" };
  const reporting = { REPORTING_LOCAL_API_ORIGIN: "http://127.0.0.1:49872" };
  const erp = "http://127.0.0.1:49873";
  const crm = "http://127.0.0.1:49874";
  const scenarios = [
    { env: {}, target: defaultOrigin },
    { env: commerce, target: defaultOrigin },
    { env: reporting, target: defaultOrigin },
    { env: { ...commerce, ...reporting }, target: defaultOrigin },
    { env: { ...commerce, ...reporting, CRM_LOCAL_API_ORIGIN: crm }, target: crm },
    { env: { ...commerce, ...reporting, CRM_LOCAL_API_ORIGIN: crm, ERP_LOCAL_API_ORIGIN: erp }, target: erp },
  ];

  for (const [index, { env, target }] of scenarios.entries()) {
    process.env = { ...clean, ...env };
    // Vite reads the origins at import time. Load each configuration without starting the dev stack.
    const { default: config } = await import(`../../vite.config.ts?scenario=${index}`);
    const proxy = config.server.proxy;
    for (const path of ["/api/reporting/v1/ready/", "/api/commerce/v1/ready/"]) {
      const prefix = Object.keys(proxy).find(key => key.startsWith("^") ? new RegExp(key).test(path) : path.startsWith(key));
      assert.equal(prefix, "/api", path);
      assert.equal(proxy[prefix].target, target, path);
    }
  }
});
