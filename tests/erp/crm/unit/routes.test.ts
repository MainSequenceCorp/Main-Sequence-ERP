import assert from "node:assert/strict";
import test from "node:test";

import { resolveApplicationRoute } from "../../../../src/erp/crm/routes.ts";

const visible = new Set(["contacts", "companies", "deals", "tasks", "activity"]);

test("keeps related note and tag details in the resource router", () => {
  assert.deepEqual(resolveApplicationRoute("/notes/note-uid", visible), {
    activeDestinationId: "contacts",
    routeParts: ["notes", "note-uid"],
  });
  assert.deepEqual(resolveApplicationRoute("/tags/tag-uid", visible), {
    activeDestinationId: "contacts",
    routeParts: ["tags", "tag-uid"],
  });
});

test("normalizes unknown and unsupported hidden routes to Contacts", () => {
  for (const pathname of ["/unknown/value", "/notes", "/tags/new"]) {
    assert.deepEqual(resolveApplicationRoute(pathname, visible), {
      activeDestinationId: "contacts",
      routeParts: ["contacts"],
    });
  }
});

test("preserves visible application routes and their detail segments", () => {
  assert.deepEqual(resolveApplicationRoute("/deals/deal-uid", visible), {
    activeDestinationId: "deals",
    routeParts: ["deals", "deal-uid"],
  });
});

test("Solution Selling routes are hidden without API bootstrap availability", () => {
  assert.deepEqual(resolveApplicationRoute("/solution-selling/leads", visible), {
    activeDestinationId: "contacts",
    routeParts: ["contacts"],
  });
  assert.deepEqual(resolveApplicationRoute("/solution-selling/diagnoses/record-uid", visible, false), {
    activeDestinationId: "contacts",
    routeParts: ["contacts"],
  });
});

test("Solution Selling routes resolve to the selected subsection when enabled", () => {
  for (const subsection of ["leads", "prospecting-profiles", "prompters", "opportunities", "diagnoses"]) {
    assert.deepEqual(resolveApplicationRoute(`/solution-selling/${subsection}/record-uid`, visible, true), {
      activeDestinationId: `solution-selling.${subsection}`,
      routeParts: ["solution-selling", subsection, "record-uid"],
    });
  }
  assert.deepEqual(resolveApplicationRoute("/solution-selling/unknown", visible, true), {
    activeDestinationId: "contacts", routeParts: ["contacts"],
  });
});

test("Google Workspace route follows the backend extension flag", () => {
  assert.deepEqual(resolveApplicationRoute("/google-workspace", visible, false, false), {
    activeDestinationId: "contacts", routeParts: ["contacts"],
  });
  assert.deepEqual(resolveApplicationRoute("/google-workspace", visible, false, true), {
    activeDestinationId: "google-workspace.contacts", routeParts: ["google-workspace", "contacts"],
  });
  for (const source of ["contacts", "gmail", "calendar"]) {
    assert.deepEqual(resolveApplicationRoute(`/google-workspace/${source}`, visible, false, true), {
      activeDestinationId: `google-workspace.${source}`, routeParts: ["google-workspace", source],
    });
  }
  assert.deepEqual(resolveApplicationRoute("/google-workspace/unknown", visible, false, true), {
    activeDestinationId: "contacts", routeParts: ["contacts"],
  });
});

test("Assistant and provider settings routes are visible only when navigation enables them", () => {
  assert.deepEqual(resolveApplicationRoute("/assistant", visible), {
    activeDestinationId: "contacts", routeParts: ["contacts"],
  });
  const withAssistant = new Set([...visible, "assistant"]);
  assert.deepEqual(resolveApplicationRoute("/assistant/providers", withAssistant), {
    activeDestinationId: "assistant", routeParts: ["assistant", "providers"],
  });
});

test("Campaigns routes are hidden without API bootstrap availability", () => {
  assert.deepEqual(resolveApplicationRoute("/campaigns", visible), {
    activeDestinationId: "contacts",
    routeParts: ["contacts"],
  });
  assert.deepEqual(resolveApplicationRoute("/campaigns/prompts/record-uid", visible, true, true, false), {
    activeDestinationId: "contacts",
    routeParts: ["contacts"],
  });
});

test("Campaigns routes resolve to campaigns or step prompts when enabled", () => {
  assert.deepEqual(resolveApplicationRoute("/campaigns", visible, false, false, true), {
    activeDestinationId: "campaigns.campaigns",
    routeParts: ["campaigns"],
  });
  assert.deepEqual(resolveApplicationRoute("/campaigns/record-uid/participants", visible, false, false, true), {
    activeDestinationId: "campaigns.campaigns",
    routeParts: ["campaigns", "record-uid", "participants"],
  });
  assert.deepEqual(resolveApplicationRoute("/campaigns/participants/record-uid", visible, false, false, true), {
    activeDestinationId: "campaigns.campaigns",
    routeParts: ["campaigns", "participants", "record-uid"],
  });
  assert.deepEqual(resolveApplicationRoute("/campaigns/prompts/new", visible, false, false, true), {
    activeDestinationId: "campaigns.prompts",
    routeParts: ["campaigns", "prompts", "new"],
  });
});
