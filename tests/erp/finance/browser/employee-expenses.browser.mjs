import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFile } from "node:fs/promises";
import { createRequire } from "node:module";

const { chromium } = createRequire(import.meta.url)("playwright");
const origin = process.env.ERP_TEST_ORIGIN || "http://127.0.0.1:38644";
const expenseUid = process.env.ERP_TEST_EXPENSE_UID;
const path = "/finance/employee-expenses";
const api = "/api/finance/v1/employee-expenses/";
const browser = await chromium.launch({ executablePath: process.env.ERP_TEST_CHROME || "/opt/google/chrome/chrome" });

try {
  for (const mobile of [false, true]) {
    const context = await browser.newContext({
      viewport: mobile ? { width: 375, height: 812 } : { width: 1280, height: 800 },
      hasTouch: mobile, isMobile: mobile, colorScheme: mobile ? "dark" : "light",
    });
    const page = await context.newPage();
    const errors = [];
    page.on("pageerror", error => errors.push(error.message));
    await page.route("**/api/**", route => {
      if (["GET", "HEAD", "OPTIONS"].includes(route.request().method())) return route.continue();
      errors.push("Unexpected write");
      return route.abort();
    });

    const listed = page.waitForResponse(response => new URL(response.url()).pathname === api && response.ok());
    await page.goto(origin + path);
    await page.getByRole("heading", { name: "Employee expenses", exact: true }).waitFor();
    if (!mobile) {
      assert.equal(await page.getByRole("link", { name: "Employee expenses", exact: true }).getAttribute("aria-current"), "page");
    }
    const { items } = await (await listed).json();
    const expense = expenseUid ? items.find(row => row.uid === expenseUid) : items[0];
    assert.ok(expense, "Expected the imported expense on the first list page");
    const selected = page.getByText(expense.name, { exact: true }).first();
    await selected.click();
    await page.waitForURL(origin + path + "/" + expense.uid);
    await page.getByRole("heading", { name: "Supporting documents", exact: true }).waitFor();
    await page.getByRole("heading", { name: expense.original_document.filename, exact: true }).waitFor();
    await page.getByText(expense.company_name, { exact: true }).first().waitFor();
    if (expense.printed_buyer) await page.getByText(expense.printed_buyer, { exact: true }).first().waitFor();
    const status = expense.employee_uid ? "Employee linked"
      : expense.person_link_status === "linked" ? "Person linked, employee pending" : "Person link pending";
    await page.getByText(status, { exact: true }).waitFor();

    const downloading = page.waitForEvent("download");
    await page.getByRole("button", { name: "Download " + expense.original_document.filename, exact: true }).click();
    const original = await downloading;
    assert.equal(original.suggestedFilename(), expense.original_document.filename);
    const digest = createHash("sha256").update(await readFile(await original.path())).digest("hex");
    assert.equal(digest, expense.original_document.sha256);

    const linkPerson = page.getByRole("button", { name: expense.person_uid ? "Change person" : "Link person", exact: true });
    if (await linkPerson.count()) {
      const loaded = page.waitForResponse(response => response.url().includes("/api/finance/v1/references/people/") && response.ok());
      await linkPerson.click();
      const help = page.getByRole("button", { name: "Help for Person", exact: true });
      if (mobile) await help.tap();
      else await help.hover();
      const tip = page.getByRole("tooltip").filter({ hasText: "Choose the verified Business Directory person for this expense." });
      await tip.waitFor();
      await page.keyboard.press("Escape");
      await tip.waitFor({ state: "hidden" });
      assert.equal(await page.getByRole("button", { name: "Save person link", exact: true }).isEnabled(), false);
      const { items: people } = await (await loaded).json();
      const personWithEmail = people.find(person => person.display_name && person.emails?.[0]);
      if (personWithEmail) {
        await page.getByRole("button", { name: "Person", exact: true }).click();
        await page.getByRole("option").filter({ hasText: personWithEmail.emails[0] }).waitFor();
        await page.keyboard.press("Escape");
      }
      await page.getByRole("button", { name: "Cancel", exact: true }).click();
    }

    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth));
    if (expense.supplier_uid && expense.supplier_name) {
      const readSupplier = page.waitForResponse(response =>
        new URL(response.url()).pathname === "/api/base/v1/parties/" + expense.supplier_uid + "/" && response.ok());
      await page.getByRole("button", { name: expense.supplier_name, exact: true }).click({ timeout: 8000 });
      const supplier = await (await readSupplier).json();
      await page.waitForURL(origin + "/directory/" + (supplier.kind === "person" ? "people" : "business-entities") + "/" + supplier.uid);
      await page.goBack();
      await page.waitForURL(origin + path + "/" + expense.uid);
    } else if (!expense.supplier_uid) {
      await page.getByText("No supplier assigned", { exact: true }).waitFor();
    }
    await page.getByRole("button", { name: "Help", exact: true }).click();
    await page.waitForURL("**/docs/finance/employee-expenses/");
    await page.locator("h3#review-the-draft-and-download-the-invoice").waitFor();
    assert.deepEqual(errors, []);
    await context.close();
  }
  console.log("Verified employee expense list, linked or pending person, byte-identical download and guide on desktop and phone.");
} finally {
  await browser.close();
}
