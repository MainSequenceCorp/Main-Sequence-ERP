import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { createServer } from "vite";
import react from "@vitejs/plugin-react";

const { chromium } = createRequire(import.meta.url)("playwright");
const file = "tests/erp/finance/browser/accounting.html";
const server = await createServer({
  configFile: false, envDir: false, plugins: [react()], publicDir: false,
  optimizeDeps: {entries: [file]}, cacheDir: "node_modules/.vite-finance-accounting-tests",
  server: {host: "127.0.0.1", port: 0, watch: null, hmr: false,
    fs: {allow: ["src", "tests/erp/finance/browser", "node_modules"]}},
});
let browser;
let page;
const errors = [];
try {
  await server.listen();
  const address = server.resolvedUrls.local[0] + file;
  browser = await chromium.launch({executablePath: process.env.ERP_TEST_CHROME || "/opt/google/chrome/chrome"});
  for (const [phone, dark] of [[false, false], [true, true], [true, false], [false, true]]) {
    page = await browser.newPage({viewport: phone ? {width: 360, height: 800} : {width: 1280, height: 900}, hasTouch: phone});
    page.setDefaultTimeout(6000);
    page.on("pageerror", error => errors.push(error.message));
    page.on("request", r => {
      if (/^https?:/.test(r.url()) && (new URL(r.url()).origin !== new URL(address).origin || r.url().includes("/api/"))) errors.push(r.url());
    });
    const button = name => page.getByRole("button", {name, exact: true});
    const label = name => page.getByLabel(name, {exact: true});
    const visible = text => page.getByText(text, {exact: true}).first().waitFor();
    const commands = () => page.evaluate(() => window.commands);
    const goto = async (query = "") => {
      await page.goto(address + "?" + query + (dark ? "&dark" : ""));
      await page.locator("main[data-menu]").waitFor();
    };
    const fits = async () => assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), "page fits viewport");
    const pick = async (name, value, index = 0) => {
      await label(name).nth(index).click();
      await page.getByRole("option", {name: value}).click();
    };
    const create = async () => {
      await button("New account").click();
      await page.getByPlaceholder("e.g. 0042").fill("0009");
      await page.getByPlaceholder("e.g. Equipment").fill("Motors");
    };
    await goto();
    assert.equal(await page.locator("main[data-menu]").getAttribute("data-menu"), "true");
    await visible("0040 · Equipment");
    await fits();
    await create();
    const help = button("Help for Account code");
    if (phone) await help.tap();
    else {
      await page.getByPlaceholder("e.g. 0042").focus();
      await page.keyboard.press("Tab");
    }
    await page.getByRole("tooltip").waitFor();
    await fits();
    await page.keyboard.press("Escape");
    assert.equal(await help.getAttribute("aria-expanded"), "false");
    assert.deepEqual(await commands(), []);
    await pick("Parent group", /0001 · Assets/);
    await fits();
    await button("Save account").click();
    await visible("0009 · Motors");
    const [saved] = await commands();
    assert.equal(saved.values.code, "0009");
    assert.equal(saved.values.parent, "assets");
    await page.getByRole("row", {name: /Motors/}).getByRole("button", {name: "Archive"}).click();
    await button("Confirm change").click();
    await button("Include archived").click();
    await page.getByRole("row", {name: /Motors/}).getByRole("button", {name: "Restore"}).click();
    await button("Confirm change").click();
    await visible("0009 · Motors");

    await goto("area=settings");
    await button("Edit settings").click();
    await pick("Current account", /0110 · Bank/);
    await page.locator('input[type=date]').fill("2026-01-31");
    await button("Save settings").click();
    await visible("0110 · Bank");
    assert.equal((await commands())[0].funding.bank, "cash");
    await visible("2026-01-31");

    await goto("source=invoice");
    await visible("Choose a line account.");
    await pick("Line account", /0040 · Equipment/);
    await page.getByPlaceholder("e.g. 18.25").fill("25.51");
    assert.ok(await button("Save assignments").isDisabled());
    await page.getByPlaceholder("e.g. 18.25").fill("0");
    await button("Save assignments").click();
    await button("Preview journal").click();
    await button("Confirm posting").click();
    await visible("Journal 102");
    assert.equal((await commands())[0].rows[0].uid, "stable");
    assert.equal((await commands())[1].token, "preview");

    await goto("area=journals");
    await button("New journal entry").click();
    await page.getByPlaceholder("e.g. December accrual").fill("Tools");
    await pick("Account", /0040 · Equipment/);
    await pick("Account", /0200 · Payable/, 1);
    await page.getByPlaceholder("e.g. 125.50").fill("125.50");
    await page.getByPlaceholder("e.g. -125.50").fill("-125");
    assert.ok(await button("Preview journal").isDisabled());
    await page.getByPlaceholder("e.g. -125.50").fill("-125.50");
    await page.locator('input[type=date]').fill("2025-12-31");
    assert.ok(await button("Preview journal").isDisabled());
    await page.locator('input[type=date]').fill("2026-12-10");
    await fits();
    if (process.env.ERP_TEST_SCREENSHOT) await page.screenshot({path: ".local/accounting-" + (phone ? "phone" : "desktop") + (dark ? "-dark" : "") + ".png", fullPage: true});
    await button("Preview journal").click();
    await button("Confirm posting").evaluate(node => {node.click(); node.click();});
    await visible("Journal 102");
    assert.equal((await commands()).length, 1);
    assert.deepEqual(await page.evaluate(() => window.log[0].lines.map(row => row.amount)), ["125.50", "-125.50"]);

    await goto("area=trial");
    await visible("Period total");
    assert.equal(await page.getByText("9007199254740993.01", {exact: true}).count(), 2);
    await button("Next").click();
    await button("Payable").waitFor();
    await button("Previous").click();
    await button("Equipment").click();
    await button("Journal 101").click();
    await button("Open Bill 207").click();
    await visible("/finance/invoices/bill");
    const queries = await page.evaluate(() => window.log);
    assert.ok(queries.some(item => item.kind === "ledger" && item.account === "equipment" && item.snapshot === "snapshot"));

    if (!phone && !dark) {
      for (const source of ["invoice","payment","expense","movement"]) {
        await goto("editor&source=" + source);
        const review = button(source === "movement" ? "View journal entries" : "Review accounting");
        await review.click();
        await button("Back to source").click();
        await review.waitFor();
      }
      await goto("editor&source=invoice&case=absent");
      await visible("Accounting entries");
      assert.equal(await button("Review accounting").count(), 0);
      await goto("case=retry");
      await page.getByRole("alert").waitFor();
      await button("Restore service").click();
      await button("Retry").click();
      await visible("0040 · Equipment");
      await create();
      await button("Back to Finance").click();
      await button("Discard and leave").click();
      await visible("/finance/invoices");
      await goto("area=journals/north/j1");
      await button("Reverse entry").click();
      await page.getByPlaceholder("e.g. Duplicate accrual").fill("Duplicate");
      await button("Preview journal").click();
      await button("Confirm posting").click();
      await button("Original · Journal 101").click();
      await visible("Journal 101");
      assert.equal((await commands())[0].token, "undo");
      for (const reason of ["expired","unbalanced"]) {
        await goto("area=journals/north/j1&case=" + reason);
        await button("Reverse entry").click();
        await page.getByPlaceholder("e.g. Duplicate accrual").fill("Duplicate");
        await button("Preview journal").click();
        await page.getByRole("alert").waitFor();
        assert.equal(await page.getByRole("button", {name: "Confirm posting", disabled: false}).count(), 0);
      }
      await goto("area=income");
      await button("Compare periods").click();
      await page.locator('input[type=date]').nth(2).fill("2025-01-01");
      await page.locator('input[type=date]').nth(3).fill("2025-12-10");
      await button("Run report").click();
      await visible("Period total");
      assert.deepEqual(await page.evaluate(() => window.log.at(-1).comparison), {from: "2025-01-01", through: "2025-12-10"});
      for (const area of ["balance", "payables", "receivables"]) {
        await goto("area=" + area);
        await visible("Period total");
        assert.equal(await page.evaluate(() => window.log.at(-1).kind), area);
      }
      await goto("area=exceptions");
      await visible("No integrity issues were reported.");
      await goto("area=trial&case=drift");
      await button("Next").click();
      await page.getByRole("alert").waitFor();
      assert.equal(await button("Payable").count(), 0);
      for (const reason of ["absent", "denied"]) {
        await goto("case=" + reason);
        assert.equal(await page.locator("main[data-menu]").getAttribute("data-menu"), "false");
        await visible(reason === "absent" ? "Accounting is unavailable on this connection." : "You don’t have access to accounting.");
      }
      await goto("case=reader");
      await visible("0040 · Equipment");
      assert.equal(await button("New account").count(), 0);
      await goto("case=reader&area=journals/north/j1");
      await visible("Journal 101");
      assert.equal(await button("Reverse entry").count(), 0);
      await goto("case=wrong");
      await page.getByRole("alert").waitFor();
      assert.equal(await page.getByText("0040 · Equipment").count(), 0);
      await goto("case=multi");
      await pick("Operating company", /North Works/);
      await pick("Operating company", /South Works/);
      await visible("No accounts have been set up.");
      await page.waitForTimeout(800);
      assert.equal(await page.getByText("0040 · Equipment").count(), 0);
      await goto("source=payment");
      await pick("Funding account", /0110 · Bank/);
      await button("Save assignments").click();
      await button("Preview journal").waitFor();
      assert.equal((await commands())[0].funding, "cash");
      await goto("source=expense");
      await pick("Line account", /0040 · Equipment/);
      await button("Save assignments").click();
      await button("Preview journal").waitFor();
      assert.equal((await commands())[0].source.kind, "expense");
      await goto("source=movement");
      await button("Open Journal 101").waitFor();
      assert.equal(await button("Save assignments").count(), 0);
      await button("Back to source").click();
      await visible("/inventory/movements/bill");
      for (const reason of ["stale", "forbidden"]) {
        await goto("case=" + reason);
        await create();
        await button("Save account").click();
        await page.getByRole("alert").waitFor();
        await button("Reload records").click();
        await visible("0040 · Equipment");
        assert.equal((await commands()).length, 1);
      }
      await goto("case=lost");
      await create();
      await button("Save account").click();
      await button("Check receipt").click();
      await visible("0009 · Motors");
      assert.equal((await commands()).length, 1);
      assert.equal(await page.evaluate(() => window.log.length), 1);
      // Reload the tab after losing a different reply. The fixture loses
      // its in-memory receipts on reload and returns "pending".
      await goto("case=lost");
      await create();
      await button("Save account").click();
      await button("Check receipt").waitFor();
      await page.reload();
      await button("Check receipt").click();
      await page.waitForFunction(() => window.log.length === 1);
      assert.equal(await button("Save account").count(), 0);
      assert.equal(await button("New account").count(), 0);
      assert.deepEqual(await commands(), []);
    }
    assert.deepEqual(errors, []);
    console.log("Finance accounting passed", phone ? "phone" : "desktop", dark ? "dark" : "light");
    await page.close();
  }
} catch (error) {
  console.error(errors, page?.url(), (await page?.locator("body").innerText())?.slice(0, 900));
  throw error;
} finally {
  await browser?.close();
  await server.close();
}
