import { execFile } from "node:child_process";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { parseEnv, promisify } from "node:util";
import { fileURLToPath } from "node:url";
import { defineConfig, type Plugin } from "vite";
import react from "@vitejs/plugin-react";
import { localAgentProxy, platformRequestProxy } from "@dev-mainsequence/command-center-sdk/vite";

const localCrmApiOrigin = process.env.CRM_LOCAL_API_ORIGIN ?? "http://127.0.0.1:38641";
const localTauOrigin = process.env.CRM_LOCAL_TAU_ORIGIN ?? "http://127.0.0.1:38642";
const localGuideOrigin = process.env.CRM_LOCAL_GUIDE_ORIGIN ?? "http://127.0.0.1:38643";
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
      const python = path.join(apiRoot, ".venv/bin/python");
      const mainsequence = path.join(apiRoot, ".venv/bin/mainsequence");
      await execFileAsync(python, ["-c", "from mainsequence.cli.api import refresh_access; refresh_access()"], { cwd: apiRoot, env, timeout: 45_000 });
      await execFileAsync(mainsequence, ["code-repository", "refresh-token", "--path", apiRoot], { cwd: apiRoot, env, timeout: 45_000 });
      const values = parseEnv(await readFile(path.join(apiRoot, ".env"), "utf8"));
      if (tokenNeedsRenewal(values.MAINSEQUENCE_ACCESS_TOKEN)) throw new Error("Local sign-in renewal returned an expired token.");
      process.env.MAINSEQUENCE_ACCESS_TOKEN = values.MAINSEQUENCE_ACCESS_TOKEN;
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
  plugins: [
    react(),
    localPlatformSignInRenewal(),
    platformRequestProxy(),
    // The local Tau Agent, for the assistant's local source: only the chat's routes, this machine only.
    localAgentProxy({ path: "/tau", target: localTauOrigin }),
  ],
  server: {
    proxy: {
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
    proxy: {},
  },
});
