import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { createServer } from "vite";
import { checkDocumentReviews } from "./document-reviews.mjs";

const { chromium } = createRequire(import.meta.url)("playwright");
const entry = "tests/erp/finance/browser/intake.fixture.tsx";
const server = await createServer({ configFile: false, envDir: false, cacheDir: "node_modules/.vite-intake",
  server: { host: "127.0.0.1", port: 0, watch: null, hmr: false }, optimizeDeps: { entries: [entry, "index.html"] } });
await server.listen();
let browser;
try {
  browser = await chromium.launch({ executablePath: process.env.ERP_TEST_CHROME || "/opt/google/chrome/chrome" });
  for (const mobile of [false, true]) for (const colorScheme of ["light", "dark"]) {
    const page = await browser.newPage({ viewport: { width: mobile ? 390 : 1280, height: 844 },
      hasTouch: mobile, isMobile: mobile, colorScheme });
    page.setDefaultTimeout(7500);
    const doc = { contract: "finance.document-admission@v1", receipt_uid: "scan", source: "drive",
      version: 1, operating_company_uid: "company", operating_company_display_name: "Test Bikes",
      reference: "A-104", status: "review", original_confirmed: false, differences: ["original"],
      actions: ["link", "separate", "defer"], target_uid: null, target_kind: null,
      candidates: [{ target_uid: "bill", target_kind: "invoice", display_name: "A-104 · EUR 120", version: 4 }],
      private_path: "private-folder", original_sha256: "hidden-digest" };
    const linked = { ...doc, version: 2, status: "linked", actions: [], candidates: [], target_kind: "invoice",
      target_uid: "bill", target_version: 4, original_confirmed: true };
    const movement = { booking_date: "2026-12-01", signed_amount: "-30.00", currency_code: "EUR" };
    const statement = { ...movement, contract: "finance.statement-intake@v1", receipt_uid: "row",
      version: 2, origin: "user_upload", bank_account_uid: "card", entry_kind: "purchase", page: 1, row_locator: 2,
      outcome: "review", actions: ["link", "separate"], candidates: [1, 2].map(n => ({ ...movement,
        movement_uid: "move-" + n, display_name: "Card •1234", version: 1, origin: "other" })) };
    const requests = [], writes = [], errors = [];
    let resolved = false, wrongCompany = false, statementLinked = false;
    page.on("pageerror", e => errors.push(e.message));
    await page.route("**/intake-test*", route => route.fulfill({ contentType: "text/html",
      body: '<meta name="viewport" content="width=device-width, initial-scale=1"><div id="root"></div><script type="module" src="/' + entry + '"></script>' }));
    await page.route("**/api/**", route => {
      const request = route.request();
      const url = new URL(request.url());
      const path = url.pathname;
      requests.push(url);
      if (path.endsWith("/invoices/bill/")) return route.fulfill({ json: {
        uid: "bill", operating_company_uid: "company", version: 4,
      } });
      if (request.method() === "POST") {
        writes.push(request.postDataJSON());
        if (path.endsWith("/scan/decision/")) return route.abort();
        if (path.endsWith("/row/decision/") && writes.at(-1).action === "link") {
          statementLinked = true;
          return route.abort();
        }
        return route.fulfill({ status: 409, json: { detail: "Stale" } });
      }
      if (path.includes("/intake/operations/") && statementLinked) {
        Object.assign(statement, { outcome: "linked", actions: [], candidates: [], version: 3, movement_uid: "move-1", movement_version: 1 });
        return route.fulfill({ json: statement });
      }
      if (path.includes("/operations/")) {
        resolved = true;
        return route.fulfill({ json: linked });
      }
      const bank = path.endsWith("/intake/statements/");
      const items = bank ? [statement] : url.searchParams.has("review") ? (resolved ? [] : [doc])
        : [linked, ...["one", "two"].map(receipt_uid => ({ ...linked, source: "inbox", receipt_uid,
            operating_company_uid: wrongCompany ? "wrong" : "company" }))];
      return route.fulfill({ json: { contract: bank ? statement.contract : doc.contract, items, page_index: 0, has_next: false } });
    });
    const go = query => page.goto(server.resolvedUrls.local[0] + "intake-test?" + query);
    const button = name => page.getByRole("button", { name, exact: true });
    const link = button("Link to existing");
    const reason = page.getByRole("textbox", { name: /Reason/ });
    await go("queue&legacy");
    await page.getByText("Invoice import review is unavailable.").waitFor();
    assert.equal(requests.length, 0);
    await go("queue&reader");
    await page.getByText(/A-104/).waitFor();
    assert.equal(await link.count(), 0);
    await go("queue");
    await button("Keep separate").click();
    await reason.fill("Second invoice");
    assert.ok(await button("Confirm separate record").isDisabled());
    await button("Cancel").click();
    await link.click();
    const help = button("Help for Reason");
    if (mobile) await help.tap();
    else await help.hover();
    await page.getByRole("tooltip").waitFor();
    await page.keyboard.press("Escape");
    await page.getByRole("tooltip").waitFor({ state: "hidden" });
    assert.equal(writes.length, 0);
    await page.getByLabel("Existing record", { exact: true }).first().click();
    await page.getByText("A-104 · EUR 120", { exact: true }).last().click();
    await reason.fill("Verified the original");
    await button("Confirm link").click();
    await page.getByRole("link", { name: "Open supplier bill" }).waitFor();
    await page.getByText("No entries found.").waitFor();
    assert.equal(writes.length, 1);
    const { request_uid, ...command } = writes[0];
    assert.deepEqual(command, { action: "link", expected_version: 1, reason: "Verified the original",
      target_kind: "invoice", target_uid: "bill", expected_target_version: 4 });
    assert.ok(requests.some(url => url.pathname.endsWith("/document-deliveries/operations/" + request_uid + "/")));
    await go("history");
    await page.getByText(/Google Drive/).waitFor();
    assert.equal(await page.getByText(/Gmail/).count(), 2);
    assert.doesNotMatch(await page.locator("body").innerText(), /hidden-digest|private-folder/);
    assert.equal(requests.at(-1).searchParams.get("target_uid"), "bill");
    wrongCompany = true;
    await button("Reload entries").click();
    await page.getByRole("alert").waitFor();
    assert.equal(await page.getByText(/Google Drive/).count(), 0);
    await go("bank");
    await page.getByText(/No distinct match/).waitFor();
    assert.equal(await link.count(), 0);
    assert.equal(requests.at(-1).searchParams.get("bank_account_uid"), "card");
    await button("Keep separate").click();
    await reason.fill("Second purchase");
    await button("Confirm separate record").click();
    await page.getByRole("alert").waitFor();
    assert.equal(await button("Keep separate").count(), 0);
    assert.equal(writes.length, 2);
    assert.equal(writes[1].action, "separate");
    assert.equal(writes[1].expected_version, 2);
    assert.equal(requests.at(-1).pathname, "/api/finance/v1/intake/statements/row/decision/");
    statement.candidates[0].origin = "user_upload";
    statement.candidates[0].page = 1;
    statement.candidates[0].row_locator = 1;
    await button("Reload entries").click();
    await link.click();
    await page.getByLabel("Existing record", { exact: true }).first().click();
    await page.getByText(/Page 1, row 1/).last().click();
    await reason.fill("Verified booking reference");
    // Simulate the recorded result becoming visible only through operation recovery.
    await button("Confirm link").click();
    await page.getByText("Finance confirmed the decision.").waitFor();
    assert.ok(statementLinked);
    assert.equal(writes.length, 3);
    assert.equal(writes[2].movement_uid, "move-1");
    assert.equal(writes[2].expected_movement_version, 1);
    assert.ok(requests.some(url => url.pathname.endsWith("/intake/operations/" + writes[2].request_uid + "/")));
    assert.ok(!requests.some(url => url.pathname.includes("/intake/exports/")));

    // Export capability works alone and alongside ordinary paged statements.
    const exportRoot = "/api/finance/v1/intake/exports/";
    const csv = { ...movement, contract: "finance.export-intake@v1", receipt_uid: "csv",
      version: 1, origin: "user_upload", bank_account_uid: "card", account_kind: "credit_card",
      entry_kind: "purchase", source_format: "csv", csv_record: 2, json_pointer: null, coverage: "partial",
      row_locator: 1, outcome: "review", actions: ["link", "separate"], evidence_uid: "private-evidence",
      candidates: [{ ...movement, page: null, row_locator: 1, display_name: "Card •1234 · Other upload",
        movement_uid: "other", origin: "user_upload", version: 5 }] };
    const json = { ...csv, source_format: "json", csv_record: null, row_locator: 2, receipt_uid: "json",
      actions: [], candidates: [], json_pointer: "/entries/1" };
    const hidden = { ...json, receipt_uid: "hidden", row_locator: 3, evidence_uid: null, json_pointer: null };
    let recover = false;
    const exportWrites = [];
    await page.route("**/api/finance/v1/intake/**", route => {
      const request = route.request();
      const url = new URL(request.url());
      if (url.pathname === exportRoot) {
        assert.equal(request.method(), "GET");
        assert.deepEqual(Object.fromEntries(url.searchParams), { bank_account_uid: "card", page_index: "0" });
        return route.fulfill({ json: { contract: csv.contract, items: [csv, json, hidden], page_index: 0, has_next: false } });
      }
      if (url.pathname === exportRoot + "csv/decision/" && request.method() === "POST") {
        exportWrites.push(request.postDataJSON());
        return route.abort();
      }
      if (exportWrites.length && url.pathname === "/api/finance/v1/intake/operations/" + exportWrites[0].request_uid + "/") {
        assert.equal(request.method(), "GET");
        if (!recover) return route.abort();
        Object.assign(csv, { version: 2, outcome: "linked", movement_uid: "other", movement_version: 5,
          actions: [], candidates: [] });
        return route.fulfill({ json: csv });
      }
      return route.fallback();
    });
    await go("bank&exports&onlyExport&reader");
    await page.getByText("CSV record 2", { exact: true }).waitFor();
    await page.getByText("JSON path /entries/1", { exact: true }).waitFor();
    await page.getByText("JSON entry 3 · Location private", { exact: true }).waitFor();
    await page.getByText(/Balance not verified/).waitFor();
    assert.equal(await link.count(), 0);
    assert.doesNotMatch(await page.locator("body").innerText(), /private-evidence|Page null|Page undefined|Statement entries/);
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth));
    await go("bank&exports");
    await page.getByRole("heading", { name: "Statement entries" }).waitFor();
    await page.getByRole("heading", { name: "Transaction exports" }).waitFor();
    await button("Keep separate").click();
    await button("Cancel").click();
    assert.equal(exportWrites.length, 0);
    await link.click();
    await page.getByLabel("Existing record", { exact: true }).first().click();
    await page.getByText("Card •1234 · Other upload", { exact: true }).last().click();
    await reason.fill("Verified both files");
    await button("Confirm link").click();
    await button("Check decision").waitFor();
    recover = true;
    await button("Check decision").click();
    await page.getByText("Finance confirmed the decision.").waitFor();
    assert.equal(exportWrites.length, 1);
    const { request_uid: operation, ...decision } = exportWrites[0];
    assert.ok(operation);
    assert.deepEqual(decision, { action: "link", expected_version: 1, reason: "Verified both files",
      movement_uid: "other", expected_movement_version: 5 });
    // Exercise the real readiness gate and entry point as well as the scoped fixture.
    let advertised = [];
    await page.route("**/api/erp/v1/bootstrap/", route => route.fulfill({ json: {
      modules: ["base", "finance"].map(key => ({ key, provisioned: true, active: true, can_access: true, prerequisites: [] })),
      preferences: { hidden_module_keys: [], version: 1 }, policy_version: 1, can_manage: false,
      current_user: { uid: "operator" }, organization_environment_uid: "local",
    } }));
    await page.route("**/api/finance/v1/ready/", route => route.fulfill({ json: {
      capabilities: ["finance.read"], sales_enabled: false, contracts: advertised,
    } }));
    await page.route("**/api/finance/v1/invoices/discovery/", route => route.fulfill({ json: {
      contract: "command-center.resource_discovery@v1",
      resource: { id: "invoices", label: "Invoices and bills", item_label: "record", identity: { fields: ["uid"] } },
      list: { controls: { search: null, filters: [], ordering: [] },
        columns: [{ id: "name", header: "Name", value_path: "name", data_type: "text",
          default_visible: true, hideable: false, importance: "primary" }] }, bulk_actions: [],
    } }));
    await page.route(url => url.pathname === "/api/finance/v1/invoices/", route => route.fulfill({ json: {
      items: [], pageInfo: { pageIndex: 0, pageSize: 25, totalItems: 0, hasNextPage: false, hasPreviousPage: false },
    } }));
    await page.goto(server.resolvedUrls.local[0] + "finance/invoices");
    await page.getByRole("heading", { name: "Invoices and bills", exact: true }).waitFor().catch(async error => {
      console.error(errors, (await page.locator("body").innerText()).slice(0,600),requests.slice(-3).map(u=>u.pathname));
      throw error;
    });
    assert.equal(await button("Review imports").count(), 0);
    advertised = [doc.contract];
    await page.reload();
    await button("Review imports").click();
    await page.waitForURL("**/finance/document-reviews");
    await page.getByText("No entries found.").waitFor();
    assert.equal(writes.length, 3);
    // Synthetic response from Finance #31's authenticated SQLite route test.
    const version2 = "finance.document-admission@v2";
    advertised = [doc.contract, version2];
    await page.route("**/api/finance/v2/document-deliveries/?*", route => route.fulfill({ json: {
      contract: version2, page_index: 0, has_next: false,
      items: [{ contract: version2, receipt_uid: "11e965a0-5591-53d5-8ff4-f58a0d64ba5b", version: 1,
        source_channel: "cloud_storage", source_display_name: "Google Drive",
        operating_company_uid: "3652e02f-777b-4325-8501-476b842d6f30",
        operating_company_display_name: "Finance fixture 64460f73", segment: 1,
        document_kind: "purchase_receipt", reference: null,
        summary: { supplier_display_name: "Finance fixture e2a4b80a", issue_date: "2026-12-01",
          currency: "EUR", gross_total: "120.00" }, status: "review", original_confirmed: true,
        can_download_original: true, occurred_at: "2026-12-29T14:04:32.349050Z",
        target_kind: null, target_uid: null, target_version: null,
        differences: ["purchase_receipt", "reference"], candidates: [], actions: ["defer"] }],
    } }));
    await page.goto(server.resolvedUrls.local[0] + "finance/invoices");
    await button("Review imports").click();
    await page.getByText(/Purchase receipt · Finance fixture e2a4b80a · 2026-12-01 · EUR 120.00/).waitFor();
    assert.equal(await button("Defer").count(), 0);
    assert.equal(await button("Download submitted original").count(), 0);
    await checkDocumentReviews(page, go, button);
    assert.deepEqual(errors, []);
    console.log("Intake review passed", mobile ? "phone" : "desktop", colorScheme);
    await page.close();
  }
} finally {
  await browser?.close();
  await server.close();
}
