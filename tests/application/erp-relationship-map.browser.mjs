import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { concepts, modules, relationships } from "../../documentation/erp/relationship-map/catalog.mjs";

const { chromium } = createRequire(import.meta.url)("playwright");
const origin = process.env.ERP_TEST_ARTIFACT_ORIGIN || "http://127.0.0.1:4175";
const browser = await chromium.launch({ executablePath: process.env.ERP_TEST_CHROME || "/opt/google/chrome/chrome" });

async function hoverLine(page, edge) {
  // Sample the actual curve. Its bounding-box center may be another line or a card.
  const point = await edge.evaluate(group => {
    const path = group.querySelector(".react-flow__edge-path");
    const canvas = group.closest(".react-flow").getBoundingClientRect();
    for (let step = 1; step < 30; step++) {
      const p = path.getPointAtLength(path.getTotalLength() * step / 30).matrixTransform(path.getScreenCTM());
      if (p.x < canvas.left || p.x > canvas.right || p.y < canvas.top || p.y > canvas.bottom) continue;
      if (document.elementFromPoint(p.x, p.y)?.closest(".react-flow__edge") === group) return { x: p.x, y: p.y };
    }
  });
  assert.ok(point, "the relationship line has an exposed hover target");
  await page.mouse.move(point.x, point.y);
  await page.getByRole("tooltip").waitFor();
}

