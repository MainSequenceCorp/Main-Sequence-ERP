import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import test from "node:test";
import { baseBranches } from "../../documentation/base/relationships.mjs";
import { concepts, relationships, findConcepts, modules } from "../../documentation/erp/relationship-map/catalog.mjs";
import { optionalModuleKeys } from "../../src/app/erp-settings-api.ts";
import { baseNode, focusNode, moduleNode, moduleIds, graphQuery, nodeWidth, nodeHeight, moduleWidth, moduleHeight, projectGraph, layoutGraph, readGraphLocation, toggleModule } from "../../documentation/erp/relationship-map/graph.mjs";

test("every business module and Settings can be explored, with real guide pages", () => {
  assert.deepEqual(modules.map(module => module.id).sort(), [...optionalModuleKeys, "directory", "settings"].sort());
  const root = new URL("../../docs/", import.meta.url);
  const guides = new Set(readdirSync(root, { recursive: true, encoding: "utf8" })
    .filter(file => /\.mdx?$/.test(file))
    .map(file => /^slug:\s*(\S+)/m.exec(readFileSync(new URL(file, root), "utf8"))?.[1]));
  for (const { id, label } of modules) assert.ok(findConcepts(id, "").length, label);
  for (const concept of concepts.values()) {
    assert.ok(concept.name && concept.meaning, concept.id);
    assert.ok(guides.has(concept.guide), concept.guide);
  }
});

test("relationships are unique, readable in both directions, and form a connected map", () => {
  const authored = new Set();
  for (const [from, forward, to, reverse] of relationships) {
    assert.ok(forward.trim() && reverse.trim());
    const key = JSON.stringify([from, forward, to]);
    assert.ok(!authored.has(key), key);
    authored.add(key);
    assert.ok(concepts.get(from).connections.some(edge => edge.target === to && edge.phrase === forward));
    assert.ok(concepts.get(to).connections.some(edge => edge.target === from && edge.phrase === reverse));
  }
  const seen = new Set(["subsidiary"]);
  for (const id of seen) for (const { target } of concepts.get(id).connections) seen.add(target);
  assert.deepEqual(seen, new Set(concepts.keys()));
});

test("search combines module and words, and the company hierarchy retains its direction", () => {
  assert.ok(findConcepts("", " PARENT  company ").some(concept => concept.id === "subsidiary"));
  assert.ok(findConcepts("finance", "invoice").every(concept => concept.module.id === "finance"));
  assert.deepEqual(findConcepts("", "no such concept zxz"), []);
  assert.ok(relationships.some(([from, forward, to, reverse]) =>
    from === "subsidiary" && forward === "belongs to a" && to === "parent-company" && reverse === "is the parent of a"));
});

test("Finance imports distinguish supplier receipts from Purchasing fulfillment and submitted files from saved invoice files", () => {
  const delivery = readGraphLocation("?concept=invoice-delivery").selected;
  assert.equal(concepts.get(delivery).name, "Document delivery");
  assert.equal(findConcepts("finance", "purchase receipt")[0].id, "supplier-receipt");
  assert.equal(findConcepts("purchasing", "purchase receipt")[0].id, "purchase-receipt");
  const neighbors = concepts.get(delivery).connections.map(edge => edge.target);
  assert.ok(neighbors.includes("supplier-receipt") && !neighbors.includes("purchase-receipt"));
  assert.ok(neighbors.includes("submitted-original") && !neighbors.includes("original-invoice-file"));
});

test("direct extraction belongs to one version and never implies an invoice or payment", () => {
  const adjacent = (key: string) => concepts.get(key).connections.map(edge => edge.target).sort();
  assert.deepEqual(adjacent("direct-document"), ["document-version", "operating-company"]);
  assert.deepEqual(adjacent("document-version"), ["direct-document", "extraction-outcome"]);
  assert.deepEqual(adjacent("extraction-outcome"), ["document-version"]);
  assert.equal(findConcepts("directory", "direct document")[0].id, "direct-document");
});

