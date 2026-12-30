import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { createServer } from "vite";
import { assertCommandCenterPageLayout, COMMAND_CENTER_LAYOUT_VIEWPORTS } from "@dev-mainsequence/command-center-sdk/layout/testing";

const { chromium } = createRequire(import.meta.url)("playwright");
const site = await createServer({ configFile: false, envDir: false, cacheDir: "node_modules/.vite-base-documents",
  server: { host: "127.0.0.1", port: 0, watch: null, hmr: false }, optimizeDeps: { entries: ["index.html"] } });
const contract = "base.document-intake@v1";
const connector = "finance.document-admission@v2";
const root = "/api/base/v1/documents/";
const company = crypto.randomUUID(), other = crypto.randomUUID(), doc = crypto.randomUUID();
const file = { name: "private-name.pdf", mimeType: "application/pdf", buffer: Buffer.from("%PDF-1.7 content") };
const source = { contract, operating_company_uid: company, document_uid: doc, display_name: "Document 17",
  revision: 1, version: 1, is_head: true, source: "upload", media_type: file.mimeType, byte_length: file.buffer.length,
  created_at: "2026-12-30T12:23:02Z", status: "queued", can_sync: true, can_replace: true, retry_after: null };
let browser;
try {
  await site.listen();
  const origin = site.resolvedUrls.local[0];
  browser = await chromium.launch({ executablePath: process.env.ERP_TEST_CHROME || "/opt/google/chrome/chrome" });
  for (const viewport of COMMAND_CENTER_LAYOUT_VIEWPORTS) {
    const mobile = viewport.pointer === "coarse";
    const page = await browser.newPage({ viewport: { width: viewport.width, height: viewport.height },
      isMobile: mobile, hasTouch: mobile, colorScheme: mobile ? "dark" : "light" });
    page.setDefaultTimeout(7500);
    const button = name => page.getByRole("button", { name, exact: true });
    const text = value => page.getByText(value, { exact: true });
    const upload = page.locator('input[type="file"]');
    const errors = [], writes = [], syncs = [];
    let list = [], mode = "upload", advertised = [contract, connector], reads = 0;
    page.on("pageerror", e => errors.push(e.name));
    await page.route("**/api/**", route => {
      const request = route.request();
      const {pathname, searchParams, origin: caller} = new URL(request.url());
      const json = (body, status = 200) => route.fulfill({ json: body, status });
      const deny = status => json({detail: "private-error"}, status);
      const get = request.method() === "GET";
      if (caller !== new URL(origin).origin) return route.abort();
      if (get && pathname === "/api/erp/v1/bootstrap/") return json({
        modules: ["base", "finance"].map(key => ({ key, provisioned: true, active: true, can_access: true, prerequisites: [] })),
        preferences: { hidden_module_keys: [], version: 1 }, policy_version: 1, can_manage: false,
        current_user: { uid: "operator" }, organization_environment_uid: "local",
      });
      if (get && pathname === "/api/finance/v1/ready/") return json({
        capabilities: ["finance.read", "finance.write"], sales_enabled: false, contracts: advertised,
      });
      if (get && pathname === "/api/finance/v2/document-deliveries/") return json({
        contract: connector, page_index: 0, has_next: false, items: [],
      });
      if (get && pathname === root + "capabilities/") {
        reads++;
        if (mode === "denied") return deny(403);
        if (mode === "missing") return deny(404);
        return json({ contract, enabled: mode !== "disabled", can_upload: mode !== "reader",
          max_bytes: 2000000, media_types: ["application/pdf", "image/jpeg", "image/png"],
          companies: [{uid: company, display_name: "Alpine Films"}, {uid: other, display_name: "Zebra Goods"}] });
      }
      if (get && pathname === root) {
        const owner = searchParams.get("operating_company_uid");
        const history = searchParams.get("document_uid");
        if (![company, other].includes(owner) || (history && history !== doc)) errors.push("unexpected scope");
        const size = Number(searchParams.get("page_size"));
        const index = Number(searchParams.get("page_index"));
        const rows = owner === other && mode !== "mismatch" ? [] : list.filter(row => history || row.is_head);
        return json({contract, page_index: index, page_size: size, total: rows.length, items: rows.slice(index * size, (index + 1) * size)});
      }
      if (!get && pathname === root) {
        const command = request.postDataJSON();
        writes.push(command);
        if (mode === "stale" || mode === "same-pending") return deny(409);
        if (mode === "revoked") return deny(403);
        if (writes.length === 1) { list = [source]; return route.abort(); }
        if (command.document_uid) {
          list = [{...source, revision: 2, status: "duplicate", can_sync: false},
            {...source, version: 3, is_head: false, can_replace: false, can_sync: false, status: "succeeded"}];
        }
        return json(list[0]);
      }
      if (!get && pathname === root + doc + "/revisions/1/sync/") {
        syncs.push(request.postDataJSON());
        list = [{...source, status: "processing", version: 2, can_sync: false, retry_after: 7}];
        return json(list[0]);
      }
      errors.push("unexpected " + pathname);
      return deny(404);
    });
    const open = async () => {
      await page.goto(origin + "finance/document-reviews");
      if (advertised.includes(connector)) await text("No entries found.").waitFor();
    };
    const manage = button("Upload or track documents");
    const pick = async name => {
      await page.getByLabel("Operating company", {exact: true}).first().click();
      await text(name).last().click();
    };
    await open();
    await manage.click();
    await pick("Alpine Films");
    await button("Upload document").click();
    await upload.waitFor();
    for (const theme of ["light", "dark"]) {
      await page.evaluate(async mode => {
        const {applyBaseTestTheme} = await import("/tests/erp/base/support/theme.ts");
        applyBaseTestTheme(mode);
      }, theme);
      await assertCommandCenterPageLayout(page, {viewports:[viewport]});
    }
    const help = button("Help for Original file");
    if (mobile) await help.tap();
    else {
      await upload.focus();
      await page.keyboard.press("Tab");
      assert.ok(await help.evaluate(el => el === document.activeElement));
    }
    await page.getByRole("tooltip").waitFor();
    await page.keyboard.press("Escape");
    await page.getByRole("tooltip").waitFor({state: "hidden"});
    assert.equal(writes.length, 0);
    await upload.setInputFiles({...file, mimeType: "text/plain"});
    await text("Select a nonempty file within the size and format limits.").waitFor();
    assert.ok(await button("Save document").isDisabled());
    await upload.setInputFiles(file);
    await button("Save document").click();
    await button("Retry same upload").waitFor();
    assert.ok(await upload.isDisabled());
    await button("Retry same upload").click();
    await text("Document 17 · Version 1 · Current").waitFor();
    assert.equal(writes.length, 2);
    assert.deepEqual(writes[1], writes[0]);
    assert.match(writes[0].request_uid, /^[0-9a-f-]{36}$/);
    assert.deepEqual(writes[0], {request_uid: writes[0].request_uid, operating_company_uid: company,
      expected_head_revision: 0, content_base64: file.buffer.toString("base64"), media_type: file.mimeType});
    mode = "same-pending";
    await button("Add version").click();
    await upload.setInputFiles(file);
    await button("Save new version").click();
    await page.getByText(/If the same file is queued/).waitFor();
    await text("Document 17 · Version 1 · Current").waitFor();
    assert.equal(writes[2].expected_head_revision, 1);
    assert.equal(syncs.length, 0);
    mode = "upload";
    await button("Start extraction").click();
    await text("Refresh after 7 seconds to check progress.").waitFor();
    assert.deepEqual(syncs, [{operating_company_uid: company, expected_version: 1}]);
    assert.equal(await button("Check progress").count(), 0);
    list = [{...source, status: "succeeded", version: 3, can_sync: false}];
    await button("Refresh documents").click();
    await text("Extracted").waitFor();
    await button("Add version").click();
    await upload.setInputFiles(file);
    await button("Save new version").click();
    await text("Document 17 · Version 2 · Current").waitFor();
    await text("Extracted").waitFor();
    await text("Duplicate").waitFor();
    assert.equal(writes[3].expected_head_revision, 1);
    assert.equal(writes[3].document_uid, doc);
    assert.notEqual(writes[3].request_uid, writes[2].request_uid);
    assert.equal(await button("Add version").count(), 1);
    await assertCommandCenterPageLayout(page, {viewports:[viewport]});
    mode = "stale";
    await button("Add version").click();
    await upload.setInputFiles(file);
    await button("Save new version").click();
    await page.getByText(/Version not saved/).waitFor();
    await button("All documents").click();
    await button("Version history").waitFor();
    await pick("Zebra Goods");
    await text("No documents on this page.").waitFor();
    assert.equal(await button("Version history").count(), 0);
    mode = "mismatch";
    await button("Refresh documents").click();
    await page.getByText(/Could not verify these versions/).waitFor();
    assert.equal(await button("Upload document").count(), 0);
    assert.equal(await page.getByText(/Document 17/).count(), 0);
    mode = "revoked";
    await pick("Alpine Films");
    await button("Add version").click();
    await upload.setInputFiles(file);
    await button("Save new version").click();
    await button("Check access").waitFor();
    assert.equal(await button("Add version").count(), 0);
    assert.doesNotMatch(await page.locator("body").innerText(), /private-name|private-error/);
    mode = "reader";
    advertised = [contract];
    await open();
    await pick("Alpine Films");
    await button("Version history").click();
    await text("Duplicate").waitFor();
    assert.equal(await button("Upload document").count() + await button("Add version").count(), 0);
    advertised = [connector, contract];
    for (mode of ["disabled", "missing", "denied"]) {
      const ready = page.waitForResponse(response => response.url().endsWith("documents/capabilities/"));
      await open();
      await ready;
      if (mode === "denied") await button("Check access").waitFor();
      assert.equal(await manage.count(), 0);
    }
    const before = reads;
    advertised = [connector];
    await open();
    assert.equal(reads, before);
    assert.deepEqual(errors, []);
    assert.equal(writes.length, 6);
    console.log("Direct upload and history passed", viewport.width);
    await page.close();
  }
} finally {
  await browser?.close();
  await site.close();
}
