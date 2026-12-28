// Exercise the real local company with automation off. Do not write a policy or submit a preview.
import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { assertCommandCenterPageLayout } from "@dev-mainsequence/command-center-sdk/layout/testing";

const { chromium } = createRequire(import.meta.url)("playwright");
const origin = new URL(process.env.FINANCE_BROWSER_ORIGIN);
assert.equal(origin.protocol, "http:");
assert.equal(origin.hostname, "127.0.0.1");
const uid = process.env.FINANCE_INVOICE_UID;
assert.match(uid, /^[a-f0-9-]{36}$/);
const policyPath = "/api/finance/v1/import-posting-policy/";
const browser = await chromium.launch({ executablePath: process.env.ERP_TEST_CHROME || "/opt/google/chrome/chrome" });
try {
  for (const width of [375, 1280]) {
    const mobile = width === 375;
    const viewport = { width, height: 840, pointer: mobile ? "coarse" : "fine" };
    const page = await browser.newPage({ viewport, hasTouch: mobile, isMobile: mobile });
    page.setDefaultTimeout(15000);
    let writes = 0;
    await page.route("**/api/**", route => {
      if (["GET", "OPTIONS", "HEAD"].includes(route.request().method())) return route.continue();
      writes++;
      return route.abort();
    });
    const button = name => page.getByRole("button", { name, exact: true });
    const policyRead = () => page.waitForResponse(r => new URL(r.url()).pathname === policyPath && r.ok());
    const draftRead = page.waitForResponse(r => new URL(r.url()).pathname === "/api/finance/v1/invoices/" + uid + "/" && r.ok());
    const before = policyRead();
    await page.goto(origin.origin + "/finance/invoices/" + uid);
    const draft = await (await draftRead).json();
    const policy = await (await before).json();
    assert.equal(draft.state, "draft");
    assert.equal(policy.enabled, false);
    assert.ok(policy.can_configure);
    await button("Recheck posting").waitFor();
    const settings = policyRead();
    if (mobile) await page.goto(origin.origin + "/finance/settings/automatic-posting");
    else await page.getByRole("link", { name: "Automatic posting", exact: true }).click();
    assert.equal((await (await settings).json()).operating_company_uid, draft.operating_company_uid);
    for (const mode of ["light", "dark"]) {
      await button("Set up rule").waitFor();
      await page.evaluate(async theme => {
        const { applyBaseTestTheme } = await import("/tests/erp/base/support/theme.ts");
        applyBaseTestTheme(theme);
      }, mode);
      assert.equal(await page.getByLabel("Automatic posting", { exact: true }).textContent(), "Off");
      const help = button("Help for Automatic posting");
      if (mobile) await help.tap();
      else await help.hover();
      await page.getByRole("tooltip").waitFor();
      await page.keyboard.press("Escape");
      await button("Set up rule").click();
      assert.ok(await button("Review change").isDisabled());
      const form = page.locator("form.finance-terms");
      await form.getByRole("button", { name: "Supplier", exact: true }).click();
      await page.getByRole("option", { name: draft.party_name, exact: true }).click();
      const dates = form.locator('input[type="date"]');
      await dates.first().fill(draft.document_date);
      await dates.last().fill(draft.document_date);
      await form.getByPlaceholder("e.g. 200.00").fill(draft.total);
      await form.getByPlaceholder("e.g. 0, 7, 19").fill(draft.lines[0].tax_rate);
      await form.getByPlaceholder("e.g. Approved subscription invoices").fill("Read-only rule review");
      await assertCommandCenterPageLayout(page, { viewports: [viewport] }).catch(error => { throw new Error(error.message); });
      await button("Review change").click();
      const dialog = page.getByRole("dialog");
      const proposal = await dialog.innerText();
      for (const value of [draft.company_name, draft.party_name, draft.total, draft.currency_code, draft.document_date]) {
        assert.ok(proposal.includes(value));
      }
      await dialog.getByRole("button", { name: "Cancel", exact: true }).click();
      const readback = policyRead();
      await form.getByRole("button", { name: "Cancel", exact: true }).click();
      const after = await (await readback).json();
      assert.equal(after.enabled, false);
      assert.equal(after.version, policy.version);
      assert.equal(writes, 0);
      console.log(width, mode, "settings review cancelled, rule unchanged, zero writes");
    }
    await page.close();
  }
} finally {
  await browser.close();
}
