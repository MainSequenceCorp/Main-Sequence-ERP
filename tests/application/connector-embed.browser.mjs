import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { assertConnectorLayout } from "@dev-mainsequence/erp-connector-base/testing";

const { chromium } = createRequire(import.meta.url)("playwright");
const origin = process.env.ERP_EMBED_TEST_ORIGIN ?? "http://127.0.0.1:38644";
const browser = await chromium.launch({ executablePath: process.env.CHROME_EXECUTABLE ?? "/opt/google/chrome/chrome" });

try {
  const page = await browser.newPage();
  page.setDefaultTimeout(20_000);
  const catalog = "**/api/erp/v1/connector-catalog/";
  const discovered = page.waitForResponse(catalog);
  await page.goto(origin + "/connectors");
  const settings = await (await discovered).json();
  const installed = new Map(settings.connectors.filter(row => row.enabled === true && row.site).map(row => [row.key, row.site]));
  assert.ok(installed.size > 0, "Run against a local ERP with enabled connector sites");
  for (const [key, site] of installed) {
    await page.goto(origin + "/connectors");
    const name = key.split("-").map(word => word[0].toUpperCase() + word.slice(1)).join(" ");
    const configured = page.waitForResponse(response => {
      const url = new URL(response.url());
      return url.origin === site.origin && url.pathname === "/api/connector/v1/configuration/";
    });
    await page.getByRole("button", { name: "Configure " + name, exact: true }).click();
    const response = await configured;
    assert.equal(response.status(), 200, name + " configuration");
    const configuration = await response.json();
    const request = response.request();
    assert.equal(new URL(request.frame().url()).origin, site.origin);
    assert.equal(request.frame().parentFrame(), page.mainFrame());
    const dialog = page.getByRole("dialog", {name, exact: true});
    await dialog.waitFor();
    const content = dialog.frameLocator("iframe").locator(".erp-connector-content");
    await content.waitFor();
    assert.equal(await dialog.getByRole("heading", {name, exact: true}).count(), 1);
    assert.equal(await content.getByText(name, {exact: true}).count(), 0);
    const plain = ["google-workspace", "banking"].includes(key);
    for (const width of [1280, 375, 320]) {
      await page.setViewportSize({width, height: 820});
      await assertConnectorLayout(content, { minimumWidth: 250 });
      for (const surface of [dialog, content]) {
        const edges = await surface.evaluate(el => {
          const style = getComputedStyle(el);
          return [style.borderTopWidth, style.borderRightWidth, style.borderBottomWidth, style.borderLeftWidth];
        });
        if (surface === dialog || plain) {
          assert.deepEqual(edges, Array(4).fill(surface === dialog ? "1px" : "0px"), name + " border at " + width);
        }
      }
    }
    await page.setViewportSize({width: 1280, height: 820});
    if (configuration.setup_required) {
      await dialog.frameLocator("iframe").getByText(configuration.setup_required, { exact: true }).waitFor();
    }
    assert.equal(new URL(page.url()).pathname, "/connectors");
    await dialog.getByRole("button", {name: "Close"}).click();
    await dialog.waitFor({state: "detached"});
    assert.equal(page.frames().filter(frame => frame.url().startsWith(site.origin)).length, 0);
    assert.equal(await page.getByRole("button", {name: "Configure " + name, exact: true}).evaluate(button => button === document.activeElement), true);
    await page.getByRole("button", {name: "Configure " + name, exact: true}).click();
    await dialog.waitFor();
    await page.route(catalog, route => route.fulfill({ json: {
      ...settings, connectors: settings.connectors.map(row => row.key === key ? { ...row, enabled: false } : row),
    } }));
    await page.evaluate(() => dispatchEvent(new Event("focus")));
    await dialog.waitFor({state: "detached"});
    await page.getByRole("button", {name: "Configure " + name, exact: true}).waitFor({state: "detached"});
    assert.equal(page.frames().filter(frame => frame.url().startsWith(site.origin)).length, 0);
    await page.unroute(catalog);
    const direct = await browser.newPage();
    const requests = [];
    direct.on("request", req => { if (new URL(req.url()).pathname.startsWith("/api/connector/")) requests.push(req.url()); });
    await direct.goto(site.origin);
    await direct.getByRole("status").filter({ hasText: "inside ERP" }).waitFor();
    assert.equal(await direct.getByRole("heading", {name, exact: true}).count(), 1);
    assert.equal(await direct.getByRole("button").count(), 0);
    // The same child in an unauthorized immediate parent also remains inert.
    await direct.route("http://127.0.0.1:41008/", route => route.fulfill({
      contentType: "text/html", body: '<iframe src="' + site.origin + '"></iframe>',
    }));
    await direct.goto("http://127.0.0.1:41008/");
    const child = direct.frameLocator("iframe");
    await child.locator("body").waitFor({state: "attached"});
    await direct.waitForLoadState("networkidle");
    assert.equal(await child.getByRole("button").count(), 0);
    const wrongParentFrame = direct.frames().find(frame => frame.parentFrame());
    assert.ok(wrongParentFrame);
    if (wrongParentFrame.url().startsWith(site.origin)) {
      await child.getByText(/inside ERP/).waitFor();
    } else {
      assert.equal(wrongParentFrame.url(), "chrome-error://chromewebdata/", "Chromium blocked the frame");
    }
    assert.deepEqual(requests, []);
    await direct.close();
    console.log("Passed local top-level modal, OFF cleanup, standalone and wrong parent for " + key);
  }
} finally {
  await browser.close();
}
