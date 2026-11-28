// Serve only the built artifact on an owned random loopback port. No API or platform proxy.
import assert from "node:assert/strict";
import { createServer } from "node:http";
import { readFile, stat } from "node:fs/promises";
import { createRequire } from "node:module";
import { extname, join, resolve, sep } from "node:path";

const { chromium } = createRequire(import.meta.url)("playwright");
const root = resolve("dist");
const navigation = JSON.parse(await readFile("documentation/crm/navigation.json", "utf8"));
const types = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".json": "application/json", ".svg": "image/svg+xml", ".png": "image/png" };
await stat(join(root, "index.html"));
await stat(join(root, "docs/index.html"));
const server = createServer(async (request, response) => {
  try {
    const path = decodeURIComponent(new URL(request.url, "http://localhost").pathname);
    let file = resolve(root, `.${path}`);
    if (file !== root && !file.startsWith(root + sep)) throw new Error("Outside artifact");
    if ((await stat(file)).isDirectory()) file = join(file, "index.html");
    response.writeHead(200, { "Content-Type": types[extname(file)] ?? "application/octet-stream" });
    response.end(await readFile(file));
  } catch { response.writeHead(404); response.end("Not in artifact"); }
});
await new Promise(resolve => server.listen(0, "127.0.0.1", resolve));
const origin = `http://127.0.0.1:${server.address().port}`;
let browser;
const failures = [];
const pages = [];
function collect(items, prefix = "") {
  for (const item of items) {
    const path = `${prefix}${item.id}/`;
    pages.push(path);
    collect([...(item.pages ?? []), ...(item.items ?? [])], path);
  }
}
collect(navigation.navigation);
try {
  browser = await chromium.launch({ headless: true, ...(process.env.CRM_TEST_CHROME ? { executablePath: process.env.CRM_TEST_CHROME } : {}) });
  const context = await browser.newContext();
  await context.route("**/*", route => new URL(route.request().url()).origin === origin ? route.continue() : route.abort());
  const page = await context.newPage();
  page.on("pageerror", error => failures.push(String(error)));
  page.on("response", response => { if (response.status() >= 400) failures.push(`${response.status()} ${response.url()}`); });
  await page.goto(origin + "/");
  await page.getByRole("heading", { name: "ERP is unavailable" }).waitFor();
  // A packaged non-local app correctly requires its host, rather than falling back to developer credentials.
  await page.goto(origin + "/docs/");
  for (const path of pages) {
    const response = await page.goto(origin + "/docs/" + path);
    assert.equal(response.status(), 200, path);
    await page.locator("article h1").waitFor();
  }
  for (const width of [375, 1280]) {
    await page.setViewportSize({ width, height: 900 });
    for (const colorScheme of ["light", "dark"]) {
      await page.emulateMedia({ colorScheme });
      await page.goto(origin + "/docs/prompts/");
      await page.getByRole("heading", { name: "Prompts", exact: true }).waitFor();
      assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
      const back = page.getByRole("link", { name: "Back to application", exact: true, includeHidden: true }).first();
      assert.equal(await back.getAttribute("href"), "/");
      if (width === 1280) { await page.getByRole("link", { name: "Back to application", exact: true }).click(); await page.getByRole("heading", { name: "ERP is unavailable" }).waitFor(); }
    }
  }
  assert.deepEqual(failures, []);
  console.log(`Built artifact checks passed: application, help home, ${pages.length} guide links, direct Prompt help, desktop/mobile light/dark, and return link.`);
} finally {
  await browser?.close();
  await new Promise(resolve => server.close(resolve));
}
