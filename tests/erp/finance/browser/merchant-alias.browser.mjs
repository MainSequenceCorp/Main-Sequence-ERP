import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { createServer } from "vite";

const { chromium } = createRequire(import.meta.url)("playwright");
const server = await createServer({ configFile: false, envDir: false, cacheDir: "node_modules/.vite-merchant-alias",
  server: { host: "127.0.0.1", port: 0, watch: null, hmr: false },
  optimizeDeps: { entries: ["tests/erp/finance/browser/merchant-alias.fixture.tsx"] } });
await server.listen();
const browser = await chromium.launch({ executablePath: process.env.ERP_TEST_CHROME || "/opt/google/chrome/chrome" });
try {
  for (const mobile of [false, true]) for (const colorScheme of ["light", "dark"]) {
    const page = await browser.newPage({ viewport: { width: mobile ? 390 : 1280, height: 844 },
      hasTouch: mobile, isMobile: mobile, colorScheme });
    page.setDefaultTimeout(7500);
    page.on("pageerror", e => console.error(e.message));
    const supplier = { uid: "issuer", kind: "organization", display_name: "Example Cloud Ltd", version: 4 };
    const alias = { alias_uid: "alias", version: 0, descriptor: "EXAMPLE", descriptor_source: "remittance_text",
      movement_uid: "booking", movement_version: 1, account_version: 2, bank_account_uid: "account",
      bank_account_display_name: "Example •1234", operating_company_uid: "company", operating_company_display_name: "North",
      source: "Fixture bank", decision: "unconfirmed", canonical_party_uid: null, can_configure: true };
    const writes = [];
    let old = false;
    let reject = false;
    await page.route("**/alias-test*", route => route.fulfill({ contentType: "text/html",
      body: '<meta name="viewport" content="width=device-width, initial-scale=1"><div id="root"></div><script type="module" src="/tests/erp/finance/browser/merchant-alias.fixture.tsx"></script>' }));
    await page.route("**/api/**", route => {
      const req = route.request();
      const path = new URL(req.url()).pathname;
      const reply = json => route.fulfill({ json });
      if (path.endsWith("/vendor-candidates/")) {
        assert.equal(req.postDataJSON().party_uid, "issuer");
        return reply({ movement_uid: "booking", movement_version: 1, candidate_parties: [],
          candidate_bills: [], candidate_payments: [], next_cursor: null });
      }
      if (req.method() !== "GET") {
        assert.equal(req.method(), "PUT");
        assert.equal(path, "/api/finance/v1/bank-movements/booking/merchant-alias/");
        const body = req.postDataJSON();
        writes.push(body);
        assert.equal(body.expected_version, alias.version);
        assert.equal(body.expected_account_version, 2);
        assert.equal(body.alias_uid, "alias");
        if (reject) return route.fulfill({ status: 409, json: { detail: "reload" } });
        alias.version++;
        alias.can_revoke = !!body.canonical_party_uid;
        alias.canonical_party_uid = body.canonical_party_uid;
        alias.canonical_party_display_name = alias.can_revoke ? supplier.display_name : null;
        alias.decision = alias.can_revoke ? "verified" : "revoked";
        return route.abort(); // Commit succeeded but the response was lost.
      }
      if (path.endsWith("/settlement-decision/")) return reply({ movement_uid: "booking", movement_version: 1,
        operating_company_uid: "company", bank_account_uid: "account", candidate_bills: [], reason: "supplier_unverified",
        identity: { operating_company_uid: "company", bank_account_uid: "account", observed_party_uid: null,
          canonical_party_uid: alias.canonical_party_uid, merchant_alias: old ? undefined : alias } });
      if (path.endsWith("/merchant-alias/")) return reply(alias);
      if (path.endsWith("/merchant-aliases/")) return reply({ items: [alias] });
      if (path.endsWith("/parties/")) return reply({ items: [supplier], pageInfo: { hasNextPage: false } });
      if (path.endsWith("/parties/issuer/")) return reply(supplier);
      throw new Error(path);
    });
    const origin = server.resolvedUrls.local[0] + "alias-test";
    const button = name => page.getByRole("button", { name, exact: true });
    const evidence = page.getByPlaceholder("e.g. Supplier confirmation SC-274");
    await page.goto(origin);
    await button("Why unmatched?").click();
    await button("Confirm merchant alias").click();
    await button("Cancel").click();
    assert.equal(writes.length, 0);
    await button("Confirm merchant alias").press("Enter");
    assert.equal(await evidence.inputValue(), "");
    assert.ok(await button("Review alias").isDisabled());
    const help = button("Help for Legal supplier");
    if (mobile) await help.tap(); else await help.hover();
    await page.getByRole("tooltip").waitFor();
    await page.keyboard.press("Escape");
    await button("Legal supplier").click();
    await page.getByRole("option", { name: /Example Cloud/ }).click();
    await evidence.fill("SC-274");
    await button("Review alias").click();
    await page.getByRole("dialog").getByText(/Example •1234/).waitFor();
    await button("Save alias").click();
    const confirmed = page.getByRole("link", { name: "Example Cloud Ltd" });
    await confirmed.waitFor();
    assert.equal(writes.length, 1);
    assert.equal(writes[0].canonical_party_uid, "issuer");
    assert.equal(writes[0].expected_party_version, 4);
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1));
    await page.goto(origin + "?vendor");
    await page.getByText("Confirmed merchant · EXAMPLE").waitFor();
    await button("Vendor").getByText("Example Cloud Ltd").waitFor();
    assert.ok(await button("Review settlement").isDisabled());
    await page.goto(origin + "?directory");
    await confirmed.waitFor();
    await button("Revoke alias").click();
    await evidence.fill("SC-275");
    await button("Review alias").click();
    await button("Confirm revocation").click();
    const revoked = page.getByLabel("Alias status", {exact: true}).filter({hasText: /^Revoked$/});
    await revoked.waitFor();
    assert.equal(writes[1].canonical_party_uid, null);
    reject = true;
    await button("Confirm merchant alias").click();
    await button("Legal supplier").click();
    await page.getByRole("option", { name: /Example Cloud/ }).click();
    await evidence.fill("SC-276");
    await button("Review alias").click();
    await button("Save alias").click();
    await page.getByText(/Could not verify the change/).waitFor();
    assert.equal(await button("Save alias").count(), 0);
    await button("Reload alias").click();
    await revoked.waitFor();
    alias.can_configure = false;
    await page.reload();
    await revoked.waitFor();
    assert.equal(await button("Confirm merchant alias").count(), 0);
    old = true;
    await page.goto(origin);
    await button("Why unmatched?").click();
    await page.getByText(/provisional identity/).waitFor();
    assert.equal(await page.getByLabel("Bank merchant alias").count(), 0);
    assert.equal(writes.length, 3);
    console.log("Passed", mobile ? "phone" : "desktop", colorScheme);
    await page.close();
  }
} finally {
  await browser.close();
  await server.close();
}
