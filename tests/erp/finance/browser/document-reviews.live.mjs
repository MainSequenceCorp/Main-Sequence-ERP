// The Finance owner's disposable, read-only SQLite fixture can include an exact
// Drive receipt, a bill shared by two inboxes and Drive, or both.
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFile } from "node:fs/promises";
import { createRequire } from "node:module";
import { createServer } from "vite";

const { chromium } = createRequire(import.meta.url)("playwright");
const { FINANCE_FIXTURE_PORT: port, FINANCE_FIXTURE_COMPANY_UID: company, FINANCE_FIXTURE_BILL_UID: bill,
  FINANCE_FIXTURE_RECEIPT_UID: receiptId, FINANCE_FIXTURE_SHA256: digest } = process.env;
assert.match(port, /^[1-9]\d{0,4}$/);
assert.ok(bill || receiptId);
for (const uid of [company, ...[bill, receiptId].filter(Boolean)]) assert.match(uid, /^[a-f0-9-]{36}$/);
if (receiptId) assert.match(digest, /^[a-f0-9]{64}$/);
const api = new URL("http://127.0.0.1:" + port);
const ready = "/api/finance/v1/ready/";
const deliveries = "/api/finance/v2/document-deliveries/";
const entry = "tests/erp/finance/browser/intake.fixture.tsx";
const site = await createServer({
  configFile: false, envDir: false, cacheDir: "node_modules/.vite-drive-readback",
  server: { host: "127.0.0.1", port: 0, watch: null, hmr: false },
  optimizeDeps: { entries: [entry, "index.html"] },
});
let browser;
try {
  await site.listen();
  const origin = new URL(site.resolvedUrls.local[0]).origin;
  browser = await chromium.launch({ executablePath: process.env.ERP_TEST_CHROME || "/opt/google/chrome/chrome" });
  for (const mobile of [false, true]) {
    const page = await browser.newPage({
      viewport: { width: mobile ? 390 : 1280, height: 844 },
      hasTouch: mobile, isMobile: mobile, colorScheme: mobile ? "dark" : "light",
    });
    page.setDefaultTimeout(15000);
    const errors = [];
    let downloadPath, original;
    page.on("pageerror", error => errors.push(error.name));
    await page.route("**/history-test?*", route => route.fulfill({ contentType: "text/html",
      body: '<meta name="viewport" content="width=device-width, initial-scale=1"><div id="root"></div><script type="module" src="/' + entry + '"></script>' }));
    await page.route("**/api/**", async route => {
      const request = route.request();
      const { pathname, search, origin: caller } = new URL(request.url());
      if (request.method() !== "GET" || caller !== origin) {
        errors.push("unexpected request");
        return route.abort();
      }
      if (pathname === "/api/erp/v1/bootstrap/") return route.fulfill({ json: {
        modules: ["base", "finance"].map(key => ({ key, provisioned: true, active: true, can_access: true, prerequisites: [] })),
        preferences: { hidden_module_keys: [], version: 1 }, policy_version: 1, can_manage: false,
        current_user: { uid: "operator" }, organization_environment_uid: "local",
      } });
      if (pathname !== ready && pathname !== deliveries && pathname + search !== downloadPath) {
        errors.push("unexpected path");
        return route.abort();
      }
      // Only a fixed loopback origin receives GETs, with no browser credentials or redirects.
      const response = await fetch(new URL(pathname + search, api), {
        redirect: "error", signal: AbortSignal.timeout(10000),
      });
      const body = Buffer.from(await response.arrayBuffer());
      if (pathname + search === downloadPath) original = body;
      return route.fulfill({ status: response.status, body, contentType: response.headers.get("content-type") });
    });
    const responseFor = path => page.waitForResponse(r => new URL(r.url()).pathname === path && r.ok());
    const capabilities = responseFor(ready);
    const queue = responseFor(deliveries);
    await page.goto(origin + "/finance/document-reviews");
    const contract = "finance.document-admission@v2";
    assert.ok((await (await capabilities).json()).contracts.includes(contract));
    const review = await (await queue).json();
    assert.equal(review.contract, contract);
    const receipt = review.items.find(item => item.document_kind === "purchase_receipt" && item.reference === null &&
      (!receiptId || item.receipt_uid === receiptId));
    assert.ok(receipt?.can_download_original);
    assert.equal(receipt.source_channel, "cloud_storage");
    if (receiptId) assert.equal(review.items.filter(item => item.receipt_uid === receiptId).length, 1);
    assert.equal(receipt.operating_company_uid, company);
    await page.getByText(/Reference unavailable/).first().waitFor();
    await page.getByText(/Purchase receipt · /).first().waitFor();
    assert.equal(original, undefined);
    downloadPath = deliveries + receipt.receipt_uid + "/original/?expected_version=" + receipt.version;
    const download = page.waitForEvent("download");
    const index = review.items.filter(item => item.can_download_original).indexOf(receipt);
    await page.getByRole("button", { name: "Download submitted original", exact: true }).nth(index).click();
    const file = await download;
    assert.match(file.suggestedFilename(), /^submitted-original\.(pdf|jpg|png)$/);
    assert.ok(original?.length && (await readFile(await file.path())).equals(original));
    if (digest) assert.equal(createHash("sha256").update(original).digest("hex"), digest);
    await file.delete();

    const historyUrl = origin + "/history-test?v2&onlyV2&target=" + bill + "&company=" + company;
    for (const reload of bill ? [false, true] : []) {
      const history = responseFor(deliveries);
      if (reload) await page.reload();
      else await page.goto(historyUrl);
      const response = await history;
      const query = new URL(response.url()).searchParams;
      assert.equal(query.get("target_uid"), bill);
      assert.equal(query.get("operating_company_uid"), company);
      const { items } = await response.json();
      assert.equal(items.length, 3);
      assert.equal(new Set(items.map(item => item.receipt_uid)).size, 3);
      assert.ok(items.every(item => item.target_kind === "invoice" && item.target_uid === bill &&
        item.operating_company_uid === company && !("original_sha256" in item)));
      assert.deepEqual(items.map(item => item.source_channel).sort(), ["cloud_storage", "email", "email"]);
      await page.getByText(/Google Drive · /).waitFor();
      assert.equal(await page.getByText(/Gmail · /).count(), 2);
      assert.equal(await page.getByRole("alert").count(), 0);
      assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth));
    }
    assert.deepEqual(errors, []);
    console.log("Verified Finance v2 review and explicit download", { mobile, digestVerified: !!digest, history: !!bill });
    await page.close();
  }
} finally {
  await browser?.close();
  await site.close();
}
