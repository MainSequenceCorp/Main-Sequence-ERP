// Use production builds with VITE_COMMAND_CENTER_ORIGIN=http://127.0.0.1:41019.
// Supply ERP dist, connector dist, connector key, its FastAPI UID, and its configured loopback API.
// An optional final argument points to the connector's tests/configuration.browser.mjs for a disposable fixture.
// ERP's build-time FastAPI UID for this fixture is 00000000-0000-4000-8000-000000000011.
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { createRequire } from "node:module";
import { resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import ts from "typescript";

const [erpDist, childDist, key, childApiUid, backend, scenarioFile] = process.argv.slice(2);
assert.ok(erpDist && childDist && key && childApiUid && /^http:\/\/127\.0\.0\.1:\d+$/.test(backend));
// A connector-owned scenario can exercise its configuration in a disposable provider fixture.
const scenario = scenarioFile ? await import(pathToFileURL(resolve(scenarioFile)).href) : null;
const cc = process.env.COMMAND_CENTER_CHECKOUT;
assert.ok(cc, "Set COMMAND_CENTER_CHECKOUT to the local Command Center checkout");
const require = createRequire(import.meta.url);
const { chromium } = require("playwright");
const sdkDist = resolve(fileURLToPath(import.meta.resolve("@dev-mainsequence/command-center-sdk/embed")), "../..");
const source = await readFile(resolve(cc, "apps/command-center/src/navigation-links/nested-static-site-host.ts"), "utf8");
const hostModule = ts.transpileModule(source, {compilerOptions: {target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.ESNext}}).outputText
  .replace('"@dev-mainsequence/command-center-sdk/embed"', '"/sdk/embed/index.js"');
const host = "http://127.0.0.1:41019", erp = "http://127.0.0.1:41020", site = "http://127.0.0.1:41021";
const erpApi = "http://127.0.0.1:41022", childApi = "http://127.0.0.1:41023";
const uid = n => "00000000-0000-4000-8000-" + String(n).padStart(12, "0");
const erpApiUid = uid(11), siteUid = uid(80), revision = uid(81), user = uid(82);
const name = key.split("-").map(word => word[0].toUpperCase() + word.slice(1)).join(" ");
const browser = await chromium.launch({executablePath: process.env.CHROME_EXECUTABLE ?? "/opt/google/chrome/chrome"});
const page = await browser.newPage();
page.setDefaultTimeout(25000);
const errors = [], reads = [], issues = [];
page.on("pageerror", error => errors.push(error.message));
let enabled = true, navigations = 0;

async function bundle(route, dir, path, ancestors) {
  let file = path.slice(1);
  if (path === "/" || path === "/connectors") file = "index.html";
  else if (!/^\/assets\/[\w.-]+\.(js|css)$/.test(path)) return route.fulfill({status: 404});
  const contentType = file.endsWith(".html") ? "text/html" : file.endsWith(".js") ? "text/javascript" : "text/css";
  return route.fulfill({contentType, headers: {"content-security-policy": "frame-ancestors " + ancestors},
    body: await readFile(resolve(dir, file))});
}

try {
  await page.route("**/*", async route => {
    const req = route.request();
    const {origin, pathname, search} = new URL(req.url());
    try {
      if (origin === host) {
        if (pathname === "/") return route.fulfill({contentType: "text/html", body: '<iframe title="ERP"></iframe>'});
        if (pathname === "/nested.js") return route.fulfill({contentType: "text/javascript", body: hostModule});
        if (/^\/sdk\/(embed|localization)\/[\w.-]+\.js$/.test(pathname)) return route.fulfill({
          contentType: "text/javascript", body: await readFile(resolve(sdkDist, pathname.slice(5)), "utf8"),
        });
      }
      if (origin === erp) return bundle(route, erpDist, pathname, host);
      if (origin === site) {
        if (req.isNavigationRequest()) navigations++;
        return bundle(route, childDist, pathname, host + " " + erp);
      }
      if (origin !== erpApi && origin !== childApi) return route.abort();
      const fromErp = origin === erpApi;
      const caller = fromErp ? erp : site;
      const headers = {"access-control-allow-origin": caller, "access-control-allow-methods": "GET, POST, OPTIONS",
        "access-control-allow-headers": "Authorization, Content-Type, X-Resource-Release-UID"};
      if (req.method() === "OPTIONS") return route.fulfill({status: 204, headers});
      const write = req.method() === "POST" && !fromErp && scenario?.fixtureWrites?.includes(pathname);
      assert.ok(req.method() === "GET" || write);
      assert.equal(new URL(req.frame().url()).origin, caller);
      assert.equal(req.headers()["x-resource-release-uid"], fromErp ? erpApiUid : childApiUid);
      assert.equal(req.headers().authorization, fromErp ? "Bearer fixture-erp" : "Bearer fixture-child");
      if (fromErp) {
        const items = {
          "/api/erp/v1/bootstrap/": {modules: [], preferences: {hidden_module_keys: [], version: 1},
            policy_version: 1, organization_environment_uid: uid(83), current_user: {uid: user}},
          "/api/erp/v1/integrations/": {policy_version: 1, can_manage: false, integrations: []},
          "/api/erp/v1/connector-catalog/": {can_manage: false, connectors: [{key, installation_uid: uid(84),
            version: 1, enabled, site: {release_uid: siteUid, origin: site, revision_uid: revision},
            mcp: null, agent: null}]},
        };
        assert.ok(pathname in items, "Unexpected ERP API request: " + pathname);
        return route.fulfill({headers, json: items[pathname]});
      }
      assert.equal(new URL(req.frame().parentFrame().url()).origin, erp);
      assert.ok(pathname.startsWith("/api/connector/v1/"));
      // The real local FastAPI authenticates its developer. The platform credential above is test-only.
      const response = await fetch(backend + pathname + search, {
        redirect: "error", method: req.method(), ...(write && {body: req.postData(), headers: {"content-type": "application/json"}}),
      });
      assert.ok(response.ok, "Local connector returned HTTP " + response.status + " at " + pathname);
      reads.push(pathname);
      return route.fulfill({headers, status: response.status, contentType: "application/json", body: await response.text()});
    } catch (error) {
      issues.push(error.message);
      return route.abort();
    }
  });
  await page.goto(host);
  await page.evaluate(async ({erp, site, erpApi, childApi, user, siteUid, erpApiUid, childApiUid}) => {
    const { createNestedStaticSiteHost } = await import("/nested.js");
    const { createStaticSiteIframeHost, StaticSitePlatformRequestError } = await import("/sdk/embed/index.js");
    const iframe = document.querySelector("iframe");
    const context = {themeId: "quartz-light", themeMode: "light", locale: "en", userUid: user};
    const credential = (uid, url, token) => ({resourceReleaseUid: uid, rpcUrl: url, token, expiresAt: new Date(Date.now()+120000).toISOString()});
    window.actions = [];
    window.launchMode = "allow";
    const nested = createNestedStaticSiteHost({
      getParentWindow: () => iframe.contentWindow, parentOrigin: erp,
      getContext: () => context, isCurrent: () => true, requestTimeoutMs: 10000,
      exchangeLaunch: async uid => {
        if (uid !== siteUid || window.launchMode === "deny") throw new StaticSitePlatformRequestError("access_denied");
        return (window.launchMode === "mismatch" ? "http://127.0.0.1:41024" : site) + "/?launch=" + crypto.randomUUID();
      },
      createCredentialResolver: source => async request => {
        if (source.expectedOrigin !== site || source.sourceResourceReleaseUid !== siteUid || request.resourceReleaseUid !== childApiUid)
          throw Error("Unexpected child credential scope");
        return credential(childApiUid, childApi, "fixture-child");
      },
      sendPlatformRequest: async () => { throw new StaticSitePlatformRequestError("not_allowed"); },
    });
    const bridge = createStaticSiteIframeHost({targetWindow: iframe.contentWindow, targetOrigin: erp, context,
      resolveFastApiCredential: async request => {
        if (request.resourceReleaseUid !== erpApiUid) throw Error("Unexpected ERP credential scope");
        return credential(erpApiUid, erpApi, "fixture-erp");
      },
      sendPlatformRequest: async (request, options) => {
        const result = await nested.sendPlatformRequest(request, options);
        window.actions.push(request.path.split("/").at(-2));
        return result;
      }});
    window.addEventListener("message", event => { bridge.handleMessage(event); nested.handleMessage(event); });
    iframe.src = erp + "/connectors";
  }, {erp, site, erpApi, childApi, user, siteUid, erpApiUid, childApiUid});
  const app = page.frameLocator('iframe[title="ERP"]');
  const configure = app.getByRole("button", {name: "Configure " + name, exact: true});
  const dialog = app.getByRole("dialog", {name, exact: true});
  for (const mode of ["deny", "mismatch"]) {
    await page.evaluate(mode => { window.launchMode = mode; }, mode);
    await configure.click();
    await dialog.getByRole("alert").waitFor();
    assert.equal(navigations, 0);
    await dialog.getByRole("button", {name: "Close"}).click();
  }
  await page.waitForFunction(() => window.actions.includes("close")); // The mismatched launch was released.
  await page.evaluate(() => { window.launchMode = "allow"; window.actions.length = 0; });
  for (const turnOff of [false, true]) {
    const loaded = page.waitForResponse(res => res.url() === childApi + "/api/connector/v1/configuration/" &&
      res.request().method() === "GET" && res.ok());
    await configure.click();
    await loaded;
    const child = dialog.frameLocator("iframe");
    await (scenario?.ready ? scenario.ready(child) : child.locator(".erp-connector-content")).waitFor();
    assert.equal(await dialog.getByRole("heading", {name, exact: true}).count(), 1);
    assert.equal(await child.getByText(name, {exact: true}).count(), 0);
    if (scenario && !turnOff) await scenario.exercise(child, backend);
    const appFrame = page.frames().find(frame => frame.parentFrame() === page.mainFrame());
    assert.equal(appFrame.url(), erp + "/connectors");
    assert.equal(appFrame.childFrames().length, 1);
    if (turnOff) {
      enabled = false;
      await appFrame.evaluate(() => window.dispatchEvent(new Event("focus")));
    } else await dialog.getByRole("button", {name: "Close"}).click();
    await dialog.waitFor({state: "detached"});
    if (turnOff) await configure.waitFor({state: "detached"});
    else assert.ok(await configure.evaluate(button => button === document.activeElement));
    await page.waitForFunction(n => window.actions.filter(action => action === "close").length === n, turnOff ? 2 : 1);
  }
  assert.deepEqual(await page.evaluate(() => window.actions), ["launch", "attach", "close", "launch", "attach", "close"]);
  assert.ok(reads.length >= 2);
  assert.deepEqual(errors, []);
  assert.deepEqual(issues, []);
  console.log(name + " passed launch, denial, origin validation, configured API reads and OFF cleanup");
} catch (error) {
  if (issues.length || errors.length) console.error([...new Set([...issues, ...errors])].join("\n"));
  throw error;
} finally { await browser.close(); }
