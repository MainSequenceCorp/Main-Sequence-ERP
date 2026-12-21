// Use an ERP artifact built with VITE_COMMAND_CENTER_ORIGIN=http://127.0.0.1:41019
// and VITE_ERP_FASTAPI_RELEASE_UID=00000000-0000-4000-8000-000000000011.
import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { resolve } from "node:path";
import { build } from "vite";
import { assertConnectorLayout } from "@dev-mainsequence/erp-connector-base/testing";
import { checkField } from "./form-appearance.mjs";
import {
  buildStaticSiteFastApiCredentialErrorMessage,
  buildStaticSiteFastApiCredentialResponseMessage,
  buildStaticSiteIframeInitializeMessage,
  buildStaticSitePlatformErrorMessage,
  buildStaticSitePlatformResponseMessage,
} from "@dev-mainsequence/command-center-sdk/embed";

const [, , dist] = process.argv;
assert.ok(dist, "Pass the built ERP site directory.");
const { chromium } = createRequire(import.meta.url)("playwright");
// Use the pinned Base mount inside a separate document, with its own SDK and CSS.
const { output } = await build({
  configFile: false, envFile: false, logLevel: "error",
  build: { write: false, rollupOptions: { input: "tests/application/fixtures/connector.tsx" } },
});
const browser = await chromium.launch({
  executablePath: process.env.CHROME_EXECUTABLE ?? "/opt/google/chrome/chrome",
});
const trustedHost = "http://127.0.0.1:41019";
const differentHost = "http://127.0.0.1:41021";
const erp = "http://127.0.0.1:41020";
const site = {
  origin: "http://127.0.0.1:41022",
  release_uid: "00000000-0000-4000-8000-000000000022",
  revision_uid: "00000000-0000-4000-8000-000000000023",
};
const releaseUid = "00000000-0000-4000-8000-000000000011";
const channel = "mainsequence.crm";
const initialize = buildStaticSiteIframeInitializeMessage({
  channel,
  context: {
    themeId: "quartz-light", themeMode: "light", locale: "en",
    userUid: "00000000-0000-4000-8000-000000000001",
  },
});
const replies = {
  starting: buildStaticSiteFastApiCredentialErrorMessage({
    channel, requestId: "placeholder", resourceReleaseUid: releaseUid, code: "runtime_starting",
  }),
  denied: buildStaticSiteFastApiCredentialErrorMessage({
    channel, requestId: "placeholder", resourceReleaseUid: releaseUid, code: "access_denied",
  }),
  ready: buildStaticSiteFastApiCredentialResponseMessage({
    channel, requestId: "placeholder",
    credential: { resourceReleaseUid: releaseUid, rpcUrl: erp, token: "test-token", expiresAt: new Date(Date.now() + 600_000).toISOString() },
  }),
};
const shell = `<!doctype html><title>Command Center fixture</title>
<iframe title="ERP"></iframe>
<script>
  window.readySignals = 0;
  window.credentialRequests = 0;
  window.replyToReady = false;
  window.credentialReplies = [];
  const frame = document.querySelector("iframe");
  window.addEventListener("message", event => {
    if (event.source !== frame.contentWindow || event.origin !== ${JSON.stringify(erp)}) return;
    if (event.data?.type === "ready") {
      window.readySignals += 1;
      if (window.replyToReady) event.source.postMessage(${JSON.stringify(initialize)}, event.origin);
    }
    if (event.data?.type === "fastapi-credential-request") {
      window.credentialRequests += 1;
      const reply = ${JSON.stringify(replies)}[window.credentialReplies.shift()];
      if (reply) {
        reply.payload.requestId = event.data.payload.requestId;
        event.source.postMessage(reply, event.origin);
      }
    }
  });
  frame.src = ${JSON.stringify(erp + "/connectors")};
</script>`;

