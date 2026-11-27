import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { pathToFileURL } from "node:url";
import { parseEnv } from "node:util";

async function readCredentials(file) {
  try { return parseEnv(await readFile(file, "utf8")); }
  catch (cause) { if (cause.code !== "ENOENT") throw cause; return {}; }
}

export async function prepareLocalConnectors({ siteRoot, apiOrigin, env, dataSourceUid }) {
  const scope = env.ERP_USER_PREFERENCES_LOCAL_SCOPE_UID ?? dataSourceUid;
  const checkouts = JSON.parse(await readFile(path.join(siteRoot, "config/erp/local-checkouts.json"), "utf8"));
  const folder = path.join(siteRoot, ".local/erp");
  const previous = await readCredentials(path.join(folder, `connector-credentials-${scope}.env`));
  const apiEnv = { ...env, ERP_USER_PREFERENCES_LOCAL_SCOPE_UID: scope };
  const targets = {}, sites = {}, catalogSites = {}, config = [];
  for (const [key, fixture] of Object.entries(checkouts)) {
    const { checkout, apiReleaseUid: release, siteReleaseUid: site, siteRevisionUid } = fixture;
    if (!checkout || checkout !== path.basename(checkout)) throw new Error(`Missing local checkout for ${key}`);
    const root = path.resolve(siteRoot, "..", checkout);
    const declaration = JSON.parse(await readFile(path.join(root, "erp-connector.json"), "utf8"));
    if (declaration.connector_key !== key || !Array.isArray(declaration.required_module_keys)) {
      throw new Error(`Missing ERP module declaration for ${key}`);
    }
    const { development, createCredentials, environment } = await import(pathToFileURL(path.join(root, "scripts/erp-local.mjs")));
    const file = path.join(folder, `${key}-${scope}.env`);
    await mkdir(folder, { recursive: true, mode: 0o700 });
    const credentials = createCredentials();
    const saved = await readCredentials(file);
    for (const name of Object.keys(credentials)) credentials[name] = env[name] ?? saved[name] ?? previous[name] ?? credentials[name];
    try { await writeFile(file, Object.entries(credentials).map(([k, v]) => `${k}=${v}\n`).join(""), { flag: "wx", mode: 0o600 }); }
    catch (error) {
      if (error.code !== "EEXIST") throw error;
      const persisted = await readCredentials(file);
      for (const name of Object.keys(credentials)) credentials[name] = env[name] ?? persisted[name];
    }
    const port = Number(env[development.portSetting] ?? development.defaultPort);
    const origin = `http://127.0.0.1:${port}`;
    const settings = environment({ release, origin, apiOrigin, credentials, dataSourceUid });
    Object.assign(apiEnv, settings.api);
    const token = credentials[development.tokenSetting];
    if (!token || token.length < 32) throw new Error(`Missing local identity for ${key}`);
    targets[release] = { origin, token };
    sites[site] = `http://127.0.0.1:${development.sitePort}`;
    catalogSites[site] = { origin: sites[site], revision_uid: siteRevisionUid, connector_key: key };
    config.push({ ...development, ...fixture, key, release, site, root, requiredModuleKeys: declaration.required_module_keys,
      python: path.join(root, ".venv/bin/python"),
      port, origin, env: { ...env, ERP_USER_PREFERENCES_LOCAL_SCOPE_UID: scope, ...settings.connector } });
  }
  return { config, env: {
    ...apiEnv,
    ERP_CONNECTOR_LOCAL_TARGETS: JSON.stringify(targets),
    ERP_CONNECTOR_LOCAL_SITES: JSON.stringify(sites),
    ERP_CONNECTOR_LOCAL_CATALOG_SITES: JSON.stringify(catalogSites),
  } };
}

async function localSettingsRequest(apiOrigin, endpoint, body) {
  const response = await fetch(`${apiOrigin}/api/erp/v1/${endpoint}`, {
    method: body ? "PUT" : "GET",
    headers: body ? { "Content-Type": "application/json" } : undefined,
    body: body ? JSON.stringify(body) : undefined,
    signal: AbortSignal.timeout(30000),
  });
  const result = await response.json();
  if (!response.ok) throw new Error(result.error?.message ?? `Local ERP connector operation failed (HTTP ${response.status}, ${endpoint}).`);
  return result;
}

export async function registerLocalConnectors(apiOrigin, connectors) {
  const read = endpoint => localSettingsRequest(apiOrigin, endpoint);
  const save = (endpoint, body) => localSettingsRequest(apiOrigin, endpoint, body);
  const { connectors: catalog } = await read("connector-catalog/");
  for (const connector of connectors) {
    const existing = catalog.find(entry => entry.key === connector.key);
    const endpoint = `connector-catalog/${encodeURIComponent(connector.key)}`;
    await save(`${endpoint}/deployment/`, {
      site_release_uid: connector.site,
      site_revision_uid: connector.siteRevisionUid,
      required_module_keys: connector.requiredModuleKeys,
      ...(connector.registerApi ? { api_release_uid: connector.release } : {}),
    });

    const previouslyRegistered = existing?.pending?.site_release_uid || existing?.approved?.site_release_uid || existing?.site;
    if (!previouslyRegistered && connector.workflows?.length) {
      const registry = await read("connector-registry/");
      if (!registry.bindings.some(binding => binding.connector_key === connector.key)) {
        await save(`connector-bindings/${encodeURIComponent(connector.key)}/`, {
          expected_revision: registry.revision,
          release_uid: connector.release,
          workflows: connector.workflows,
          workflow_settings: connector.workflowSettings,
        });
      }
    }

    console.log(`${connector.label}: local site registered in ERP.`);
  }
}
