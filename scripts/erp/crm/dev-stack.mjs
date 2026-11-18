import { execFile, spawn } from "node:child_process";
import { constants } from "node:fs";
import { readFile, access } from "node:fs/promises";
import net from "node:net";
import { homedir } from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { parseEnv, promisify } from "node:util";
import { probeBootstrap } from "./bootstrap-probe.mjs";

const siteRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../../..");
const apiRoot = path.resolve(siteRoot, "../mainsequencecrmapi-b825d486-6f2f-42da-a79b-08e53f2fb2d5");
const apiPython = path.join(apiRoot, ".venv/bin/python");
const mainsequence = path.join(apiRoot, ".venv/bin/mainsequence");
const tauCaBundle = process.env.CRM_LOCAL_TAU_CA_BUNDLE ?? path.join(homedir(), ".config/deepmachine/ca-bundle.pem");
const ports = {
  api: Number(process.env.ERP_LOCAL_API_PORT ?? process.env.CRM_LOCAL_API_PORT ?? 38641),
  tau: Number(process.env.CRM_LOCAL_TAU_PORT ?? 38642),
  guide: Number(process.env.CRM_LOCAL_GUIDE_PORT ?? 38643),
  site: Number(process.env.CRM_LOCAL_SITE_PORT ?? 38644),
};
const execFileAsync = promisify(execFile);
const children = new Map();
let stopping = false;

function requiredPort(name, port) {
  if (!Number.isInteger(port) || port < 1 || port > 65535) {
    throw new Error(`${name} port must be an integer from 1 to 65535.`);
  }
}

async function assertPortFree(name, port) {
  await new Promise((resolve, reject) => {
    const server = net.createServer();
    server.once("error", error => reject(new Error(`${name} port ${port} is unavailable: ${error.message}`)));
    server.listen(port, "127.0.0.1", () => server.close(resolve));
  });
}

function stop(exitCode = 0) {
  if (stopping) return;
  stopping = true;
  process.exitCode = exitCode;
  for (const child of children.values()) child.kill("SIGTERM");
  const timer = setTimeout(() => {
    for (const child of children.values()) child.kill("SIGKILL");
    process.exit(exitCode);
  }, 5000);
  timer.unref();
  if (children.size === 0) process.exit(exitCode);
}

function start(name, command, args, cwd, env) {
  const child = spawn(command, args, { cwd, env, stdio: "inherit" });
  children.set(name, child);
  child.once("error", error => {
    console.error(`${name} failed to start: ${error.message}`);
    stop(1);
  });
  child.once("exit", (code, signal) => {
    children.delete(name);
    if (stopping) {
      if (children.size === 0) process.exit(process.exitCode ?? 0);
      return;
    }
    console.error(`${name} exited unexpectedly (${signal ?? code}).`);
    stop(1);
  });
  return child;
}

async function runOnce(name, command, args, cwd, env = process.env) {
  await new Promise((resolve, reject) => {
    const child = spawn(command, args, { cwd, env, stdio: "ignore" });
    child.once("error", reject);
    child.once("exit", code => code === 0 ? resolve() : reject(new Error(`${name} failed (exit ${code}); check the local sign-in and repository setup.`)));
  });
  console.log(`${name}: complete`);
}

// `auth token --json` prints the session's endpoint and a short-lived access
// token for local tools; the refresh token stays in the credential store.
async function savedSessionToken(env) {
  let stdout;
  try {
    ({ stdout } = await execFileAsync(mainsequence, ["auth", "token", "--json"], { cwd: apiRoot, env, timeout: 45_000 }));
  } catch (error) {
    throw new Error(`Main Sequence access token failed (exit ${error.code}); check the local sign-in and repository setup.`);
  }
  const session = JSON.parse(stdout);
  if (!session.endpoint || !session.access_token) throw new Error("Main Sequence access token: the SDK CLI returned no endpoint or token.");
  console.log("Main Sequence access token: complete");
  return session;
}