try {
  for (const mobile of [false, true]) {
    const context = await browser.newContext({
      viewport: { width: mobile ? 360 : 1280, height: mobile ? 760 : 900 },
      isMobile: mobile, hasTouch: mobile, colorScheme: mobile ? "dark" : "light",
    });
    const page = await context.newPage();
    page.setDefaultTimeout(8000);
    const errors = [];
    page.on("pageerror", error => errors.push(error.message));
    const graph = page.getByLabel("Expandable ERP graph");
    const nav = page.getByRole("navigation", { name: "Modules on the map" });
    const button = (scope, name) => scope.getByRole("button", { name, exact: true });
    const explore = name => button(graph, "Explore " + name);
    const selected = page.getByRole("region", { name: "Selected node" });
    const baseName = modules.find(m => m.id === "directory").label;
    const expected = modules.map(m => "Explore " + m.label).concat([...concepts.values()].map(c => "Explore " + c.name));
    async function checkFullMap() {
      await explore("Operating company").waitFor();
      assert.deepEqual((await graph.getByRole("button", { name: /^Explore / }).evaluateAll(items => items.map(el => el.getAttribute("aria-label")))).sort(), [...expected].sort());
      assert.equal(await graph.locator('.react-flow__edge[data-id^="relation:"]').count(), relationships.length);
      assert.equal(await graph.locator('.react-flow__edge[data-id^="member:"]').count(), concepts.size);
      await page.waitForFunction(() => {
        const pane = document.querySelector(".react-flow").getBoundingClientRect();
        return [...document.querySelectorAll(".react-flow__node-concept")].every(el => {
          const r = el.getBoundingClientRect();
          return r.width > 15 && r.left >= pane.left - 1 && r.top >= pane.top - 1 && r.right <= pane.right + 1 && r.bottom <= pane.bottom + 1;
        });
      }, null, { timeout: 8000 });
    }
    for (const suffix of ["", "?open="]) {
      await page.goto(origin + "/docs/relationship-map/" + suffix);
      await checkFullMap();
      for (const module of modules) assert.equal(await button(nav, module.id === "directory" ? "ERP Base" : module.label).count(), 1);
    }
    await explore(baseName).click();
    await selected.getByRole("heading", { name: baseName, exact: true }).waitFor();
    const baseRecords = [...concepts.values()].filter(c => c.module.id === "directory");
    for (const c of baseRecords) await explore(c.name).waitFor();
    await explore("Operating company").click();
    await selected.getByRole("heading", { name: "Operating company", exact: true }).waitFor();
    await selected.getByText("Operating company uses a default", { exact: false }).first().waitFor();
    for (const name of ["Parent company", "Currency", "Employee"]) await button(selected, name).first().waitFor();
    assert.equal(await graph.getByRole("button", { name: /^Explore / }).count(), expected.length);
    if (!mobile) {
      await explore("Operating company").hover({ position: { x: 6, y: 6 } });
      const tip = page.getByRole("tooltip");
      await tip.getByText("Operating company", { exact: true }).waitFor();
      assert.ok(await tip.evaluate(el => {
        const canvas = el.parentElement.getBoundingClientRect();
        const card = document.querySelector('[aria-label="Explore Operating company"]');
        const r = card.getBoundingClientRect(), x = r.x + r.width / 2, y = r.y + r.height / 2;
        const box = el.getBoundingClientRect();
        const previous = el.style.cssText;
        el.style.left = (x - canvas.left - 8) + "px";
        el.style.top = (y - canvas.top - 8) + "px";
        const passesThrough = card.contains(document.elementFromPoint(x, y));
        el.style.pointerEvents = "auto";
        const onTop = el.contains(document.elementFromPoint(x, y));
        el.style.cssText = previous;
        return passesThrough && onTop && box.left >= canvas.left && box.right <= canvas.right;
      }));
      await page.keyboard.press("Escape");
      await tip.waitFor({ state: "hidden" });
    }
    const guide = selected.getByRole("link", { name: "Read the guide" });
    await guide.click();
    await page.getByRole("heading", { name: "Operating companies", exact: true }).waitFor();
    await page.goBack();
    await button(selected, "Business entity").click();
    await selected.getByRole("heading", { name: "Business entity", exact: true }).waitFor();
    assert.equal(new URL(page.url()).searchParams.get("concept"), "organization");
    await selected.getByText("Business entity can be found by an Alternate business name.", { exact: true }).waitFor();
    await button(selected, "Alternate business name").click();
    await selected.getByText("Alternate business name can identify a Business entity.", { exact: true }).waitFor();
    await button(selected, "Business entity").click();
    await guide.click();
    await page.getByRole("heading", { name: "Business entities", exact: true }).waitFor();
    await page.goBack();
    await button(selected, "Operating company").click();
    await button(selected, "Employee").first().click();
    await selected.getByRole("heading", {name: "Employee", exact: true}).waitFor();
    assert.equal(await explore("Operating company").count(), 1);
    const shareUrl = page.url();
    await page.reload();
    await selected.getByRole("heading", {name: "Employee", exact: true}).waitFor();
    await button(nav, "All modules").click();
    await checkFullMap();
    await page.goBack();
    assert.equal(page.url(), shareUrl);
    await button(nav, "ERP Base").click();
    await button(graph, "Collapse " + baseName).click();
    await button(graph, "Expand " + baseName).waitFor();
    assert.equal(await explore("Operating company").count(), 0);
    assert.equal(await explore("Sales order").count(), 1);
    await page.reload();
    await button(graph, "Expand " + baseName).click();
    await explore("Operating company").waitFor();
    await button(graph, "Collapse " + baseName).click();
    await button(nav, "All modules").click();
    await checkFullMap();
    // Go straight from the full graph into Sales, using the canvas and a keyboard.
    await explore("Sales").click();
    await explore("Sales order").focus();
    await page.keyboard.press("Enter");
    await selected.getByRole("heading", { name: "Sales order", exact: true }).waitFor();
    assert.equal(await explore("Operating company").count(), 1);
    await page.getByRole("searchbox").fill("operating companies");
    const results = page.getByRole("region", { name: "Search results" });
    await results.getByRole("button", { name: /Operating company ERP Base/ }).click();
    await selected.getByRole("heading", { name: "Operating company", exact: true }).waitFor();
    await button(page, "Browse all concepts").click();
    assert.equal(await results.getByRole("button").count(), concepts.size);
    await button(page, "Close results").click();
    const legend = page.getByRole("region", { name: "Map legend" });
    for (const key of ["Dashed arrow", "Solid arrow", "Solid line"]) await legend.getByText(key, { exact: true }).waitFor();
    await page.goto(origin + "/docs/relationship-map/?concept=parent-company");
    await selected.getByRole("heading", { name: "Parent company", exact: true }).waitFor();
    if (!mobile) {
      await graph.scrollIntoViewIfNeeded();
      const edge = graph.getByRole("img", { name: "Subsidiary belongs to a Parent company", exact: true });
      await hoverLine(page, edge);
      assert.equal(await page.getByRole("tooltip").innerText(), "Subsidiary belongs to a Parent company");
      await page.mouse.down();
      await page.mouse.up();
      await page.getByRole("region", {name:"Selected connection"}).getByRole("heading", {name:"Subsidiary and Parent company"}).waitFor();
    }
    await button(graph, "Fit full graph").click();
    await checkFullMap();
    await page.goto(origin + "/docs/relationship-map/?concept=connector");
    await selected.getByText("Connector installation can require an active", { exact: false }).waitFor();
    await button(selected, "ERP module").first().click();
    await selected.getByText("ERP module can be required by a Connector installation.", { exact: true }).waitFor();
    await page.goBack();
    await guide.click();
    await page.getByRole("heading", { name: "Connectors", exact: true }).waitFor();
    await page.goto(origin + "/docs/relationship-map/?concept=posting");
    await button(selected, "Journal entry").click();
    await selected.getByText("Journal entry contains a Ledger entry.", {exact: true}).waitFor();
    await button(selected, "Ledger entry").click();
    await button(selected, "Ledger account").click();
    await selected.getByText("Ledger account can receive a Ledger entry.", {exact: true}).waitFor();
    await button(selected, "Bank account").click();
    await selected.getByText("Bank account can be mapped to a Ledger account.", {exact: true}).waitFor();
    await button(selected, "Ledger account").click();
    await guide.click();
    await page.locator("h2#accounting-workspace").filter({hasText: "Accounting workspace"}).waitFor();
    await page.goto(origin + "/docs/relationship-map/?concept=posting");
    for (const [concept, sentence] of [
      ["Operating company", "Operating company can have a Ledger entry."],
      ["Currency", "Currency can express the amount of a Ledger entry."],
    ]) {
      await button(selected, concept).click();
      await selected.getByText(sentence, {exact: true}).waitFor();
      await button(selected, "Ledger entry").click();
      await selected.getByRole("heading", {name: "Ledger entry", exact: true}).waitFor();
    }
    await guide.click();
    await page.getByRole("heading", {name: "Invoices and bills", exact: true}).waitFor();
    await page.goto(origin + "/docs/relationship-map/?concept=merchant-alias");
    await selected.getByText("Merchant alias is limited to a Bank account.", { exact: true }).waitFor();
    await button(selected, "Bank account").click();
    await selected.getByText("Bank account can limit the scope of a Merchant alias.", { exact: true }).waitFor();
    await button(selected, "Merchant alias").click();
    await button(selected, "Supplier").click();
    await selected.getByText("Supplier can be identified by a Merchant alias.", { exact: true }).waitFor();
    await button(selected, "Merchant alias").click();
    await guide.click();
    await page.locator("h3#confirm-a-bank-merchant-alias").waitFor();
    await page.goto(origin + "/docs/relationship-map/?concept=settlement-decision");
    for (const [concept, sentence] of [
      ["Payment allocation", "Payment allocation can be proposed by a Settlement decision."],
      ["Recorded payment", "Recorded payment can be proposed by a Settlement decision."],
      ["Merchant alias", "Merchant alias can inform a Settlement decision."],
    ]) {
      await button(selected, concept).click();
      await selected.getByText(sentence, { exact: true }).waitFor();
      await button(selected, "Settlement decision").click();
    }
    await guide.click();
    await page.locator("h3#review-a-proposed-match").waitFor();
    for (const [id, source, forward, target, reverse] of [
      ["direct-document", "Direct document", "belongs to an", "Operating company", "can own a"],
      ["direct-document", "Direct document", "has a", "Document version", "belongs to a"],
      ["document-version", "Document version", "can have an", "Extraction outcome", "describes a"],
    ]) {
      await page.goto(origin + "/docs/relationship-map/?concept=" + id);
      await selected.getByText(source + " " + forward + " " + target + ".", {exact: true}).waitFor();
      await button(selected, target).click();
      await selected.getByText(target + " " + reverse + " " + source + ".", {exact: true}).waitFor();
      await button(selected, source).click();
    }
    await guide.click();
    await page.locator("h3#upload-and-track-a-document").waitFor();
    await page.goto(origin + "/docs/relationship-map/?concept=invoice-delivery");
    for (const [target, forward, reverse] of [
      ["Operating company", "belongs to an", "can receive a"],
      ["Connector installation", "can arrive through a", "can submit a"],
      ["Submitted original", "can retain a", "belongs to a"],
      ["Supplier receipt", "can contain a", "can arrive in a"],
      ["Supplier bill", "can identify a", "can be identified by a"],
      ["Employee expense", "can identify an", "can be identified by a"],
    ]) {
      await selected.getByText(`Document delivery ${forward} ${target}.`, {exact: true}).waitFor();
      await button(selected, target).click();
      await selected.getByText(`${target} ${reverse} Document delivery.`, {exact: true}).waitFor();
      await button(selected, "Document delivery").click();
    }
    await guide.click();
    await page.locator("h3#review-repeated-deliveries").waitFor();
    await page.getByText("Download submitted original", {exact: true}).waitFor();
    for (const [id, source, forward, target, reverse, heading] of [
      ["statement-entry", "Statement entry", "can describe a", "Bank transaction", "can be described by a", "check-an-uploaded-statement-entry"],
      ["card-repayment", "Card repayment match", "links each side to a", "Bank transaction", "can be one side of a", "match-a-card-repayment"],
      ["export-entry", "Transaction export entry", "can describe a", "Bank transaction", "can be described by a", "check-a-transaction-export"],
      ["export-entry", "Transaction export entry", "is reviewed for a", "Bank account", "can have a", "check-a-transaction-export"],
    ]) {
      await page.goto(origin + "/docs/relationship-map/?concept=" + id);
      await selected.getByText(source + " " + forward + " " + target + ".", {exact:true}).waitFor();
      await button(selected, target).click();
      await selected.getByText(target + " " + reverse + " " + source + ".", {exact:true}).waitFor();
      await button(selected, source).click();
      await guide.click();
      await page.locator("h3#" + heading).waitFor();
    }
    await page.goto(origin + "/docs/relationship-map/?concept=bill");
    await selected.getByText(/Finance can track the balance even when the supplier gives no due date/).waitFor();
    for (const [concept, forward, reverse] of [
      ["Accounting status", "has an", "describes a"],
      ["Collection method", "can specify a", "can be specified on a"],
      ["Payment confirmation", "shows", "describes a"],
    ]) {
      await selected.getByText("Supplier bill " + forward + " " + concept + ".", { exact: true }).waitFor();
      await button(selected, concept).click();
      await selected.getByText(concept + " " + reverse + " Supplier bill.", { exact: true }).waitFor();
      await selected.getByText(concept + " " + reverse + " Customer invoice.", { exact: true }).waitFor();
      await button(selected, "Supplier bill").click();
    }
    await selected.getByText("Supplier bill can retain an Invoice file.", { exact: true }).waitFor();
    await button(selected, "Invoice file").click();
    await selected.getByText("Invoice file can support a Supplier bill.", { exact: true }).waitFor();
    await button(selected, "Supplier bill").click();
    await selected.getByRole("heading", { name: "Supplier bill", exact: true }).waitFor();
    await selected.getByText("Supplier bill can retain a Supporting document.", { exact: true }).waitFor();
    await button(selected, "Supporting document").click();
    await selected.getByText("Supporting document can support a Supplier bill.", { exact: true }).waitFor();
    await selected.getByText("Supporting document can support a Customer invoice.", { exact: true }).waitFor();
    await guide.click();
    await page.waitForURL("**/docs/finance/invoices/");
    await page.locator("h3#attach-or-download-the-original-invoice").waitFor();
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth), true);
    await page.goto(origin + "/docs/relationship-map/?concept=employee-expense");
    await selected.getByText("Employee expense retains an Invoice file.", { exact: true }).waitFor();
    await button(selected, "Invoice file").click();
    await selected.getByText("Invoice file can support an Employee expense.", { exact: true }).waitFor();
    await button(selected, "Employee expense").click();
    await selected.getByText("Employee expense can link to an Employee.", { exact: true }).waitFor();
    await button(selected, "Employee").click();
    await selected.getByText("Employee can be linked to an Employee expense.", { exact: true }).waitFor();
    await button(selected, "Employee expense").click();
    await guide.click();
    await page.waitForURL("**/docs/finance/employee-expenses/");
    await page.locator("h3#review-the-draft-and-download-the-invoice").waitFor();
    await page.goto(origin + "/docs/relationship-map/?concept=person");
    await selected.getByText("Person can have a Person email address.", { exact: true }).waitFor();
    await button(selected, "Person email address").click();
    await selected.getByText("Person email address belongs to exactly one Person.", { exact: true }).waitFor();
    await guide.click();
    await page.getByRole("heading", { name: "People", exact: true }).waitFor();
    await page.goto(origin + "/docs/relationship-map/?concept=workspace-roster-enrollment");
    await selected.getByText("Workspace roster enrollment can use the company in Shared defaults.", { exact: true }).waitFor();
    await button(selected, "Shared defaults").click();
    await selected.getByText("Shared defaults can supply the company for a Workspace roster enrollment.", { exact: true }).waitFor();
    await button(selected, "Workspace roster enrollment").click();
    await selected.getByText("Workspace roster enrollment can authorize registration of an Employee.", { exact: true }).waitFor();
    await button(selected, "Employee").click();
    await selected.getByText("Employee can be registered through a Workspace roster enrollment.", { exact: true }).waitFor();
    await guide.click();
    await page.waitForURL("**/docs/people/employees/");
    await page.locator("h3#check-employees-imported-from-google-workspace").waitFor();
    await page.goBack();
    await button(selected, "Workspace roster enrollment").click();
    await guide.click();
    await page.waitForURL("**/docs/directory/people/");
    await page.locator("h2#google-workspace-users").waitFor();
    assert.deepEqual(errors, []);
    await context.close();
  }
  console.log("Verified the complete graph on desktop and mobile, including Base on All modules, every business edge, selection, fold/expand, hover, search, guides and saved links.");
} finally { await browser.close(); }
