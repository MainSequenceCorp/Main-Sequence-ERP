import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { assertCommandCenterPageLayout } from "@dev-mainsequence/command-center-sdk/layout/testing";
import { assertConnectorLayout } from "@dev-mainsequence/erp-connector-base/testing";

const { chromium } = createRequire(import.meta.url)("playwright");
const origin = process.env.ERP_SETTINGS_TEST_ORIGIN ?? "http://127.0.0.1:5176";
const siteOrigin = "http://127.0.0.1:41008";
const siteUid = "00000000-0000-4000-8000-000000000101";
const environmentUid = "00000000-0000-4000-8000-000000000104";
const browser = await chromium.launch({ executablePath: process.env.CHROME_EXECUTABLE ?? "/opt/google/chrome/chrome" });

try {
  for (const viewport of [
    { width: 1280, height: 800, pointer: "fine" },
    { width: 375, height: 812, pointer: "coarse" },
  ]) {
    const context = await browser.newContext({ viewport, hasTouch: viewport.pointer === "coarse", isMobile: viewport.pointer === "coarse" });
    const page = await context.newPage();
    const connectorKey = "fixture-connector";
    const installationUid = "00000000-0000-4000-8000-000000000106";
    const site = { release_uid: siteUid, revision_uid: "00000000-0000-4000-8000-000000000107", origin: siteOrigin };
    const bankBinding = "banking.finance.bank-reconciliation";
    const fixtureSourceUid = "00000000-0000-4000-8000-000000000108";
    const fixtureBankAccountUid = "00000000-0000-4000-8000-000000000109";
    const fixtureBankLabel = "Bank account •••• 0042";
    const movementUid = "00000000-0000-4000-8000-000000000110";
    const vendorUid = "00000000-0000-4000-8000-000000000111";
    const billUid = "00000000-0000-4000-8000-000000000112";
    const paymentUid = "00000000-0000-4000-8000-000000000113";
    const suggestedVendorUid = "00000000-0000-4000-8000-000000000114";
    const vendorPath = `/api/finance/v1/bank-movements/${movementUid}/reconciliation/`;
    const useExisting = viewport.pointer === "coarse";
    let canManage = true;
    let enabled = false;
    let financeActive = false;
    const financeBlocker = {
      code: "connector_required_modules_inactive",
      module_keys: ["finance"],
      message: "This connector requires Finance. Activate the required modules in ERP Settings.",
    };
    let version = 1;
    let bankingInstalled = false;
    let reconciliationAllowed = false;
    let financeCanPost = false;
    let showMovement = false;
    let workflowReads = 0;
    let settlementRequest;
    let settlementResult;
    let linkWrites = 0;
    let intakeReads = 0;
    let bankingRequests = 0;
    const activationWrites = [];
    let policyWrites = 0;
    await page.route("**/api/erp/v1/bootstrap/", route => route.fulfill({ json: {
      modules: [
        { key: "base", title: "Business Directory", provisioned: true, active: true, can_access: true, prerequisites: [] },
        ...(bankingInstalled ? [{ key: "finance", title: "Finance", provisioned: true, active: true, can_access: true, prerequisites: [] }] : []),
      ],
      preferences: { hidden_module_keys: [], version: 1 },
      policy_version: 1, can_manage: canManage,
      organization_environment_uid: environmentUid,
      current_user: { uid: "00000000-0000-4000-8000-000000000105" },
    } }));
    await page.route("**/api/erp/v1/connector-catalog/", route => route.fulfill({ json: {
      can_manage: canManage, connectors: [
        { key: connectorKey, version, installation_uid: installationUid, enabled, site, mcp: null, agent: null,
          required_module_keys: ["finance"], activation_blocker: financeActive ? null : financeBlocker },
        { key: "missing-site", version, installation_uid: "missing", enabled: true, site: null,
          approved: { site_release_uid: siteUid }, mcp: null, agent: null },
        ...(bankingInstalled ? [{ key: "banking", version, installation_uid: installationUid, enabled: true, site, mcp: null, agent: null }] : []),
      ],
    } }));
    await page.route(`**/api/erp/v1/connector-catalog/${connectorKey}/activation/`, route => {
      assert.equal(canManage, true);
      const request = route.request();
      assert.equal(request.method(), "PUT");
      const activation = request.postDataJSON();
      assert.deepEqual(Object.keys(activation).sort(), ["enabled", "expected_version", "request_uid"]);
      assert.equal(activation.enabled, !enabled);
      assert.equal(activation.expected_version, version);
      assert.match(activation.request_uid, /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i);
      activationWrites.push(activation);
      enabled = activation.enabled;
      version++;
      return route.fulfill({ json: { installation_uid: installationUid, enabled, version } });
    });
    await page.route("**/api/erp/v1/connector-catalog/*/approval/", route => {
      policyWrites++;
      return route.abort();
    });
    await page.route("**/api/erp/v1/integrations/**", route => {
      workflowReads++;
      if (route.request().method() !== "GET") policyWrites++;
      return route.fulfill({ json: { policy_version: 1, can_manage: canManage, integrations: bankingInstalled ? [{
        key: bankBinding, module_key: "finance", provisioned: true, active: true,
        can_access: reconciliationAllowed, placement: "module_menu",
      }] : [] } });
    });
    await page.route("**/api/erp/v1/intake/finance/", route => {
      assert.equal(route.request().method(), "GET");
      intakeReads++;
      const items = reconciliationAllowed ? [{
        binding: bankBinding, kind: "source", reference: fixtureSourceUid,
        evidence: { masked_label: fixtureBankLabel },
      }, {
        binding: bankBinding, kind: "resolve", reference: "fixture-booking",
        commit_reference: "fixture-booking-commit",
        evidence: { transaction: { booking_date: "2026-11-05", signed_amount: "42.00", currency_code: "EUR" } },
      }] : [];
      return route.fulfill({ json: { items } });
    });
    await page.route("**/api/finance/v1/ready/", route =>
      route.fulfill({ json: { capabilities: ["finance.read", "finance.configure", ...(financeCanPost ? ["finance.post"] : [])], sales_enabled: false } }));
    await page.route("**/api/finance/v1/bank-accounts/", route =>
      route.fulfill({ json: { items: [{ uid: fixtureBankAccountUid, masked_label: "Linked bank account" }] } }));
    await page.route(url => url.pathname === "/api/finance/v1/bank-movements/", route => route.fulfill({ json: { items: showMovement ? [{
      uid: movementUid, bank_account_uid: fixtureBankAccountUid,
      state: settlementResult ? "reconciled" : "needs_review", version: settlementResult ? 5 : 4,
      payment_uid: settlementResult ? paymentUid : null, party_uid: settlementResult ? vendorUid : useExisting ? suggestedVendorUid : null,
      booking_date: "2026-11-05",
      signed_amount: "-24.00", currency_code: "EUR", evidence: { booking_status: "booked", counterparty_name: "OPENAI *CHATGPT" },
    }] : [] } }));
    await page.route("**/api/finance/v1/bank-movements/*/settlement-decision/", route => route.fulfill({ status: 404, json: {} }));
    await page.route("**/api/finance/v1/references/parties/?*", route => route.fulfill({ json: {
      items: [{ uid: vendorUid, display_name: "OpenAI" }, { uid: suggestedVendorUid, display_name: "Cloud services" }],
      pageInfo: { hasNextPage: false },
    } }));
    await page.route(`**${vendorPath}vendor-candidates/`, route => {
      const request = route.request().postDataJSON();
      if (useExisting && request.party_uid === suggestedVendorUid) return route.fulfill({ json: {
        movement_uid: movementUid, movement_version: 4, payment_uid: null,
        candidate_parties: [{ party_uid: suggestedVendorUid, label: "Cloud services" }], candidate_bills: [], candidate_payments: [], next_cursor: null,
      } });
      assert.deepEqual(request, { expected_movement_version: 4, party_uid: vendorUid });
      return route.fulfill({ json: {
        movement_uid: movementUid, movement_version: 4, payment_uid: null,
        candidate_parties: [{ party_uid: vendorUid, label: "OpenAI" }],
        candidate_bills: [{ invoice_uid: billUid, version: 3, reference: "FIN-123", supplier_reference: "OA-123", remaining: "24.00", currency_code: "EUR" }],
        candidate_payments: useExisting ? [{ payment_uid: paymentUid, version: 6, reference: "PMT-024", total: "24.00",
          remaining: "0.00", currency_code: "EUR", document_date: "2026-11-05", applied_allocations: [{}] }] : [], next_cursor: null,
      } });
    });
    await page.route(`**${vendorPath}vendor-settlement/`, route => {
      settlementRequest = route.request().postDataJSON();
      settlementResult = { movement_uid: movementUid, movement_version: 5, payment_uid: paymentUid, unallocated_amount: "0.00" };
      return useExisting ? route.fulfill({ json: settlementResult }) : route.fulfill({ status: 503, json: {} });
    });
    await page.route("**/api/finance/v1/intake/operations/*/", route => {
      assert.ok(new URL(route.request().url()).pathname.endsWith(`/${settlementRequest.request_uid}/`));
      return route.fulfill({ json: settlementResult });
    });
    await page.route("**/api/finance/v1/bank-accounts/source-mappings/", route => {
      linkWrites++;
      return route.abort();
    });
    await page.route("**/api/connector/v1/**", route => {
      bankingRequests++;
      return route.abort();
    });
    await page.route(siteOrigin + "/", route => route.fulfill({ contentType: "text/html", body: "<h1>Connector configuration fixture</h1>" }));

    await page.goto(origin + "/connectors");
    const toggle = page.getByRole("switch", { name: "Fixture Connector", exact: true });
    const configure = page.getByRole("button", { name: "Configure Fixture Connector", exact: true });
    const embedded = page.locator('iframe[title="Fixture Connector"]');
    const dialog = page.getByRole("dialog", {name: "Fixture Connector", exact: true});
    await page.getByRole("switch", { name: "Fixture Connector", checked: false }).waitFor();
    const search = page.getByPlaceholder("Search connectors");
    const unavailable = page.getByText("Configuration unavailable.", { exact: true });
    await unavailable.waitFor();
    assert.equal(await page.getByRole("button", { name: "Configure Missing Site" }).count(), 0);
    await assertConnectorLayout(search, { minimumWidth: 250 });
    await search.fill("unknown");
    await page.getByText("No connectors match your search.").waitFor();
    await search.clear();
    await unavailable.waitFor();
    assert.equal(await toggle.count(), 1);
    assert.equal(await configure.count(), 0);
    assert.equal(await embedded.count(), 0);
    assert.equal(await page.getByRole("button", { name: /^(Review|Approve|Revoke|Enable Bank reconciliation)/ }).count(), 0);
    await page.getByText(financeBlocker.message, { exact: true }).waitFor();
    assert.equal(await toggle.isDisabled(), true);
    assert.equal(activationWrites.length, 0);
    financeActive = true;
    await page.reload();
    await page.locator('[role="switch"][aria-label="Fixture Connector"]:enabled').waitFor();
    await toggle.press("Space");
    await page.getByRole("switch", { name: "Fixture Connector", checked: true }).waitFor();
    assert.equal(await embedded.count(), 0);
    await configure.click();
    await dialog.waitFor();
    await embedded.waitFor();
    assert.equal(new URL(await embedded.getAttribute("src"), origin).origin, siteOrigin);
    const dialogBounds = await dialog.boundingBox();
    const frameBounds = await embedded.boundingBox();
    assert.ok(dialogBounds && frameBounds);
    assert.equal(await dialog.evaluate(el => getComputedStyle(el).borderTopWidth), "1px");
    const minimumViewportFraction = viewport.pointer === "coarse" ? 0.98 : 0.90;
    assert.ok(dialogBounds.width >= viewport.width * minimumViewportFraction);
    assert.ok(dialogBounds.height >= viewport.height * minimumViewportFraction);
    assert.ok(frameBounds.width >= dialogBounds.width - 2);
    assert.ok(frameBounds.height >= dialogBounds.height * 0.80);
    assert.ok(frameBounds.y + frameBounds.height <= viewport.height + 1);
    await dialog.getByRole("button", {name: "Close"}).click();
    await dialog.waitFor({state: "detached"});
    assert.ok(await configure.evaluate(el => document.activeElement === el));
    await assertCommandCenterPageLayout(page, { viewports: [viewport] });

    await configure.click();
    await embedded.waitFor();
    enabled = false;
    version++;
    await page.evaluate(() => dispatchEvent(new Event("focus")));
    await embedded.waitFor({ state: "detached" });
    await page.getByRole("switch", { name: "Fixture Connector", checked: false }).waitFor();
    assert.equal(await configure.count(), 0);
    await toggle.click();
    await configure.waitFor();
    financeActive = false;
    await page.evaluate(() => dispatchEvent(new Event("focus")));
    await page.getByText(financeBlocker.message, { exact: true }).waitFor();
    assert.equal(await toggle.isEnabled(), true);
    await page.locator('[role="switch"][aria-label="Fixture Connector"]:not([aria-busy="true"])').waitFor();
    await toggle.click();
    await configure.waitFor({ state: "detached" });
    assert.deepEqual(activationWrites.map(change => [change.enabled, change.expected_version]), [[true, 1], [true, 3], [false, 4]]);
    assert.equal(new Set(activationWrites.map(change => change.request_uid)).size, 3);
    assert.equal(policyWrites, 0);

    canManage = false;
    enabled = true;
    await page.goto(origin + "/connectors");
    await configure.waitFor();
    assert.equal(await toggle.count(), 0);
    assert.equal(await unavailable.count(), 0);

    bankingInstalled = true;
    reconciliationAllowed = true;
    await page.goto(origin + "/connectors/banking");
    const configureBanking = page.getByRole("button", { name: "Configure Banking", exact: true });
    const bankingDialog = page.getByRole("dialog", { name: "Banking", exact: true });
    await configureBanking.click();
    await bankingDialog.waitFor();
    assert.equal(await bankingDialog.getByRole("button", { name: "Bank reconciliation", exact: true }).count(), 0);
    await bankingDialog.getByRole("button", { name: "Close", exact: true }).click();
    await bankingDialog.waitFor({ state: "detached" });
    if (viewport.pointer === "coarse") await page.getByRole("button", { name: /open.*navigation/i }).click();
    await page.getByRole("link", { name: "Finance", exact: true }).click();
    await page.getByRole("link", { name: "Bank reconciliation", exact: true }).click();
    await page.getByRole("heading", { name: "Bank reconciliation", exact: true }).waitFor();
    await page.getByRole("region", { name: "Transactions to review" }).getByText("42.00 EUR").waitFor();
    assert.equal(await page.getByRole("button", { name: "Link account", exact: true }).count(), 0);
    assert.equal(await page.getByText(fixtureBankLabel, { exact: true }).count(), 0);
    assert.ok(intakeReads > 0);
    assert.equal(bankingRequests, 0);
    assert.equal(linkWrites, 0);
    await assertCommandCenterPageLayout(page, { viewports: [viewport] });

    reconciliationAllowed = false;
    showMovement = true;
    const previousWorkflowReads = workflowReads;
    await page.goto(origin + "/finance/bank-reconciliation");
    await page.getByRole("heading", { name: "Bank reconciliation", exact: true }).waitFor();
    await page.getByText("No transactions to review.", { exact: true }).waitFor();
    assert.equal(await page.getByRole("button", { name: "Link account", exact: true }).count(), 0);
    const movement = page.getByRole("region", { name: "Saved movements" }).locator("[data-cc-data-table-row]").filter({ hasText: "-24.00 EUR" });
    await movement.click();
    const settle = page.getByRole("button", { name: "Reconcile vendor payment", exact: true });
    assert.equal(await settle.count(), 0);

    financeCanPost = true;
    await page.reload();
    await movement.click();
    await settle.click();
    await page.getByRole("button", { name: "Vendor", exact: true }).click();
    await page.getByRole("option", { name: "OpenAI", exact: true }).click();
    const allocation = page.getByRole("textbox", { name: "Allocate to OA-123", exact: true });
    await allocation.waitFor();
    const help = page.getByRole("button", { name: "Help for Allocate to OA-123", exact: true });
    await help.click();
    await page.getByRole("tooltip", { name: "24.00 EUR is outstanding. Leave blank to skip this bill." }).waitFor();
    await help.press("Escape");
    const review = page.getByRole("button", { name: "Review settlement", exact: true });
    assert.equal(await review.isEnabled(), false);
    if (useExisting) {
      await page.getByRole("button", { name: "Vendor payment", exact: true }).click();
      await page.getByRole("option", { name: /PMT-024/ }).click();
    } else {
      await allocation.fill("25.00");
      await page.getByText("This exceeds the outstanding bill balance.", { exact: true }).waitFor();
      assert.equal(await review.isEnabled(), false);
      await allocation.fill("24.00");
    }
    await assertCommandCenterPageLayout(page, { viewports: [viewport] });
    await review.click();
    await page.getByRole("button", { name: "Record settlement", exact: true }).click();
    await page.getByRole("link", { name: "Open recorded payment", exact: true }).waitFor();
    const { request_uid, ...command } = settlementRequest;
    assert.match(request_uid, /^[0-9a-f-]{36}$/i);
    assert.deepEqual(command, { expected_movement_version: 4, party_uid: vendorUid,
      payment_choice: useExisting ? { mode: "use_existing", payment_uid: paymentUid, expected_payment_version: 6 } : { mode: "create" },
      allocations: useExisting ? [] : [{ invoice_uid: billUid, expected_version: 3, amount: "24.00" }],
    });
    assert.equal(workflowReads, previousWorkflowReads);
    await context.close();
  }
  console.log("Connector catalog passed activation, operator access, and independent Finance vendor settlement on desktop and phone.");
} finally {
  await browser.close();
}
