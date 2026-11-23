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

test("connector configuration belongs to the ERP shell", () => {
  for (const path of ["/connectors/example", "/google-workspace/contacts"]) {
    assert.deepEqual(resolveApplicationRoute(path, visible), {
      activeDestinationId: "contacts", routeParts: ["contacts"],
    });
  }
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

test("Outreach Sequences routes are unavailable without API bootstrap availability", () => {
  assert.deepEqual(resolveApplicationRoute("/outreach-sequences", visible), {
    activeDestinationId: "",
    routeParts: ["outreach-sequences"],
    problem: "outreach-unavailable",
  });
  assert.deepEqual(resolveApplicationRoute("/outreach-sequences/prompts/record-uid", visible, true, false), {
    activeDestinationId: "",
    routeParts: ["outreach-sequences", "prompts", "record-uid"],
    problem: "outreach-unavailable",
  });
});

test("Outreach Sequences routes resolve to sequences or step prompts when enabled", () => {
  assert.deepEqual(resolveApplicationRoute("/outreach-sequences", visible, false, true), {
    activeDestinationId: "outreach-sequences.sequences",
    routeParts: ["outreach-sequences"],
  });
  assert.deepEqual(resolveApplicationRoute("/outreach-sequences/record-uid/participants", visible, false, true), {
    activeDestinationId: "outreach-sequences.sequences",
    routeParts: ["outreach-sequences", "record-uid", "participants"],
  });
  assert.deepEqual(resolveApplicationRoute("/outreach-sequences/participants/record-uid", visible, false, true), {
    activeDestinationId: "outreach-sequences.sequences",
    routeParts: ["outreach-sequences", "participants", "record-uid"],
  });
  assert.deepEqual(resolveApplicationRoute("/outreach-sequences/prompts/new", visible, false, true), {
    activeDestinationId: "outreach-sequences.prompts",
    routeParts: ["outreach-sequences", "prompts", "new"],
  });
});

test("retired Campaigns links never resolve to Outreach Sequences or Contacts", () => {
  assert.deepEqual(resolveApplicationRoute("/campaigns/record-uid", visible, false, true), {
    activeDestinationId: "",
    routeParts: ["campaigns", "record-uid"],
    problem: "retired-outreach-route",
  });
});
