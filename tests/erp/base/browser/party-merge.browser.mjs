import assert from "node:assert/strict";
import { createRequire } from "node:module";

const { chromium } = createRequire(import.meta.url)("playwright");
const origin = process.env.BASE_TEST_ORIGIN ?? "http://127.0.0.1:5175";
const root = origin + "/api/base/v1/parties/";
const directory = origin + "/directory/business-entities";
const expectedSource = process.env.BASE_TEST_SOURCE_UID;
assert.ok(expectedSource, "Set BASE_TEST_SOURCE_UID to the verified local SQLite DataSource");
assert.equal(new URL(origin).hostname, "127.0.0.1");

const browser = await chromium.launch({
  executablePath: process.env.BASE_TEST_CHROME ?? "/opt/google/chrome/chrome",
});

try {
  for (const mobile of [false, true]) {
    const context = await browser.newContext({
      viewport: mobile ? { width: 375, height: 812 } : { width: 1280, height: 900 },
      isMobile: mobile, hasTouch: mobile,
    });
    const request = context.request;
    const ready = await request.get(origin + "/api/base/v1/ready/");
    assert.ok(ready.ok(), await ready.text());
    const runtime = await ready.json();
    assert.equal(runtime.local, true);
    assert.equal(runtime.data_source_uid, expectedSource);
    const token = crypto.randomUUID().slice(0, 8);
    async function create(name) {
      const response = await request.post(root, { data: { kind: "organization", name } });
      assert.equal(response.status(), 201, await response.text());
      return response.json();
    }

    const source = await create(`Acme Labs ${token}`);
    const target = await create(`Acme Labs Ltd ${token}`);
    let address;
    if (!mobile) {
      const addresses = origin + "/api/base/v1/addresses/";
      const countries = await request.get(origin + "/api/base/v1/countries/");
      const [country] = (await countries.json()).items;
      const response = await request.post(addresses, {
        data: {
          name: `Acme office ${token}`, party_uid: source.uid, country_uid: country.uid,
          street: "Market 1", city: "Vienna", postal_code: "1010",
        },
      });
      assert.equal(response.status(), 201, await response.text());
      address = await response.json();
    }
    const page = await context.newPage();
    const errors = [];
    page.on("pageerror", error => errors.push(error.message));
    const dialog = page.getByRole("dialog", { name: "Merge business entity" });
    const confirm = dialog.getByRole("button", { name: "Merge records" });
    async function selectTarget(name) {
      await page.getByRole("button", { name: "Merge duplicate" }).click();
      const chooser = page.getByRole("region", { name: "Choose a business entity to keep" });
      const review = chooser.getByRole("button", { name: "Review merge" });
      assert.ok(await review.isDisabled());
      const help = chooser.getByRole("button", { name: "Help for Business entity to keep" });
      if (mobile) await help.tap();
      else await help.hover();
      await chooser.getByRole("tooltip").waitFor();
      assert.ok(await review.isDisabled());
      const picker = chooser.getByRole("button", { name: "Business entity to keep", exact: true });
      await picker.click();
      await page.getByRole("searchbox").fill(token);
      assert.equal(await page.getByRole("option", { name: source.name, exact: true }).count(), 0);
      await page.getByRole("option").getByText(name, { exact: true }).click();
      await review.click();
      await dialog.getByText(`Merge ${source.name} into ${name}.`, { exact: false }).waitFor();
      assert.ok(await confirm.isEnabled());
    }

    await page.goto(`${directory}/${source.uid}`);
    await selectTarget(target.name);
    let survivorName = target.name;
    if (!mobile) {
      survivorName += " updated";
      const changed = await request.put(`${root}${target.uid}/`, {
        data: { name: survivorName, kind: "organization", expected_version: target.version },
      });
      assert.ok(changed.ok(), await changed.text());
      await confirm.click();
      await dialog.getByText("A business entity changed; reload and review").waitFor();
      assert.equal((await (await request.get(`${root}${source.uid}/`)).json()).uid, source.uid);
      await dialog.getByRole("button", { name: "Reload saved record" }).click();
      await selectTarget(survivorName);
    }
    const [merged] = await Promise.all([
      page.waitForResponse(response => response.url().endsWith(`/${source.uid}/merge/`)),
      confirm.click(),
    ]);
    assert.ok(merged.ok(), await merged.text());
    assert.equal((await merged.json()).uid, target.uid);
    await page.waitForURL(`${directory}/${target.uid}`);
    await page.getByRole("heading", { name: "Alternate names", exact: true }).waitFor();
    await page.getByRole("listitem").filter({ hasText: source.name }).waitFor();
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
    await page.goto(`${directory}/${source.uid}`);
    await page.waitForURL(`${directory}/${target.uid}`);
    await page.goto(directory);
    for (const name of [source.name, survivorName]) {
      const [searched] = await Promise.all([
        page.waitForResponse(response => new URL(response.url()).searchParams.get("search") === name),
        page.getByRole("searchbox").fill(name),
      ]);
      const result = await searched.json();
      assert.equal(result.pageInfo.totalItems, 1);
      assert.equal(result.items[0].uid, target.uid);
      await page.getByText(survivorName, { exact: true }).waitFor();
    }
    assert.deepEqual(errors, []);
    if (address) {
      const addressPath = `${origin}/api/base/v1/addresses/${address.uid}/`;
      await page.goto(`${origin}/directory/addresses/${address.uid}`);
      await page.getByRole("button", { name: "Person or business entity", exact: true })
        .getByText(survivorName, { exact: true }).waitFor();
      const [saved] = await Promise.all([
        page.waitForResponse(response => response.url() === addressPath && response.request().method() === "PUT"),
        page.getByRole("button", { name: "Save record", exact: true }).click(),
      ]);
      assert.ok(saved.ok(), await saved.text());
      const sameAddress = await saved.json();
      assert.equal(sameAddress.party_uid, source.uid);
      const archivedAddress = await request.post(addressPath + "archive/", {
        data: { expected_version: sameAddress.version },
      });
      assert.ok(archivedAddress.ok(), await archivedAddress.text());
    }
    const latest = (await merged.json()).version;
    const archived = await request.post(`${root}${target.uid}/archive/`, {
      data: { expected_version: latest },
    });
    assert.ok(archived.ok(), await archived.text());
    await context.close();
  }
  console.log("Business entity merge passed on desktop and touch");
} finally {
  await browser.close();
}
