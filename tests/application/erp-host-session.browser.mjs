// Use an ERP artifact built with VITE_COMMAND_CENTER_ORIGIN=http://127.0.0.1:41019
// and VITE_ERP_FASTAPI_RELEASE_UID=00000000-0000-4000-8000-000000000011.
import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { resolve } from "node:path";
import { buildStaticSiteIframeInitializeMessage } from "@dev-mainsequence/command-center-sdk/embed";

const [, , dist] = process.argv;
assert.ok(dist, "Pass the built ERP site directory.");
const { chromium } = createRequire(import.meta.url)("playwright");
const browser = await chromium.launch({
  executablePath: process.env.CHROME_EXECUTABLE ?? "/opt/google/chrome/chrome",
});
const trustedHost = "http://127.0.0.1:41019";
const differentHost = "http://127.0.0.1:41021";
const erp = "http://127.0.0.1:41020";
const initialize = buildStaticSiteIframeInitializeMessage({
  channel: "mainsequence.crm",
  context: {
    themeId: "quartz-light", themeMode: "light", locale: "en",
    userUid: "00000000-0000-4000-8000-000000000001",
  },
});
const shell = `<!doctype html><title>Command Center fixture</title>
<iframe title="ERP"></iframe>
<script>
  window.readySignals = 0;
  window.credentialRequests = 0;
  window.replyToReady = false;
  const frame = document.querySelector("iframe");
  window.addEventListener("message", event => {
    if (event.source !== frame.contentWindow || event.origin !== ${JSON.stringify(erp)}) return;
    if (event.data?.type === "ready") {
      window.readySignals += 1;
      if (window.replyToReady) event.source.postMessage(${JSON.stringify(initialize)}, event.origin);
    }
    if (event.data?.type === "fastapi-credential-request") window.credentialRequests += 1;
  });
  frame.src = ${JSON.stringify(erp + "/connectors")};
</script>`;

try {
  const page = await browser.newPage();
  await page.route(trustedHost + "/", route => route.fulfill({ contentType: "text/html", body: shell }));
  await page.route(differentHost + "/", route => route.fulfill({ contentType: "text/html", body: shell }));
  await page.route(erp + "/**", route => {
    const pathname = new URL(route.request().url()).pathname;
    return route.fulfill({ path: resolve(dist, pathname === "/connectors" ? "index.html" : "." + pathname) });
  });
  const app = page.frameLocator('iframe[title="ERP"]');
  const feedback = app.locator("section");

  await page.goto(differentHost);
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

  await page.evaluate(() => { window.replyToReady = true; });
  await app.getByRole("button", { name: "Retry", exact: true }).click();
  await page.waitForFunction(() => window.credentialRequests > 0);
  await page.clock.fastForward(15_000);
  assert.equal(await page.evaluate(() => window.readySignals), 2);
  assert.equal(await app.getByText(/Command Center did not establish a session/).count(), 0);
  console.log("Verified immediate origin mismatch, bounded session timeout, and retry recovery.");
} finally {
  await browser.close();
}