test("fresh entry, All modules and legacy links contain the full catalog and every business relationship", () => {
  for (const url of ["", "?open=", "?module=directory", "?concept=operating-company&open=module:settings,operating-company"]) {
    const state = readGraphLocation(url);
    const graph = projectGraph(state.collapsed);
    assert.deepEqual(graph.nodes, new Set([...moduleIds, ...concepts.keys()]));
    assert.deepEqual(graph.edges.filter(edge => edge.kind === "relation").map(({source, phrase, target}) => [source, phrase, target]),
      relationships.map(([from, phrase, to]) => [from, phrase, to]));
    for (const [id, record] of concepts) {
      assert.ok(graph.edges.some(edge => edge.kind === "member" && edge.source === moduleNode(record.module.id) && edge.target === id), id);
    }
    for (const id of moduleIds) assert.ok(graph.edges.some(edge => edge.kind === "pair" && (edge.source === id || edge.target === id)));
  }
  assert.equal(readGraphLocation("?concept=unknown").missing, true);
  assert.equal(modules[0].id, "directory");
  const baseRecords = findConcepts("directory", "");
  assert.deepEqual(baseBranches.flatMap(([entry, children]) => [entry, ...children]).sort(), baseRecords.map(c => c.id).sort());
  const navigation = JSON.parse(readFileSync(new URL("../../documentation/base/navigation.json", import.meta.url), "utf8"));
  for (const { applicationRoute } of navigation.navigation.filter(item => item.applicationRoute.startsWith("/directory/"))) {
    assert.ok(baseRecords.some(record => record.guide === applicationRoute + "/"), applicationRoute);
  }
});

test("records stay inside non-overlapping owning modules with Operating company first in Base", () => {
  const graph = projectGraph();
  for (const narrow of [false, true]) {
    const { positions, frames } = layoutGraph(graph, narrow);
    assert.equal(positions.size, graph.nodes.size);
    assert.deepEqual(positions.get(baseNode), {x: 0, y: 0});
    const first = positions.get("operating-company");
    for (const record of findConcepts("directory", "")) assert.ok(positions.get(record.id).y >= first.y);
    for (const [i, frame] of frames.entries()) {
      for (const other of frames.slice(i + 1)) assert.ok(frame.x + frame.width <= other.x || other.x + other.width <= frame.x ||
        frame.y + frame.height <= other.y || other.y + other.height <= frame.y);
    }
    for (const [id, p] of positions) {
      const frame = frames.find(f => f.id === (moduleIds.has(id) ? id : moduleNode(concepts.get(id).module.id)));
      const width = moduleIds.has(id) ? moduleWidth : nodeWidth, height = moduleIds.has(id) ? moduleHeight : nodeHeight;
      assert.ok(p.x >= frame.x && p.y >= frame.y && p.x + width <= frame.x + frame.width && p.y + height <= frame.y + frame.height, id);
    }
  }
});

test("folding is explicit, focusing reopens the owner and deep links preserve other folds", () => {
  const initial = readGraphLocation("");
  const folded = toggleModule(initial, baseNode);
  const foldedGraph = projectGraph(folded.collapsed);
  assert.ok(foldedGraph.nodes.has(baseNode) && !foldedGraph.nodes.has("operating-company"));
  for (const edge of foldedGraph.edges) assert.ok(foldedGraph.nodes.has(edge.source) && foldedGraph.nodes.has(edge.target));
  const both = toggleModule(folded, moduleNode("crm"));
  const focused = focusNode(both, "operating-company");
  assert.deepEqual(focused.collapsed, [moduleNode("crm")]);
  assert.deepEqual(readGraphLocation(graphQuery(focused)), { ...focused, missing: false });
  assert.deepEqual(readGraphLocation(graphQuery(initial)), initial);
  assert.equal(projectGraph(focusNode(initial, "invoice").collapsed).nodes.size, moduleIds.size + concepts.size);
});

test("company searches support the names people use in the ERP", () => {
  const companyIds = findConcepts("", "companies").map(c => c.id);
  for (const id of ["organization", "company", "operating-company", "parent-company"]) assert.ok(companyIds.includes(id), id);
  const previousLink = readGraphLocation("?concept=organization&open=organization");
  assert.equal(concepts.get(previousLink.selected)?.name, "Business entity");
  assert.equal(findConcepts("", "business entities")[0].id, previousLink.selected);
  assert.equal(findConcepts("", "operating companies")[0].id, "operating-company");
  assert.equal(findConcepts("", "CRM companies")[0].id, "company");
  assert.deepEqual(findConcepts("", "employee"), findConcepts("", "employees"));
});
