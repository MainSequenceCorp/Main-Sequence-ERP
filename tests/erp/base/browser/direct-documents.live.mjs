// Only the API owner's disposable, guarded Base fixture accepts these requests.
// The shell identity and empty Finance queue are synthetic. All Base calls use
// the actual API response, including the first response discarded on purpose.
import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { createServer } from "vite";

const { chromium } = createRequire(import.meta.url)("playwright");
const { BASE_FIXTURE_PORT: port, BASE_FIXTURE_DATASOURCE: expected, BASE_FIXTURE_COMPANY_UID: company } = process.env;
assert.match(port, /^[1-9]\d{0,4}$/);
for (const uid of [expected, company]) assert.match(uid, /^[a-f0-9-]{36}$/);
const base = new URL("http://127.0.0.1:" + port);
const root = "/api/base/v1/documents/";
const contract = "base.document-intake@v1";
const ready = "/api/finance/v1/ready/";
const headers = { "X-ERP-Synthetic-Base": "direct-test-only" };
async function verifyRuntime() {
  const response = await fetch(new URL("/fixture/ready/", base),
    { headers, signal: AbortSignal.timeout(10000), redirect: "error" });
  assert.equal(response.status, 200);
  const local = await response.json();
  assert.ok(local.local_mode === true && local.dialect === "sqlite" && local.status === "ready" &&
    local.data_source_uid === expected, "Require a verified disposable SQLite fixture");
}
await verifyRuntime();
const site = await createServer({ configFile: false, envDir: false, cacheDir: "node_modules/.vite-base-readback",
  server: { host: "127.0.0.1", port: 0, watch: null, hmr: false }, optimizeDeps: { entries: ["index.html"] } });