try {
  const page = await browser.newPage();
  const operations = [];
  let launches = 0;
  await page.exposeFunction("platformReply", ({ path, requestId, body }) => {
    const action = path.split("/").at(-2);
    const payload = JSON.parse(body);
    operations.push([action, payload.launchId ?? payload.releaseUid]);
    const respond = (data, status = 200) => buildStaticSitePlatformResponseMessage({
      channel, requestId, status, headers: { "content-type": "application/json" },
      body: JSON.stringify(data), bodyEncoding: "text",
    });
    if (action === "launch") {
      launches++;
      if (launches === 1) return buildStaticSitePlatformErrorMessage({ channel, requestId, code: "access_denied" });
      return respond({ launchId: String(launches), launchUrl: launches === 2 ? differentHost : site.origin });
    }
    return respond({}, action === "attach" && launches === 3 ? 503 : 200);
  });
  await page.route(site.origin + "/**", route => {
    const path = new URL(route.request().url()).pathname;
    if (path === "/") return route.fulfill({ contentType: "text/html", body:
      '<!doctype html><div id="root"></div>' + output.map(file => file.type === "chunk"
        ? `<script type="module" src="/${file.fileName}"></script>`
        : file.fileName.endsWith(".css") ? `<link rel="stylesheet" href="/${file.fileName}">` : "").join(""),
    });
    const file = output.find(asset => "/" + asset.fileName === path);
    if (!file) return route.abort();
    return file.type === "chunk"
      ? route.fulfill({ contentType: "application/javascript", body: file.code })
      : route.fulfill({ contentType: "text/css", body: file.source });
  });
  await page.route(trustedHost + "/", route => route.fulfill({ contentType: "text/html", body: shell }));
  await page.route(differentHost + "/", route => route.fulfill({ contentType: "text/html", body: shell }));
  await page.route(erp + "/**", route => {
    const pathname = new URL(route.request().url()).pathname;
    if (pathname === "/api/erp/v1/bootstrap/") return route.fulfill({ json: {
      modules: [], preferences: { hidden_module_keys: [], version: 0 }, policy_version: 0,
      can_manage: true, organization_environment_uid: "00000000-0000-4000-8000-000000000021",
    } });
    if (pathname === "/api/erp/v1/connector-catalog/") return route.fulfill({ json: {
      connectors: [{ key: "fixture", installation_uid: "installation", version: 1, enabled: true, site }],
      can_manage: true,
    } });
    return route.fulfill({ path: resolve(dist, pathname === "/connectors" ? "index.html" : "." + pathname) });
  });
  const app = page.frameLocator('iframe[title="ERP"]');
  const feedback = app.locator("section");

  await page.goto(differentHost);
  await app.getByRole("heading", { name: "ERP is unavailable", exact: true }).waitFor();
  await feedback.getByText(/This ERP release expects Command Center at http:\/\/127\.0\.0\.1:41019/).waitFor();
  assert.equal(await page.evaluate(() => window.readySignals), 0);
  await app.getByRole("button", { name: "Retry", exact: true }).click();
  await feedback.getByText(/Ask an administrator to rebuild the release for http:\/\/127\.0\.0\.1:41021/).waitFor();

  await page.clock.install();
  await page.goto(trustedHost);
  await app.getByRole("heading", { name: "Opening ERP", exact: true }).waitFor();
  await page.waitForFunction(() => window.readySignals === 1);
  await page.clock.fastForward(15_000);
  await feedback.getByText(/Command Center did not establish a session within 15 seconds/).waitFor();
  assert.equal(await page.evaluate(() => window.credentialRequests), 0);

  await page.evaluate(() => {
    window.replyToReady = true;
    window.credentialReplies = ["starting", "ready"];
  });
  await app.getByRole("button", { name: "Retry", exact: true }).click();
  await feedback.getByText("The ERP API is starting. Retrying automatically.", { exact: true }).waitFor();
  assert.equal(await app.getByRole("navigation", { name: "ERP navigation", exact: true }).count(), 0);
  await page.clock.fastForward(3000);
  await app.getByRole("heading", { name: "Connectors", exact: true }).waitFor();
  assert.equal(await page.evaluate(() => window.readySignals), 2);
  assert.equal(await page.evaluate(() => window.credentialRequests), 2);

  await page.evaluate(erp => {
    window.addEventListener("message", async event => {
      if (event.origin !== erp || event.source !== window.frames[0] || event.data.type !== "platform-request") return;
      event.source.postMessage(await window.platformReply(event.data.payload), event.origin);
      if (event.data.payload.path.endsWith("/close/")) window.closedLaunch = JSON.parse(event.data.payload.body).launchId;
    });
  }, erp);
  const configure = app.getByRole("button", { name: "Configure Fixture" });
  const dialog = app.getByRole("dialog", { name: "Fixture" });
  const retry = dialog.getByRole("button", { name: "Retry" });
  const close = dialog.getByRole("button", { name: "Close" });
  for (const name of ["Access denied", "Configuration unavailable"]) {
    await configure.click();
    await dialog.getByRole("heading", { name, exact: true }).waitFor();
    assert.equal(await retry.count(), 0);
    assert.equal(await dialog.locator("iframe").getAttribute("src"), null);
    await close.press("Escape");
    await dialog.waitFor({ state: "detached" });
    assert.ok(await configure.evaluate(element => element === document.activeElement));
  }
  await configure.click();
  await dialog.getByRole("heading", { name: "Could not open configuration" }).waitFor();
  await retry.click();
  const child = dialog.frameLocator("iframe");
  await child.getByRole("heading", { name: "Opening configuration" }).waitFor();
  async function sendContext(locale, userUid) {
    const message = buildStaticSiteIframeInitializeMessage({
      channel: "mainsequence.connector",
      context: { locale, userUid, ...(locale === "en"
        ? { themeMode: "light", themeId: "quartz-light" }
        : { themeMode: "dark", themeId: "main-sequence-space" }) },
    });
    await page.evaluate(({ message, origin }) => window.frames[0].frames[0].postMessage(message, origin),
      { message, origin: site.origin });
  }
  const user = "00000000-0000-4000-8000-000000000001";
  await sendContext("en", user);
  const input = child.getByRole("textbox", { name: "Import name" });
  await input.fill("Unsubmitted draft");
  await checkField(input);
  const light = await input.evaluate(el => getComputedStyle(el).color);
  await sendContext("de-AT", user);
  await child.locator('html[lang="de-AT"] [data-locale="de-AT"]').waitFor();
  assert.notEqual(await input.evaluate(el => getComputedStyle(el).color), light);
  assert.equal(await input.inputValue(), "Unsubmitted draft");
  await checkField(input);
  assert.equal((await assertConnectorLayout(input, { minimumWidth: 250 })).frames.length, 0);
  const help = child.getByRole("button", { name: "Help for Import name" });
  await help.click();
  await child.getByRole("tooltip").waitFor();
  await help.press("Escape");
  await child.getByRole("tooltip").waitFor({ state: "hidden" });
  await sendContext("de-AT", null);
  await child.getByRole("heading", { name: "Session unavailable" }).waitFor();
  assert.equal(await input.count(), 0);
  await close.click();
  await dialog.waitFor({ state: "detached" });
  await page.waitForFunction(() => window.closedLaunch === "4");
  assert.deepEqual(operations, [
    ["launch", site.release_uid], ["launch", site.release_uid], ["close", "2"],
    ["launch", site.release_uid], ["attach", "3"], ["close", "3"],
    ["launch", site.release_uid], ["attach", "4"], ["close", "4"],
  ]);

  await page.route(trustedHost + "/", route => route.fulfill({
    contentType: "text/html",
    body: shell.replace("window.replyToReady = false;", "window.replyToReady = true;")
      .replace("window.credentialReplies = [];", 'window.credentialReplies = ["denied"];'),
  }));
  await page.goto(trustedHost);
  await app.getByRole("heading", { name: "ERP is unavailable", exact: true }).waitFor();
  await page.clock.fastForward(30_000);
  assert.equal(await page.evaluate(() => window.credentialRequests), 1);
  console.log("Verified session startup, denial, connector origin checks, attachment retry, cleanup and focus return.");
} finally {
  await browser.close();
}
