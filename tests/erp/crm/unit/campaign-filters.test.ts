import assert from "node:assert/strict";
import test from "node:test";

import { campaignQueryFilters } from "../../../../src/erp/crm/campaigns/filters.ts";

test("picker sentinels are not sent as Outreach Sequences API filters", () => {
  assert.deepEqual(campaignQueryFilters({ status: "all" }), {});
  assert.deepEqual(campaignQueryFilters({ status: "draft" }), { status: "draft" });
  assert.deepEqual(campaignQueryFilters({ campaign_uid: "c1", attention: "all" }), { campaign_uid: "c1" });
  assert.deepEqual(campaignQueryFilters({ campaign_uid: "c1", attention: "attention" }), { campaign_uid: "c1", attention: true });
  assert.deepEqual(campaignQueryFilters({ attention: true, empty: "", missing: undefined }), { attention: true });
});