let browser;
try {
  await site.listen();
  const origin = new URL(site.resolvedUrls.local[0]).origin;
  browser = await chromium.launch({ executablePath: process.env.ERP_TEST_CHROME || "/opt/google/chrome/chrome" });
  for (const mobile of [false, true]) {
    const page = await browser.newPage({ viewport: {width: mobile ? 375 : 1280, height: 812},
      hasTouch: mobile, isMobile: mobile, colorScheme: mobile ? "dark" : "light" });
    page.setDefaultTimeout(20000);
    const errors = [], sent = [], saved = [];
    let permissions, count, progressed, history, received;
    page.on("pageerror", e => errors.push(e.name));
    await page.route("**/api/**", async route => {
      const request = route.request();
      const url = new URL(request.url());
      const {pathname, search} = url;
      const method = request.method();
      assert.equal(url.origin, origin);
      if (pathname === "/api/erp/v1/bootstrap/" && method === "GET") return route.fulfill({ json: {
        modules: ["base", "finance"].map(key => ({ key, provisioned: true, active: true, can_access: true, prerequisites: [] })),
        preferences: { hidden_module_keys: [], version: 1 }, policy_version: 1, can_manage: false,
        current_user: { uid: "operator" }, organization_environment_uid: "local",
      } });
      if (pathname === "/api/finance/v2/document-deliveries/" && method === "GET") {
        return route.fulfill({json: {contract: "finance.document-admission@v2", items: [], page_index: 0, has_next: false}});
      }
      const sync = saved[0] && root + saved[0].document_uid + "/revisions/1/sync/";
      let body;
      if (method === "POST" && !search && (pathname === root || pathname === sync)) {
        await verifyRuntime();
        assert.equal(permissions?.companies.length, 1);
        assert.equal(permissions.companies[0].uid, company);
        assert.equal(permissions.can_upload, true);
        const command = request.postDataJSON();
        assert.equal(command.operating_company_uid, company);
        if (pathname === root) {
          assert.equal(command.media_type, "image/png");
          assert.equal(command.content_base64, received);
          assert.equal(command.document_uid, sent.length === 2 ? saved[0].document_uid : undefined);
          assert.equal(command.expected_head_revision, sent.length === 2 ? 1 : 0);
          assert.ok(sent.length < 3);
          sent.push(command);
        } else {
          assert.deepEqual(command, {operating_company_uid: company, expected_version: saved[0].version});
        }
        body = JSON.stringify(command);
      } else if (method !== "GET" || ![ready, root + "capabilities/", root].includes(pathname)) {
        errors.push("unexpected request");
        return route.abort();
      } else if (pathname === root) {
        assert.equal(url.searchParams.get("operating_company_uid"), company);
      }
      const response = await fetch(new URL(pathname + search, base), { method, body, redirect: "error",
        signal: AbortSignal.timeout(20000), headers: { ...headers, "Content-Type": "application/json" } });
      assert.ok(response.ok, pathname + " returned " + response.status);
      const json = await response.json();
      if (pathname === ready) assert.ok(json.contracts.includes(contract));
      else assert.equal(json.contract, contract);
      if (pathname === root + "capabilities/") permissions = json;
      if (pathname === root && method === "GET") {
        if (url.searchParams.has("document_uid")) history = json;
        else count = json.total;
      }
      if (pathname === root && method === "POST") {
        saved.push(json);
        if (saved.length === 1) return route.abort();
      }
      if (pathname === sync) progressed = json;
      return route.fulfill({json, status: response.status});
    });
    const button = name => page.getByRole("button", {name, exact: true});
    async function open() {
      const gate = page.waitForResponse(r => r.url().endsWith(ready));
      await page.goto(origin + "/finance/document-reviews");
      const contracts = (await (await gate).json()).contracts;
      if (contracts.some(c => c.startsWith("finance.document-admission@"))) await button("Upload or track documents").click();
      await button("Upload document").waitFor();
      await page.getByText("Loading documents…", {exact: true}).waitFor({state: "hidden"});
    }
    await open();
    const before = count;
    assert.ok(Number.isInteger(before));
    received = await page.evaluate(() => {
      const canvas = document.createElement("canvas");
      canvas.width = canvas.height = 1;
      const ctx = canvas.getContext("2d");
      ctx.fillStyle = "#" + crypto.getRandomValues(new Uint8Array(3)).toHex();
      ctx.fillRect(0, 0, 1, 1);
      return canvas.toDataURL("image/png").split(",")[1];
    });
    const file = { name: "test.png", mimeType: "image/png", buffer: Buffer.from(received, "base64") };
    const input = page.locator('input[type="file"]');
    await button("Upload document").click();
    await input.setInputFiles(file);
    await button("Save document").click();
    await button("Retry same upload").click();
    await button("Start extraction").waitFor();
    assert.deepEqual(sent[0], sent[1]);
    assert.equal(saved[0].document_uid, saved[1].document_uid);
    assert.equal(history.total, 1);
    assert.equal(history.items[0].status, "queued");
    await button("Start extraction").click();
    await page.getByText("Extracted", {exact:true}).waitFor();
    assert.equal(progressed.status, "succeeded");
    assert.equal(history.items[0].version, progressed.version);
    await button("Add version").click();
    await input.setInputFiles(file);
    await button("Save new version").click();
    await page.getByText("Duplicate", {exact:true}).waitFor();
    const label = saved[0].display_name;
    await open();
    const current = page.locator("section.direct-document").filter({hasText: label + " · Version 2 · Current"});
    await current.getByRole("button", {name:"Version history"}).click();
    await page.getByText("Extracted", {exact:true}).waitFor();
    assert.equal(count, before + 1);
    assert.equal(history.total, 2);
    assert.deepEqual(history.items.map(row => [row.revision, row.is_head, row.status, row.can_sync]),
      [[2,true,"duplicate",false],[1,false,"succeeded",false]]);
    assert.ok(history.items.every(row => row.document_uid === saved[0].document_uid &&
      row.operating_company_uid === company && !("content_base64" in row) && !("run_uid" in row)));
    assert.equal(await button("Add version").count(), 1);
    assert.deepEqual(errors, []);
    console.log("Verified one saved document after retry, extraction and two versions after reload", mobile ? "phone" : "desktop");
    await page.close();
  }
} finally {
  await browser?.close();
  await site.close();
}
