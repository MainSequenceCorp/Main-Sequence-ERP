// Use authorized local, imported invoices. Block writes, including posting previews.
import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { createHash } from "node:crypto";
import { readFile } from "node:fs/promises";
import { appearance, checkAction, checkField } from "../../../application/form-appearance.mjs";
import { assertCommandCenterPageLayout, COMMAND_CENTER_LAYOUT_VIEWPORTS } from "@dev-mainsequence/command-center-sdk/layout/testing";

const { chromium } = createRequire(import.meta.url)("playwright");
const origin = new URL(process.env.FINANCE_BROWSER_ORIGIN);
assert.equal(origin.protocol, "http:");
assert.equal(origin.hostname, "127.0.0.1");
const uid = process.env.FINANCE_INVOICE_UID;
assert.match(uid, /^[a-f0-9-]{36}$/);

const browser = await chromium.launch({ executablePath: process.env.ERP_TEST_CHROME || "/opt/google/chrome/chrome" });
try {
  for (const viewport of COMMAND_CENTER_LAYOUT_VIEWPORTS) {
    const mobile = viewport.pointer === "coarse";
    const page = await browser.newPage({
      viewport: { width: viewport.width, height: viewport.height }, isMobile: mobile, hasTouch: mobile,
    });
    let writes = 0;
    await page.route("**/api/**", route => {
      if (["GET", "OPTIONS", "HEAD"].includes(route.request().method())) return route.continue();
      writes++;
      return route.abort();
    });
    page.setDefaultTimeout(15000);
    const button = name => page.getByRole("button", { name, exact: true });
    const read = page.waitForResponse(response =>
      new URL(response.url()).pathname === "/api/finance/v1/invoices/" + uid + "/" && response.ok());
    const filesPath = "/api/finance/v1/invoices/" + uid + "/documents/";
    const documentsRead = page.waitForResponse(response =>
      new URL(response.url()).pathname === filesPath && response.ok());
    await page.goto(origin.origin + "/finance/invoices/" + uid);
    const bill = await (await read).json();
    const files = await (await documentsRead).json();
    assert.equal(files.invoice_version, bill.version);
    assert.ok(files.items.some(file => file.sha256 === bill.invoice_file.sha256));
    assert.ok(["draft", "posted"].includes(bill.state));
    const summary = page.getByRole("region", { name: "Record summary" });
    const supplier = summary.getByRole("link", { name: bill.party_name, exact: true });
    await summary.getByRole("heading", { name: "Vendor bill " + bill.snapshot.supplier_reference }).waitFor();
    const importInfo = page.getByText("Import information", { exact: true });
    await importInfo.waitFor();
    const importedFrom = page.getByLabel("Imported from", { exact: true });
    assert.ok(!await importedFrom.isVisible());
    assert.ok((await summary.innerText()).includes(bill.company_name));
    assert.ok((await summary.innerText()).includes(bill.total + " " + bill.currency_code));
    const download = button("Download " + bill.invoice_file.filename);
    await download.waitFor();
    for (const mode of ["light", "dark"]) {
      await page.evaluate(async theme => {
        const { applyBaseTestTheme } = await import("/tests/erp/base/support/theme.ts");
        applyBaseTestTheme(theme);
        await Promise.all(document.getAnimations().filter(a => a instanceof CSSTransition)
          .map(animation => animation.finished.catch(() => {})));
      }, mode);
      await assertCommandCenterPageLayout(page, { viewports: [viewport] })
        .catch(error => { throw new Error(error.message); });
      await checkAction(button("Back to list"));
      await checkAction(button("Void bill"));
      await checkAction(download);
      const doc = page.locator(".finance-document");
      assert.doesNotMatch(await doc.innerText(), /Bill posting|Manual posting is in effect|Set up automatic posting|Check posting eligibility|authorized posting recheck/);
      assert.equal(await button("Set up rule").count(), 0);
      assert.equal(await doc.getByLabel("Accounting status", { exact: true }).textContent(), bill.state === "draft" ? "Draft" : "Posted");
      assert.doesNotMatch(await doc.innerText(), /\bUnpaid\b|Payment status|Bill status|Amount due/i);
      if (bill.payment_status === "unpaid") {
        assert.equal(await summary.getByLabel("Payment confirmation", { exact: true }).innerText(), "Payment unconfirmed");
      }
      if (!bill.collection_method) {
        assert.equal(await summary.getByLabel("Collection method", { exact: true }).innerText(), "Not recorded");
      }
      assert.doesNotMatch(await doc.innerText(), /Original invoice|Checked against the saved bill|File and amounts match|Totals match/i);
      assert.doesNotMatch(await doc.innerText(), /Attachments|Saved net|Source email/i);
      const documents = doc.getByRole("table", { name: "Supporting documents" });
      assert.equal(await documents.locator("tbody tr").count(), files.items.length);
      assert.equal(await doc.locator('a[href^="#attachment-"]').count(), 0);
      assert.equal(await documents.locator("tbody tr").first().evaluate(row =>
        getComputedStyle(row.querySelector("td:last-child > div")).display), "flex");
      for (const file of files.items) {
        const id = "attachment-" + file.uid;
        const target = documents.locator("#" + id);
        await target.getByRole("heading", { name: file.filename, exact: true }).waitFor();
        if (file.media_type === "application/pdf") await target.getByText("PDF", { exact: true }).waitFor();
        if (viewport.width === 1280 && mode === "light") {
          const response = page.waitForResponse(r => new URL(r.url()).pathname === filesPath + file.uid + "/" && r.ok());
          const saving = page.waitForEvent("download");
          await target.getByRole("button", { name: "Download " + file.filename, exact: true }).click();
          await response;
          const downloaded = await saving;
          assert.equal(createHash("sha256").update(await readFile(await downloaded.path())).digest("hex"), file.sha256);
          await downloaded.delete();
        }
      }
      assert.doesNotMatch(await doc.innerText(), /Supplier verification|Check invoice supplier|Unverified|No supplier assigned/i);
      assert.equal(await supplier.getAttribute("href"), "/directory/parties/" + bill.party_uid);
      const style = await appearance(supplier);
      assert.ok(style.underline && style.text >= 4.5, "Supplier link " + JSON.stringify(style));
      if (mobile) await importInfo.tap();
      else await importInfo.press("Enter");
      await importedFrom.waitFor();
      assert.equal(await importedFrom.innerText(), "Google Workspace");
      for (const label of ["Supplier", "Accounting status", "Payment confirmation", "Collection method", "Imported from"]) {
        const value = doc.getByLabel(label, { exact: true });
        const styles = await value.evaluate(element => {
          const caption = getComputedStyle(element.labels[0]);
          const text = getComputedStyle(element);
          return { tag: element.tagName, label: caption.fontWeight, value: text.fontWeight,
            fullContrast: caption.color === text.color && caption.opacity === "1" };
        });
        assert.deepEqual(styles, { tag: "OUTPUT", label: "700", value: "400", fullContrast: true });
        const help = button("Help for " + label);
        if (mobile) await help.tap();
        else {
          await page.mouse.move(0, 0);
          await help.hover();
        }
        const tip = doc.getByRole("tooltip").and(doc.locator('[id="' + await help.getAttribute("aria-controls") + '"]'));
        await tip.waitFor();
        await doc.getByRole("tooltip").nth(1).waitFor({ state: "hidden" });
        assert.ok((await tip.innerText()).length > 15);
        const box = await tip.boundingBox();
        assert.ok(box.x >= 0 && box.x + box.width <= viewport.width + 1);
        await page.keyboard.press("Escape");
        await tip.waitFor({ state: "hidden" });
      }
      if (mobile) await importInfo.tap();
      else await importInfo.press("Enter");
      await importedFrom.waitFor({ state: "hidden" });
      if (bill.state === "draft") {
        const rows = doc.locator(".finance-line-card");
        assert.equal(await rows.count(), bill.lines.length);
        for (const [index, line] of bill.lines.entries()) {
          const row = rows.nth(index);
          const bin = row.getByRole("button", { name: "Remove line " + (index + 1), exact: true });
          await checkAction(bin);
          assert.equal(await bin.innerText(), "");
          assert.equal(await bin.locator("svg").count(), 1);
          const bounds = await row.boundingBox(), icon = await bin.boundingBox();
          assert.ok(Math.abs(icon.width - icon.height) < 1 && bounds.x + bounds.width - icon.x - icon.width < 30);
          assert.ok(icon.y - bounds.y < 30);
          for (const [label, expected] of [["Net", line.net_total], ["Tax", line.tax_total], ["Total", line.total]]) {
            assert.equal(await row.getByLabel(label, { exact: true }).textContent(), expected);
          }
          if (line.line_amount != null) {
            assert.equal(await row.getByRole("textbox", { name: /Discount/ }).count(), 0);
            assert.equal(await row.getByRole("textbox", { name: /Unit price/ }).count(), 0);
          }
        }
        const reference = page.getByRole("textbox", { name: "Reference", exact: true });
        const company = button("Operating company");
        assert.equal(await reference.inputValue(), bill.name);
        assert.ok((await company.innerText()).includes(bill.company_name));
        await checkAction(button("Post bill manually"));
        await checkAction(button("Save record"));
        for (const field of [reference, page.getByLabel(/^Document date/), company,
          page.getByRole("textbox", { name: "Notes", exact: true })]) await checkField(field);
        const first = await reference.boundingBox();
        const fixedKind = doc.getByLabel("Kind", { exact: true });
        assert.equal(await fixedKind.textContent(), "Vendor bill");
        assert.equal(await button("Kind").count(), 0);
        const kind = await fixedKind.boundingBox();
        if (viewport.width >= 1280) assert.ok(kind.x > first.x + first.width && Math.abs(first.y - kind.y) < 1);
        if (viewport.width <= 375) assert.ok(kind.y > first.y + first.height);
        const help = button("Help for Reference");
        await help.scrollIntoViewIfNeeded();
        if (mobile) await help.tap();
        else {
          await page.mouse.move(0, 0);
          await help.hover();
        }
        const tooltip = page.getByRole("tooltip");
        await tooltip.waitFor();
        const hint = await tooltip.boundingBox();
        const field = await reference.boundingBox();
        assert.ok(hint.x >= 0 && hint.x + hint.width <= viewport.width + 1 && hint.y + hint.height <= field.y + 1);
        await page.keyboard.press("Escape");
        await tooltip.waitFor({ state: "hidden" });
        await reference.focus();
        assert.equal(await reference.evaluate(el => getComputedStyle(el).outlineStyle), "solid");
        await page.keyboard.press("Tab");
        await tooltip.waitFor();
        await page.keyboard.press("Escape");
        await tooltip.waitFor({ state: "hidden" });
        assert.equal(await reference.inputValue(), bill.name);
      } else {
        assert.equal(await doc.getByRole("button", { name: /^Remove line / }).count(), 0);
        const terms = page.getByRole("region", { name: "Saved financial terms" });
        assert.equal(await terms.getByRole("textbox").count(), 0);
        const lines = terms.getByRole("table", { name: /Invoice lines/ });
        assert.equal(await lines.locator("tbody tr").count(), bill.lines.length);
        assert.equal(await lines.locator("tfoot td").last().textContent(), "Total" + bill.total);
        assert.equal(await button("Save record").count(), 0);
        assert.equal(await button("Post bill manually").count(), 0);
        assert.equal(await button("Recheck posting").count(), 0);
        assert.ok(await lines.locator("td").evaluateAll(cells => cells.every(cell => {
          const range = document.createRange();
          range.selectNodeContents(cell.lastChild);
          return range.getClientRects().length === 1;
        })));
      }
      assert.equal(await page.getByRole("alert").count(), 0);
      assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1));
      assert.equal(writes, 0);
      console.log(viewport.width, mode, bill.state, "verified read-only");
    }
    if ([375, 1280].includes(viewport.width)) {
      if (bill.state === "draft") {
        const rows = page.locator(".finance-line-card");
        const first = rows.first();
        const tax = first.getByRole("textbox", { name: /^Tax / });
        const originalRate = await tax.inputValue();
        await tax.fill(originalRate === "5" ? "10" : "5");
        assert.equal(await first.getByLabel("Net", { exact: true }).count(), 0);
        assert.equal(await summary.getByLabel("Total", { exact: true }).textContent(), "—");
        await tax.fill(originalRate);
        assert.equal(await first.getByLabel("Net", { exact: true }).textContent(), bill.lines[0].net_total);
        const activate = async control => mobile ? control.tap() : control.press("Enter");
        await activate(button("Add line"));
        const newLine = rows.last();
        const description = newLine.getByRole("textbox", { name: /^Description/ });
        await description.fill("Unsaved line check");
        await activate(button("Remove line 1"));
        assert.equal(await rows.count(), bill.lines.length);
        assert.equal(await description.inputValue(), "Unsaved line check");
        assert.equal(await newLine.getByLabel("Net", { exact: true }).count(), 0);
        await activate(button("Remove line " + bill.lines.length));
        assert.equal(await rows.count(), bill.lines.length - 1);
        assert.equal(writes, 0);
        const notes = page.getByRole("textbox", { name: "Notes", exact: true });
        await notes.fill("Unsaved navigation check");
        assert.ok(await button("Post bill manually").isDisabled());
        if (await button("Recheck posting").count()) assert.ok(await button("Recheck posting").isDisabled());
        await supplier.click();
        const guard = page.getByRole("dialog", { name: "Discard unsaved changes?" });
        await guard.getByRole("button", { name: "Cancel", exact: true }).click();
        assert.equal(await notes.inputValue(), "Unsaved navigation check");
      }
      const party = page.waitForResponse(response =>
        new URL(response.url()).pathname === "/api/base/v1/parties/" + bill.party_uid + "/" && response.ok());
      if (mobile) await supplier.tap();
      else await supplier.press("Enter");
      if (bill.state === "draft") await button("Discard and leave").click();
      const saved = await (await party).json();
      const route = saved.kind === "person" ? "people" : "business-entities";
      await page.waitForURL(origin.origin + "/directory/" + route + "/" + saved.uid);
      await page.getByText(saved.display_name || saved.name, { exact: true }).first().waitFor();
      assert.equal(writes, 0);
      console.log(viewport.width, "saved supplier opened in Business Directory");
    }
    await page.close();
  }
} finally {
  await browser.close();
}
