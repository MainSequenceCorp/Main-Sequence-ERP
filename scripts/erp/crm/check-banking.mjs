import path from "node:path";
import { checkBanking } from "./banking-readiness.ts";
import { launchSettings } from "./local-api.ts";

const env = await launchSettings(path.resolve(import.meta.dirname, "../../.."));
const port = process.argv[2] ?? env.ERP_LOCAL_API_PORT ?? env.CRM_LOCAL_API_PORT ?? "38641";
if (process.argv.length > 3 || !/^\d+$/.test(port) || Number(port) < 1 || Number(port) > 65535) {
  console.error("Usage: node scripts/erp/crm/check-banking.mjs [port]");
  process.exitCode = 2;
} else {
  const result = await checkBanking(Number(port), { financeIncluded: env.VITE_FINANCE_ENABLED !== "false" });
  console.log(result.message);
  if (!result.ready) process.exitCode = 1;
}
