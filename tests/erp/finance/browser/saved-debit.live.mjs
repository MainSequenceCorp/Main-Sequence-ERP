// Read-only verification against an authorized local ERP with a confirmed merchant.
// Exercise the state Finance actually returns. Never post, allocate or simulate a decision.
import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { assertCommandCenterPageLayout, COMMAND_CENTER_LAYOUT_VIEWPORTS } from "@dev-mainsequence/command-center-sdk/layout/testing";
const { chromium } = createRequire(import.meta.url)("playwright");
const origin = new URL(process.env.FINANCE_BROWSER_ORIGIN);
assert.equal(origin.protocol, "http:");
assert.equal(origin.hostname, "127.0.0.1");
const uid = process.env.FINANCE_MOVEMENT_UID;
assert.match(uid, /^[a-f0-9-]{36}$/);
const url = origin.origin + "/finance/bank-reconciliation?movement_uid=" + uid;
const browser = await chromium.launch({ executablePath: process.env.ERP_TEST_CHROME || "/opt/google/chrome/chrome" });
try {
  for (const viewport of COMMAND_CENTER_LAYOUT_VIEWPORTS) {
    const mobile = viewport.pointer === "coarse";
    const page = await browser.newPage({
      viewport: { width: viewport.width, height: viewport.height },
      isMobile: mobile, hasTouch: mobile,
    });
    page.setDefaultTimeout(30000);
    let writes = 0;
    await page.route("**/api/**", route => {
      if (["GET", "OPTIONS", "HEAD"].includes(route.request().method())) return route.continue();
      writes++;
      return route.abort();
    });
    const details = page.locator(".finance-bank-reconciliation__decision");
    const button = name => page.getByRole("button", { name, exact: true });
    const decisionPath = "/api/finance/v1/bank-movements/" + uid + "/settlement-decision/";
    for (const mode of ["light", "dark"]) {
      const reading = page.waitForResponse(response => new URL(response.url()).pathname === decisionPath);
      await page.goto(url);
      const decision = await (await reading).json();
      assert.equal(decision.movement_uid, uid);
      assert.equal(decision.identity?.merchant_alias?.decision, "verified");
      assert.ok(!decision.payment_uid);
      await button("Refresh decision").waitFor();
      await page.evaluate(async theme => {
        const { applyBaseTestTheme } = await import("/tests/erp/base/support/theme.ts");
        applyBaseTestTheme(theme);
      }, mode);
      const content = await details.innerText();
      assert.ok(content.includes(decision.identity.merchant_alias.descriptor));
      assert.ok(content.includes(decision.identity.canonical_party_display_name));
      assert.ok(content.includes(decision.identity.merchant_alias.bank_account_display_name));
      assert.doesNotMatch(content, /[a-f0-9]{8}-[a-f0-9]{4}-/i);
      assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 2));
      await assertCommandCenterPageLayout(page, { viewports: [viewport] });
      const proposal = decision.manual_proposal;
      assert.ok(proposal, "Finance must expose a manual decision");
      const confirm = button("Confirm match");
      if (proposal.status === "draft") {
        const posting = details.getByRole("link", { name: "Review bill for posting" });
        assert.equal(await posting.count(), 1);
        assert.equal(await posting.getAttribute("href"), "/finance/invoices/" + proposal.invoice_uid);
        assert.equal(await confirm.count(), 0);
      } else if (proposal.status === "proposed") {
        const panel = page.getByRole("region", { name: "Proposed match" });
        const debit = panel.getByRole("region", { name: "Bank debit" });
        const bill = panel.getByRole("region", { name: "Posted bill" });
        const amount = proposal.amount + " " + proposal.currency_code;
        assert.ok((await debit.innerText()).includes("−" + amount));
        assert.ok((await bill.innerText()).includes(amount + " outstanding"));
        assert.equal(await debit.locator("time").getAttribute("datetime"), proposal.booking_date);
        assert.equal(await bill.locator("time").getAttribute("datetime"), proposal.document_date);
        assert.equal(await bill.getByRole("heading").getByRole("link").getAttribute("href"), "/finance/invoices/" + proposal.invoice_uid);
        assert.equal(await bill.getByRole("link", { name: proposal.party_display_name, exact: true })
          .getAttribute("href"), "/directory/parties/" + proposal.party_uid);
        const [left, right] = await Promise.all([debit.boundingBox(), bill.boundingBox()]);
        if (viewport.width >= 1280) assert.ok(right.x >= left.x + left.width - 1 && right.y === left.y);
        if (viewport.width <= 375) assert.ok(right.y >= left.y + left.height - 1);
        const typography = await debit.evaluate(section => {
          const amount = getComputedStyle(section.querySelector(".finance-match__amount"));
          const value = section.querySelector("output");
          const label = getComputedStyle(value.labels[0]);
          const text = getComputedStyle(value);
          return {
            emphasis: parseFloat(amount.fontSize) > parseFloat(label.fontSize),
            fullContrast: text.color === label.color && label.opacity === "1",
            label: label.fontWeight, value: text.fontWeight,
          };
        });
        assert.deepEqual(typography, { emphasis: true, fullContrast: true, label: "700", value: "400" });
        const info = bill.getByRole("button", { name: "Help for Verified supplier" });
        if (mobile) await info.tap();
        else await info.hover();
        await bill.getByRole("tooltip").waitFor();
        await page.keyboard.press("Escape");
        await bill.getByRole("tooltip").waitFor({ state: "hidden" });
        const explanation = await panel.locator(".finance-match__review").innerText();
        const invoice = decision.candidate_bills.find(item => item.invoice_uid === proposal.invoice_uid);
        if (invoice?.supplier_reference) assert.ok(explanation.includes("invoice " + invoice.supplier_reference));
        assert.ok(explanation.includes("The supplier and amount match"));
        if (decision.reference_status === "missing") assert.ok(explanation.includes("the bank details don’t say which invoice was paid"));
        assert.ok(explanation.includes("Check the supplier’s receipt or billing history"));
        assert.ok(explanation.includes(amount) && explanation.includes("No money will be sent"));
        assert.doesNotMatch(explanation, /payment proof|payment_proof_missing|reference_status|proposal_fingerprint/i);
        assert.equal(await confirm.count(), proposal.can_confirm ? 1 : 0);
        const sections = page.locator(".finance-review-more");
        assert.equal(await sections.locator("summary").count(), 3);
        assert.equal(await page.locator(".finance-review-more[open]").count(), 0);
        for (const summary of await sections.locator("summary").all()) {
          if (mobile) await summary.tap();
          else await summary.press("Enter");
        }
        await details.getByText(/Confirmed supplier/).waitFor();
        assert.equal(await page.locator(".finance-review-more[open]").count(), 3);
        assert.equal(await details.locator('a[href="/finance/invoices/' + proposal.invoice_uid + '"]').count(), 1);
        assert.ok((await details.innerText()).includes("No payment linked · 0 allocations"));
        await assertCommandCenterPageLayout(page, { viewports: [viewport] });
        const leave = button("Leave unmatched");
        if (mobile) await leave.tap();
        else await leave.press("Enter");
        await panel.waitFor({ state: "hidden" });
        const reopen = button("Why unmatched?");
        if (!mobile) {
          await page.getByRole("button", { name: "Why unmatched?" }).and(page.locator(":focus")).waitFor();
          await reopen.press("Enter");
        } else await reopen.tap();
      } else assert.equal(await confirm.count(), 0);
      await button("Refresh decision").press("Enter");
      await button("Refresh decision").waitFor();
      if (proposal.status === "proposed") await details.getByText("Supplier alias", { exact: true }).click();
      await details.getByText(/Confirmed supplier/).waitFor();
      const alias = decision.identity.merchant_alias;
      const aliasPanel = details.getByRole("region", { name: "Bank merchant alias" });
      for (const [label, expected] of [
        ["Operating company", alias.operating_company_display_name],
        ["Bank account", alias.bank_account_display_name],
        ["Merchant alias", alias.descriptor],
      ]) {
        assert.equal(await aliasPanel.getByLabel(label, { exact: true }).innerText(), expected);
        assert.equal(await aliasPanel.getByRole("button", { name: "Help for " + label }).count(), 1);
      }
      assert.equal(await aliasPanel.getByRole("link").evaluate(el => getComputedStyle(el).textDecorationLine), "underline");
      const aliasText = await aliasPanel.innerText();
      assert.ok(!aliasText.includes(alias.source));
      assert.doesNotMatch(aliasText, /Distyra|Card merchant|Remittance text|bank source/i);
      assert.equal(await page.getByRole("alert").count(), 0);
      assert.equal(writes, 0);
      console.log(viewport.width, mode, proposal.status, "verified read-only");
    }
    await page.close();
  }
} finally {
  await browser.close();
}
