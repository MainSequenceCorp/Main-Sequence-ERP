import assert from "node:assert/strict";

export async function checkDocumentReviews(page, go, button) {
  const root = "/api/finance/v2/document-deliveries/";
  const company = "00caefce-e4b1-480a-ab41-04636c155ba2";
  const target = "939d04c5-0d8c-4c96-8eb9-c5258bf9acde";
  const contract = "finance.document-admission@v2";
  const copy = {
    contract, receipt_uid: "e67bd04e-fc64-4f90-b2d1-aeabc52bed76", version: 3,
    operating_company_uid: company, operating_company_display_name: "Test Bikes",
    reference: null, status: "review", occurred_at: null, target_uid: null, target_kind: null, target_version: null,
    original_confirmed: true, differences: ["original"], actions: ["link", "defer"],
    source_channel: "cloud_storage", source_display_name: "Google Drive",
    document_kind: "purchase_receipt", segment: 1, can_download_original: true,
    summary: { supplier_display_name: "Café Verde", issue_date: "2026-12-01", currency: "EUR", gross_total: "25.0000" },
    candidates: [{ target_uid: target, target_kind: "invoice", display_name: "A-104 · Test Bikes", version: 4 }],
  };
  const path = root + copy.receipt_uid + "/";
  const resolved = { ...copy, status: "linked", target_kind: "invoice", target_uid: target, target_version: 4,
    version: 4, actions: [], candidates: [] };
  const original = button("Download submitted original");
  const reason = page.getByRole("textbox", { name: /Reason/ });
  const commands = [], reads = [], history = [], unexpected = [];
  const waiting = Promise.withResolvers();
  const release = Promise.withResolvers();
  let mode = "retry", done = false;
  await page.route("**/api/finance/**", async route => {
    const request = route.request();
    const url = new URL(request.url());
    if (url.pathname === "/api/finance/v1/invoices/" + target + "/") {
      return route.fulfill({ json: { uid: target, operating_company_uid: mode === "switched" ? target : company,
        version: 4 } });
    }
    const error = status => route.fulfill({ status, json: { detail: "private-message" } });
    const row = mode === "separate" ? { ...copy, actions: ["separate"], candidates: [] } : copy;
    if (url.pathname === path + "decision/" && request.method() === "POST") {
      commands.push(request.postDataJSON());
      if (mode === "retry" && commands.length === 1) return route.abort();
      done = true;
      return route.fulfill({ json: mode === "separate"
        ? { ...resolved, status: "separate", target_kind: "expense", target_version: 1 } : resolved });
    }
    if (request.method() === "GET") {
      reads.push(url.pathname + url.search);
      if (url.pathname === root) {
        if (mode === "malformed") return route.fulfill({ json: { contract: "finance.document-admission@v1" } });
        if (mode === "denied") return error(403);
        if (mode === "offline") return route.abort();
        if (mode === "paged") {
          const index = Number(url.searchParams.get("page_index"));
          const second = { ...row, receipt_uid: "e67bd04e-fc64-4f90-b2d1-aeabc52bed77", reference: "A-105",
            operating_company_uid: target, operating_company_display_name: "Another company",
            actions: ["defer"], candidates: [], source_display_name: "" };
          return route.fulfill({ json: { contract, page_index: index, items: [index ? second : row], has_next: !index } });
        }
        const items = done ? [] : [row];
        if (url.searchParams.has("target_uid")) {
          history.push(Object.fromEntries(url.searchParams));
          items.splice(0, 1, resolved, ...["1", "2"].map(n => ({
            ...resolved, receipt_uid: "8609c676-336e-497c-97da-150632ed478" + n,
            source_channel: "email", source_display_name: "", document_kind: null, can_download_original: false,
          })));
        }
        return route.fulfill({ json: { contract, page_index: 0, items, has_next: false } });
      }
      if (url.pathname === path) return route.fulfill({ json: mode === "stale"
        ? { ...copy, candidates: [{ ...copy.candidates[0], version: 5 }] } : row });
      if (url.pathname === path + "original/" && url.search === "?expected_version=3") {
        if (mode === "revoked") return error(403);
        if (mode === "paged") {
          waiting.resolve();
          await release.promise;
        }
        return route.fulfill({ contentType: "application/pdf", body: "%PDF-1.7 fixture",
          headers: { "content-disposition": "attachment; filename*=UTF-8''private-name.pdf" } });
      }
      if (url.pathname === root + "operations/" + commands.at(-1)?.request_uid + "/") return error(404);
      if (url.pathname === "/api/finance/v1/employee-expenses/" + target + "/") {
        return route.fulfill({ json: { uid: target, operating_company_uid: target, version: 1 } });
      }
    }
    unexpected.push(url.pathname);
    return error(404);
  });
  const choose = async () => {
    await button("Link to existing").click();
    await page.getByLabel("Existing record", { exact: true }).first().click();
    await page.getByText("A-104 · Test Bikes", { exact: true }).last().click();
    await reason.fill("  Verified purchase  ");
    const compare = page.getByRole("link", { name: "Compare supplier bill" });
    if (mode === "switched") {
      await page.getByRole("alert").waitFor();
      assert.equal(await compare.count(), 0);
      assert.ok(await button("Confirm link").isDisabled());
      return;
    }
    assert.equal(await compare.getAttribute("href"), "/finance/invoices/" + target);
    await button("Confirm link").click();
  };

  await go("queue&v2");
  await page.getByText(/Purchase receipt · Café Verde · 2026-12-01 · EUR 25.0000/).waitFor();
  await page.getByText(/Reference unavailable/).waitFor();
  assert.equal(await button("Keep separate").count(), 0);
  assert.equal(reads.length, 1);
  assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth));
  const downloading = page.waitForEvent("download");
  await original.click();
  const file = await downloading;
  assert.equal(file.suggestedFilename(), "submitted-original.pdf");
  await file.delete();
  await choose();
  await button("Retry same decision").waitFor();
  assert.equal(commands.length, 1);
  assert.equal(reads.at(-1), root + "operations/" + commands[0].request_uid + "/");
  await button("Reload entries").click();
  await button("Check decision").click();
  assert.equal(commands.length, 1);
  await button("Retry same decision").click();
  await page.getByRole("link", { name: "Open supplier bill" }).waitFor();
  assert.deepEqual(commands[0], commands[1]);
  assert.deepEqual(commands[0], { action: "link", reason: "Verified purchase", expected_version: 3,
    request_uid: commands[0].request_uid, target_kind: "invoice", target_uid: target, expected_target_version: 4 });
  assert.equal(reads.filter(read => read === path).length, 2);

  await go("v2&onlyV2&target=" + target + "&company=" + company);
  await page.getByText(/Google Drive/).waitFor();
  assert.equal(await page.getByText(/Email · Linked/).count(), 2);
  assert.equal(await original.count(), 1);
  assert.deepEqual(history, [{ target_kind: "invoice", target_uid: target, operating_company_uid: company, page_index: "0" }]);
  assert.equal(await button("Link to existing").count(), 0);

  done = false;
  mode = "switched";
  await go("queue&v2");
  await choose();
  mode = "stale";
  await go("queue&v2");
  await choose();
  await page.getByRole("alert").waitFor();
  assert.equal(commands.length, 2);
  mode = "revoked";
  await button("Reload entries").click();
  await original.click();
  await page.getByRole("alert").waitFor();
  assert.doesNotMatch(await page.locator("body").innerText(), /private-message|Café Verde|Google Drive/);

  mode = "separate";
  await go("queue&v2&onlyV2");
  await button("Keep separate").click();
  assert.equal(await page.getByLabel("Distinct reference").count(), 0);
  await reason.fill("Verified separate personal purchase");
  await button("Confirm separate record").click();
  await page.getByText(/Could not verify the saved record/).waitFor();
  assert.equal(await page.getByRole("link", { name: "Open employee expense" }).count(), 0);
  assert.equal(commands[2].action, "separate");
  assert.ok(!("distinct_reference" in commands[2]));

  mode = "paged";
  await go("queue&v2");
  await button("Defer").click();
  await reason.fill("Still verifying the first company");
  const lateDownloads = [];
  page.on("download", file => lateDownloads.push(file.suggestedFilename()));
  await original.click();
  await waiting.promise;
  await button("Next page").click();
  await page.getByText(/A-105 · Another company/).waitFor();
  release.resolve();
  await page.getByText(/Cloud storage/).waitFor();
  assert.equal(await reason.count(), 0);
  assert.equal(await button("Link to existing").count(), 0);
  await button("Previous page").click();
  await page.getByText(/Reference unavailable/).waitFor();
  await button("Defer").click();
  assert.equal(await reason.inputValue(), "");
  await button("Cancel").click();
  assert.deepEqual(lateDownloads, []);
  for (mode of ["denied", "malformed", "offline"]) {
    await go("queue&v2");
    await page.getByRole("alert").waitFor();
    assert.equal(await button("Link to existing").count(), 0);
    assert.doesNotMatch(await page.locator("body").innerText(), /private-message/);
  }
  assert.deepEqual(unexpected, []);
  assert.equal(commands.length, 3);
}
