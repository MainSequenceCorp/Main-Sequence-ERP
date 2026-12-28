import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { createServer } from "vite";
import react from "@vitejs/plugin-react";

const { chromium } = createRequire(import.meta.url)("playwright");
const server = await createServer({
  configFile: false, envDir: false, plugins: [react()], publicDir: false,
  optimizeDeps: { entries: ["tests/erp/marketing/browser/experiments.html"] },
  cacheDir: "node_modules/.vite-marketing-tests",
  server: { host: "127.0.0.1", port: 0, watch: null, hmr: false,
    fs: { allow: ["src", "tests/erp/marketing/browser", "node_modules"] } },
});
let browser;
try {
  await server.listen();
  const address = server.resolvedUrls.local[0] + "tests/erp/marketing/browser/experiments.html";
  browser = await chromium.launch({ executablePath: "/opt/google/chrome/chrome", headless: true });
  const errors = [];
  for (const [mobile, dark] of [[false,false], [true,true], [true,false], [false,true]]) {
    const page = await browser.newPage({ viewport: mobile ? { width: 375, height: 812 } : { width: 1320, height: 900 }, hasTouch: mobile });
    page.setDefaultTimeout(5000);
    page.on("pageerror", error => { console.error(error.message); errors.push(error.message); });
    page.on("request", r => {
      if (/^https?:/.test(r.url()) && (new URL(r.url()).origin !== new URL(address).origin || r.url().includes("/api/"))) errors.push(r.url());
    });
    const button = name => page.getByRole("button", { name, exact: true });
    const field = name => page.getByRole("textbox", { name, exact: true });
    const text = value => page.getByText(value, { exact: true });
    const open = async scenario => {
      await page.goto(address + "?case=" + scenario + (dark ? "&dark" : ""));
      await page.getByRole("heading").first().waitFor();
    };
    const fits = async () => assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), "page overflows");
    const decide = async () => {
      await button("Record decision").click();
      assert(await button("Save review").isDisabled());
      await field("Decision").fill("Continue testing");
      await field("Rationale").fill("Compare another reporting period.");
      await fits();
      await button("Save review").click();
    };

    await open("timeout");
    await text("3.2 %").waitFor();
    await text("The source sampled page loads.").waitFor();
    await fits();
    if (process.env.MARKETING_SCREENSHOTS && dark === mobile) await page.screenshot({path: ".local/experiments-" + (mobile ? "phone" : "desktop") + ".png", fullPage:true});
    await decide();
    await button("Retry save").click();
    await text("Review saved.").waitFor();
    await text("2.9 %").waitFor();
    assert.equal(await page.locator("summary").count(), 1);
    await page.locator("summary").click();
    await text("3.2 %").waitFor();
    await fits();

    await open("conflict");
    await decide();
    await text("2.9 %").waitFor();
    assert.equal(await field("Rationale").inputValue(), "Compare another reporting period.");
    assert(await button("Save review").isDisabled());
    await text("Compare with the report you reviewed").click();
    await text("3.2 %").waitFor();
    await button("I checked the latest report").click();
    await button("Save review").click();
    await text("Review saved.").waitFor();

    await open("denied");
    await decide();
    await text("Access to this experiment is unavailable.").waitFor();
    assert.equal(await page.getByRole("table").count(), 0);

    for (const scenario of ["partial", "disconnected", "reader"]) {
      await open(scenario);
      await text("3.2 %").waitFor();
      assert.equal(await button("Record decision").count(), 0);
    }
    await open("counts");
    await text("0 events").waitFor();
    await text("No estimate supplied").waitFor();
    await decide();
    await text("Review saved.").waitFor();
    await open("unsupported");
    await text("Experiments unavailable").waitFor();
    await open("no-source");
    await page.getByText(/No identifiable tests/).waitFor();

    await open("link");
    await button("Link experiment").click();
    const help = button("Help for Experiment name");
    if (mobile) await help.tap();
    else await help.hover();
    const tip = page.getByRole("tooltip", { name: /Give this test a short name/ });
    await tip.waitFor();
    await fits();
    await page.keyboard.press("Escape");
    assert.equal(await field("Experiment name").inputValue(), "");
    await field("Experiment name").focus();
    await page.keyboard.press("Shift+Tab");
    await help.focus();
    await tip.waitFor();
    await page.keyboard.press("Escape");
    await tip.waitFor({ state: "hidden" });
    await button("Connected test").click();
    await page.getByRole("option", { name: /Hero image size/ }).click();
    await text("Current hero · Smaller image · Text only").waitFor();
    await field("Experiment name").fill("Hero layout");
    await field("Question").fill("Which image loads faster?");
    await button("New campaign").click();
    await field("Campaign name").fill("Spring site");
    await button("Save campaign").click();
    await text("Spring site").first().waitFor();
    await button("Link experiment").click();
    await text("Hero layout").waitFor();
    await text("Spring site").waitFor();
    await button("Edit details").click();
    await button("Edit campaign").click();
    await field("Campaign name").fill("Spring redesign");
    await button("Save campaign").click();
    await button("Edit campaign").click();
    await button("Archive campaign").click();
    await button("Edit campaign").click();
    await button("Restore campaign").click();
    await field("Question").fill("Does the layout affect speed?");
    await button("Save changes").click();
    await text("Does the layout affect speed?").waitFor();
    await text("Spring redesign").waitFor();
    await button("Archive experiment").click();
    await button("Restore experiment").click();
    await button("Archive experiment").waitFor();
    await button("Record decision").click();
    await button("Evidence").click();
    await page.getByRole("option", { name: /Load time/ }).click();
    await page.keyboard.press("Escape");
    await button("Preferred variant").click();
    await page.getByRole("option", { name: /Smaller image/ }).click();
    await field("Decision").fill("Revisit next week");
    await field("Rationale").fill("Check the demo rate again.");
    await button("Save review").click();
    await text("Review saved.").waitFor();
    await page.locator("summary").click();
    await page.locator("details").getByRole("table", { name: "Demo requests" }).waitFor();
    assert.equal(await page.locator("details").getByRole("table").count(), 1);
    await page.locator("details").getByText("Smaller image", { exact: true }).first().waitFor();
    await page.close();
  }
  assert.deepEqual(errors, []);
  console.log("PASS: Marketing experiment UI, desktop and phone in both themes, no API or provider calls");
} finally {
  await browser?.close();
  await server.close();
}
