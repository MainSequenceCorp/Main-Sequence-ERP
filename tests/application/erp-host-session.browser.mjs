// Use an ERP artifact built with VITE_COMMAND_CENTER_ORIGIN=http://127.0.0.1:41019
// and VITE_ERP_FASTAPI_RELEASE_UID=00000000-0000-4000-8000-000000000011.
import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { resolve } from "node:path";
import {
  buildStaticSiteFastApiCredentialErrorMessage,
  buildStaticSiteFastApiCredentialResponseMessage,
  buildStaticSiteIframeInitializeMessage,
} from "@dev-mainsequence/command-center-sdk/embed";

const [, , dist] = process.argv;
assert.ok(dist, "Pass the built ERP site directory.");
const { chromium } = createRequire(import.meta.url)("playwright");
const browser = await chromium.launch({
  executablePath: process.env.CHROME_EXECUTABLE ?? "/opt/google/chrome/chrome",
});
const trustedHost = "http://127.0.0.1:41019";
const differentHost = "http://127.0.0.1:41021";
const erp = "http://127.0.0.1:41020";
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
  await page.route(trustedHost + "/", route => route.fulfill({ contentType: "text/html", body: shell }));
  await page.route(differentHost + "/", route => route.fulfill({ contentType: "text/html", body: shell }));
  await page.route(erp + "/**", route => {
    const pathname = new URL(route.request().url()).pathname;
    if (pathname === "/api/erp/v1/bootstrap/") return route.fulfill({ json: {
      modules: [], preferences: { hidden_module_keys: [], version: 0 }, policy_version: 0,
      can_manage: true, organization_environment_uid: "00000000-0000-4000-8000-000000000021",
    } });
    if (pathname === "/api/erp/v1/connector-catalog/") return route.fulfill({ json: { connectors: [], can_manage: true } });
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

  await page.route(trustedHost + "/", route => route.fulfill({
    contentType: "text/html",
    body: shell.replace("window.replyToReady = false;", "window.replyToReady = true;")
      .replace("window.credentialReplies = [];", 'window.credentialReplies = ["denied"];'),
  }));
  await page.goto(trustedHost);
  await app.getByRole("heading", { name: "ERP is unavailable", exact: true }).waitFor();
  await page.clock.fastForward(30_000);
  assert.equal(await page.evaluate(() => window.credentialRequests), 1);
  console.log("Verified origin mismatch, bounded session timeout, automatic cold-start recovery, and terminal access denial.");
} finally {
  await browser.close();
}
