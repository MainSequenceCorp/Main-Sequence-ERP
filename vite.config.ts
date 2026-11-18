import { execFile } from "node:child_process";
import path from "node:path";
import { promisify } from "node:util";
import { fileURLToPath } from "node:url";
import { defineConfig, type Plugin } from "vite";
import react from "@vitejs/plugin-react";
import { localAgentProxy, platformRequestProxy } from "@dev-mainsequence/command-center-sdk/vite";

const localCrmApiOrigin = process.env.CRM_LOCAL_API_ORIGIN ?? "http://127.0.0.1:38641";
const localTauOrigin = process.env.CRM_LOCAL_TAU_ORIGIN ?? "http://127.0.0.1:38642";
const localGuideOrigin = process.env.ERP_LOCAL_GUIDE_ORIGIN ?? process.env.CRM_LOCAL_GUIDE_ORIGIN ?? "http://127.0.0.1:3015";
const localCatalogApiOrigin = process.env.CATALOG_LOCAL_API_ORIGIN ?? "http://127.0.0.1:38661";
const localBaseApiOrigin = process.env.BASE_LOCAL_API_ORIGIN ?? "http://127.0.0.1:38651";
const apiRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../mainsequencecrmapi-b825d486-6f2f-42da-a79b-08e53f2fb2d5");
const execFileAsync = promisify(execFile);

function tokenNeedsRenewal(token: string | undefined): boolean {
  try {
    const payload = JSON.parse(Buffer.from(token!.split(".")[1], "base64url").toString("utf8")) as { exp?: number };
    return typeof payload.exp !== "number" || payload.exp <= Date.now() / 1000 + 60;
  } catch { return true; }
}

function localPlatformSignInRenewal(): Plugin {
  let renewal: Promise<void> | null = null;
  const ensureCurrent = () => {
    if (!tokenNeedsRenewal(process.env.MAINSEQUENCE_ACCESS_TOKEN)) return Promise.resolve();
    if (renewal) return renewal;
    renewal = (async () => {
      const env = { ...process.env };
      delete env.MAINSEQUENCE_ACCESS_TOKEN;
      delete env.MAINSEQUENCE_REFRESH_TOKEN;
      // SDK 9 keeps the sign-in in the OS credential store, not in the API's .env;
      // `auth token` renews it when it nears expiry and prints only the access token.
      const mainsequence = path.join(apiRoot, ".venv/bin/mainsequence");
      const { stdout } = await execFileAsync(mainsequence, ["auth", "token", "--json"], { cwd: apiRoot, env, timeout: 45_000 });
      const token = (JSON.parse(stdout) as { access_token?: string }).access_token;
      if (tokenNeedsRenewal(token)) throw new Error("Local sign-in renewal returned an expired token.");
      process.env.MAINSEQUENCE_ACCESS_TOKEN = token;
    })().finally(() => { renewal = null; });
    return renewal;
  };
  return {
    name: "crm:local-platform-sign-in-renewal",
    apply: "serve",
    configureServer(server) {
      server.middlewares.use((request, _response, next) => {
        if (!(request.url ?? "").startsWith("/__mainsequence__/")) return next();
        void ensureCurrent().then(() => next(), () => {
          server.config.logger.warn("Local Main Sequence sign-in renewal failed; the platform proxy may reject this request.");
          next();
        });
      });
    },
  };
}

export default defineConfig({
  publicDir: "assets/erp/crm/public",
  plugins: [
    react(),
    localPlatformSignInRenewal(),
    platformRequestProxy(),
    // The local Tau Agent, for the assistant's local source: only the chat's routes, this machine only.
    localAgentProxy({ path: "/tau", target: localTauOrigin }),
  ],
  server: {
    host: "127.0.0.1", port: 5175, strictPort: true,
    proxy: {
      "/api/marketing": { target: process.env.MARKETING_LOCAL_API_ORIGIN ?? "http://127.0.0.1:38721", changeOrigin: true },
      "/api/commerce": { target: process.env.COMMERCE_LOCAL_API_ORIGIN ?? "http://127.0.0.1:38761", changeOrigin: true },
      "/api/reporting": { target: process.env.REPORTING_LOCAL_API_ORIGIN ?? "http://127.0.0.1:38771", changeOrigin: true },
      "/api/manufacturing": { target: process.env.MANUFACTURING_LOCAL_API_ORIGIN ?? "http://127.0.0.1:38751", changeOrigin: true },
      "/api/purchasing": { target: process.env.PURCHASING_LOCAL_API_ORIGIN ?? "http://127.0.0.1:38741", changeOrigin: true },
      "/api/inventory": { target: process.env.INVENTORY_LOCAL_API_ORIGIN ?? "http://127.0.0.1:38731", changeOrigin: true },
      "/api/collaboration": { target: process.env.COLLABORATION_LOCAL_API_ORIGIN ?? "http://127.0.0.1:38711", changeOrigin: true },
      "/api/people": { target: process.env.PEOPLE_LOCAL_API_ORIGIN ?? "http://127.0.0.1:38701", changeOrigin: true },
      "/api/projects": { target: process.env.PROJECTS_LOCAL_API_ORIGIN ?? "http://127.0.0.1:38691", changeOrigin: true },
      "/api/finance": { target: process.env.FINANCE_LOCAL_API_ORIGIN ?? "http://127.0.0.1:38681", changeOrigin: true },
      "/api/sales": { target: process.env.SALES_LOCAL_API_ORIGIN ?? "http://127.0.0.1:38671", changeOrigin: true },
      "/api/catalog": { target: localCatalogApiOrigin, changeOrigin: true },
      "/api/base": { target: localBaseApiOrigin, changeOrigin: true },
      "/api": {
        target: localCrmApiOrigin,
        changeOrigin: true,
      },
      "/extensions": {
        target: localCrmApiOrigin,
        changeOrigin: true,
      },
      "/docs": localGuideOrigin,
    },
  },
  preview: {
    host: "127.0.0.1", port: 4175, strictPort: true,
    proxy: {},
  },
});