async function waitFor(name, url, child, timeoutMs = 60000) {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline && !stopping) {
    if (child.exitCode !== null || child.signalCode !== null) throw new Error(`${name} stopped before becoming ready.`);
    try {
      const response = await fetch(url, { signal: AbortSignal.timeout(2000) });
      if (response.ok) {
        console.log(`${name}: ready at ${url}`);
        return;
      }
    } catch { /* Service still starting. */ }
    await new Promise(resolve => setTimeout(resolve, 500));
  }
  throw new Error(`${name} did not become ready at ${url}.`);
}

process.on("SIGINT", () => stop());
process.on("SIGTERM", () => stop());

try {
  for (const [name, port] of Object.entries(ports)) requiredPort(name, port);
  if (new Set(Object.values(ports)).size !== 4) throw new Error("The four local ports must be distinct.");
  await Promise.all(Object.entries(ports).map(([name, port]) => assertPortFree(name, port)));
  await Promise.all([access(apiPython), access(mainsequence), access(path.join(siteRoot, "node_modules/vite/bin/vite.js"))]);
  try {
    await access(tauCaBundle, constants.R_OK);
  } catch {
    throw new Error(`Tau local CA bundle is missing or unreadable: ${tauCaBundle}. Set CRM_LOCAL_TAU_CA_BUNDLE to the trusted PEM bundle used by Sentinel.`);
  }

  // Renew the saved sign-in first. Main Sequence SDK 9 keeps it in the OS
  // credential store, not in the API repository's .env; run there, the CLI also
  // removes credential entries an earlier SDK left in that .env.
  const signInEnv = { ...process.env };
  delete signInEnv.MAINSEQUENCE_ACCESS_TOKEN;
  delete signInEnv.MAINSEQUENCE_REFRESH_TOKEN;
  await runOnce("Main Sequence local sign-in refresh", mainsequence,
    ["refresh-token"], apiRoot, signInEnv);
  const apiEnv = parseEnv(await readFile(path.join(apiRoot, ".env"), "utf8"));
  // API and Tau start without token variables, so the SDK loads the same saved
  // session when it is imported; Vite's platform proxy gets an access token.
  const sharedEnv = {
    ...signInEnv,
    ...apiEnv,
  };
  const session = await savedSessionToken(sharedEnv);
  const dataSourceUid = process.env.ERP_USER_PREFERENCES_DATA_SOURCE_UID ?? sharedEnv.ERP_USER_PREFERENCES_DATA_SOURCE_UID;
  const modules = process.env.ERP_USER_PREFERENCES_PROVISIONED_MODULES ?? sharedEnv.ERP_USER_PREFERENCES_PROVISIONED_MODULES;
  if (!dataSourceUid?.trim() || !modules?.trim()) {
    throw new Error("Configure ERP_USER_PREFERENCES_DATA_SOURCE_UID and ERP_USER_PREFERENCES_PROVISIONED_MODULES for the verified local ERP runtime.");
  }
  const apiOrigin = `http://127.0.0.1:${ports.api}`;
  const apiEnvForProcess = {
    ...sharedEnv,
    ERP_USER_PREFERENCES_DATA_SOURCE_UID: dataSourceUid,
    ERP_USER_PREFERENCES_PROVISIONED_MODULES: modules,
    SALES_LOCAL_CRM_ORIGIN: apiOrigin,
    MARKETING_LOCAL_CRM_ORIGIN: apiOrigin,
    CRM_LOCAL_TAU_ORIGIN: `http://127.0.0.1:${ports.tau}`,
  };
  const tauEnv = {
    ...sharedEnv,
    CRM_LOCAL_API_ORIGIN: apiOrigin,
    MAINSEQUENCE_AUTH_MODE: "jwt",
    TAU_LOCAL_MODE: "true",
    TAU_LOCAL_PROVIDER: "deemachine-ollama",
    TAU_LOCAL_MODEL: "qwen3.8:27b",
    SSL_CERT_FILE: tauCaBundle,
    TAU_EXCLUDE_BASE_TOOLS: "true",
    TAU_EXCLUDE_MAINSEQUENCE_MCP: "true",
  };
  const siteEnv = {
    ...process.env,
    MAINSEQUENCE_ENDPOINT: session.endpoint,
    MAINSEQUENCE_ACCESS_TOKEN: session.access_token,
    ERP_LOCAL_API_ORIGIN: apiOrigin,
    CRM_LOCAL_TAU_ORIGIN: `http://127.0.0.1:${ports.tau}`,
    ERP_LOCAL_GUIDE_ORIGIN: `http://127.0.0.1:${ports.guide}`,
  };
  await runOnce("ERP user guide navigation", process.execPath,
    ["scripts/application/docs/sync-navigation.mjs"], siteRoot);

  const api = start("ERP API", apiPython,
    ["-m", "uvicorn", "api.erp.local:create_app", "--factory", "--host", "127.0.0.1", "--port", String(ports.api)], apiRoot, apiEnvForProcess);
  await waitFor("ERP API", `${apiOrigin}/healthz`, api);

  const tau = start("Tau local", apiPython,
    ["-m", "uvicorn", "api.agents.crm.main:app", "--host", "127.0.0.1", "--port", String(ports.tau)], apiRoot, tauEnv);
  await waitFor("Tau local", `http://127.0.0.1:${ports.tau}/health`, tau);
  await waitFor("Tau provider and authentication", `http://127.0.0.1:${ports.tau}/ready`, tau);

  const guide = start("ERP user guide", process.execPath,
    ["node_modules/@docusaurus/core/bin/docusaurus.mjs", "start", "documentation/erp", "--host", "127.0.0.1", "--port", String(ports.guide), "--no-open"], siteRoot, sharedEnv);
  await waitFor("ERP user guide", `http://127.0.0.1:${ports.guide}/docs/`, guide);

  const site = start("ERP Vite", process.execPath,
    ["node_modules/vite/bin/vite.js", "--host", "127.0.0.1", "--port", String(ports.site), "--strictPort"], siteRoot, siteEnv);
  const siteUrl = `http://127.0.0.1:${ports.site}`;
  await waitFor("ERP Vite", siteUrl, site);
  console.log(`ERP local services are running: ${siteUrl}`);
  let ready = false;
  try {
    const response = await fetch(`${siteUrl}/api/erp/v1/bootstrap/`, { signal: AbortSignal.timeout(30_000) });
    if (!response.ok) throw new Error(`ERP bootstrap returned HTTP ${response.status}.`);
    const { modules, preferences } = await response.json();
    const crm = modules.find(module => module.key === "crm");
    if (crm?.provisioned && crm.active && crm.can_access && !preferences.hidden_module_keys.includes("crm")) {
      const bootstrap = await probeBootstrap(`${siteUrl}/api/crm/v1/bootstrap/`);
      if (!bootstrap.ready) throw new Error(bootstrap.message);
      console.log(bootstrap.message);
    } else {
      const directory = await fetch(`${siteUrl}/api/base/v1/ready/`, { signal: AbortSignal.timeout(30_000) });
      if (!directory.ok) throw new Error(`Business Directory readiness returned HTTP ${directory.status}.`);
    }
    ready = true;
  } catch (error) {
    console.warn(error instanceof Error ? error.message : String(error));
    console.warn("ERP services remain running. Open the frontend for backend error details and use Retry after resolving the problem.");
  }
  await waitFor("Vite to Tau", `http://127.0.0.1:${ports.site}/tau/health`, site);
  await waitFor("Vite to user guide", `http://127.0.0.1:${ports.site}/docs/`, site);
  // The platform proxy is used on demand. A slow backend must not tear down
  // the already-ready ERP API, Tau, guide, and Vite processes.
  try {
    const response = await fetch(`http://127.0.0.1:${ports.site}/__mainsequence__/api/v1/users/me/`,
      { signal: AbortSignal.timeout(10000) });
    if (response.ok) console.log("Vite to Main Sequence: connected");
    else console.warn(`Vite to Main Sequence: HTTP ${response.status}; local ERP remains available`);
  } catch {
    console.warn("Vite to Main Sequence: not responding yet; local ERP remains available");
  }
  console.log(ready
    ? `ERP local stack is ready: ${siteUrl}`
    : `ERP frontend remains available: ${siteUrl} (backend not ready)`);
} catch (error) {
  console.error(error instanceof Error ? error.message : String(error));
  stop(1);
}
