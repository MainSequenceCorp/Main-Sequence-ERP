import assert from "node:assert/strict";
import test from "node:test";

import { createStaticCollectionAdapter } from "../../src/erp/collections.ts";

test("static discovery survives filter changes and clears after a failed list", async () => {
  let discoveryRequests = 0;
  let shouldFail = false;
  const seen: Array<Readonly<Record<string, unknown>> | undefined> = [];
  const adapter = createStaticCollectionAdapter<{ uid: string }, string, {
    items: { uid: string }[];
    pageInfo: { pageIndex: number; pageSize: number; totalItems: number; hasNextPage: boolean; hasPreviousPage: boolean };
  }>({
    endpoints: { list: "/records/", discovery: "/records/discovery/" },
    client: {
      async request<T>(request) {
        if (request.path.endsWith("/discovery/")) {
          discoveryRequests += 1;
          return {
            contract: "command-center.resource_discovery@v1",
            resource: { id: "records", label: "Records", item_label: "record", identity: { fields: ["uid"] } },
            list: {
              controls: { search: null, filters: [], ordering: [] },
              columns: [{ id: "uid", header: "Record", value_path: "uid", data_type: "text",
                default_visible: true, hideable: false, importance: "primary" }],
            },
            bulk_actions: [],
          } as T;
        }
        seen.push(request.query);
        if (shouldFail) throw new Error("Module disabled");
        return { items: [], pageInfo: { pageIndex: 0, pageSize: 25, totalItems: 0,
          hasNextPage: false, hasPreviousPage: false } } as T;
      },
    },
    normalizeList: (page) => page,
    serializeListQuery: (query) => ({ search: query.search, ...query.filters }),
  });

  const first = await adapter.discover!({ filters: {} });
  assert.equal(await adapter.discover!({ search: "term", filters: { archived: false } }), first);
  assert.equal(discoveryRequests, 1);
  await adapter.list({ pageIndex: 0, pageSize: 25, filters: { archived: false }, search: "term" });
  assert.deepEqual(seen, [{ search: "term", archived: false }]);
  shouldFail = true;
  await assert.rejects(adapter.list({ pageIndex: 0, pageSize: 25 }), /Module disabled/);
  await adapter.discover!({ filters: {} });
  assert.equal(discoveryRequests, 2);
});
