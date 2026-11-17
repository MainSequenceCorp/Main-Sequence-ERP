import assert from "node:assert/strict";
import test from "node:test";
import { promptValidation, safePromptUrl } from "../../../../src/erp/crm/prompts/types.ts";
import { resolveApplicationRoute } from "../../../../src/erp/crm/routes.ts";

test("fixed Markdown is validated without evaluating variables", () => {
  assert.equal(promptValidation({ name: "Draft", description: "", content_markdown: "{{ arbitrary }} <script>ignored</script>" }), null);
  assert.equal(promptValidation({ name: "Draft", description: "", content_markdown: "😀".repeat(16384) }), null);
  assert.match(promptValidation({ name: "Draft", description: "", content_markdown: "😀".repeat(16385) })!, /64 KiB/);
  for (const draft of [
    { name: " ", description: "", content_markdown: "x" },
    { name: "Name", description: "", content_markdown: " \n " },
    { name: "Name", description: "nul\0", content_markdown: "x" },
  ]) assert.ok(promptValidation(draft));
});

test("only explicit safe links are navigable; images are separately disabled", () => {
  for (const url of ["https://example.com", "http://example.com", "mailto:example@example.com", "#section"]) assert.equal(safePromptUrl(url), url);
  for (const url of ["javascript:alert(1)", "data:text/html,hello", "//example.com", "relative/path", "vbscript:test", " javaScript:alert(1)"]) assert.equal(safePromptUrl(url), "");
});

test("Prompts are a core destination with create and detail deep links", () => {
  for (const suffix of ["", "/new", "/prompt-uid"]) assert.deepEqual(resolveApplicationRoute(`/prompts${suffix}`, new Set(["contacts", "prompts"])), {
    activeDestinationId: "prompts", routeParts: ["prompts", ...suffix.split("/").filter(Boolean)],
  });
});
