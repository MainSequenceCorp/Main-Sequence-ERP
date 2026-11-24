import { concepts, modules, relationships } from "./catalog.mjs";

import { baseBranches } from "../../base/relationships.mjs";

export const moduleNode = id => "module:" + id;
export const baseNode = moduleNode("directory");
export const moduleIds = new Set(modules.map(module => moduleNode(module.id)));
const validNode = id => concepts.has(id) || moduleIds.has(id);

const members = new Map(modules.map(module => [
  moduleNode(module.id), Array.from(concepts.values()).filter(c => c.module.id === module.id).map(c => c.id),
]));
// Lead with the shared Base entry records, including operating companies.
members.set(baseNode, Array.from(new Set([...baseBranches.map(([id]) => id), ...members.get(baseNode)])));
const previews = new Map(Array.from(members, ([id, records]) => [id, records.slice()
  .sort((a, b) => concepts.get(b).connections.length - concepts.get(a).connections.length)
  .slice(0, 3).map(key => concepts.get(key).name).join(" · ")]));
const businessEdges = [];
// Keep the same concept when another module uses it. Its business edges explain
// why it appears there, while its membership edge stays with its owning module.
const relatedRecords = new Map(modules.map(m => [moduleNode(m.id), new Map()]));
const modulePairs = new Map();
relationships.forEach(([source, phrase, target], i) => {
  const edge = { id: "relation:" + i, kind: "relation", source, target, phrase };
  businessEdges.push(edge);
  const pair = [concepts.get(source).module.id, concepts.get(target).module.id].sort();
  if (pair[0] === pair[1]) return;
  for (const [own, other] of [[source, target], [target, source]]) {
    const records = relatedRecords.get(moduleNode(concepts.get(own).module.id));
    if (!records.has(other)) records.set(other, { id: other, anchor: own, edges: [] });
    records.get(other).edges.push(edge);
  }
  const key = "pair:" + pair.join(":");
  if (!modulePairs.has(key)) modulePairs.set(key, {
    id: key, kind: "pair", source: moduleNode(pair[0]), target: moduleNode(pair[1]), examples: [],
  });
  modulePairs.get(key).examples.push(edge);
});
const related = new Map(Array.from(relatedRecords, ([id, records]) => [
  id, Array.from(records.values()).sort((a, b) => b.edges.length - a.edges.length ||
    concepts.get(a.id).name.localeCompare(concepts.get(b.id).name, "en")),
]));
export const moduleConnections = Array.from(modulePairs.values());
export function nodeInfo(id) {
  if (concepts.has(id)) return concepts.get(id);
  const module = modules.find(m => moduleNode(m.id) === id);
  return { name: module.label, members: members.get(id), related: related.get(id), preview: previews.get(id), module };
}

export function describeEdge(edge) {
  return [nodeInfo(edge.source).name, edge.phrase, nodeInfo(edge.target).name].join(" ");
}

// A fresh map contains every module, concept and authored relationship.
// Only an explicit module fold removes that module's records from the canvas.
export function projectGraph(collapsed = []) {
  const folded = new Set(collapsed);
  const nodes = new Set(moduleIds);
  const edges = [...moduleConnections];
  for (const id of moduleIds) {
    if (folded.has(id)) continue;
    for (const child of members.get(id)) {
      nodes.add(child);
      edges.push({ id: "member:" + child, kind: "member", source: id, target: child, phrase: "includes" });
    }
  }
  for (const edge of businessEdges) {
    if (nodes.has(edge.source) && nodes.has(edge.target)) edges.push(edge);
  }
  return { nodes, edges };
}

export function readGraphLocation(search) {
  const params = new URLSearchParams(search);
  const requested = params.get("concept") || (params.get("module") && moduleNode(params.get("module")));
  const selected = validNode(requested) ? requested : null;
  const collapsed = new Set((params.get("fold") ?? "").split(",").filter(id => moduleIds.has(id)));
  if (concepts.has(selected)) collapsed.delete(moduleNode(concepts.get(selected).module.id));
  // Earlier share links used 'open' to list visible branches. Their selection
  // still leads to the same record, within the complete map.
  return { collapsed: [...collapsed], selected, missing: Boolean(requested && !selected) };
}

export function graphQuery({ collapsed, selected }) {
  const params = new URLSearchParams();
  if (moduleIds.has(selected)) params.set("module", nodeInfo(selected).module.id);
  else if (selected) params.set("concept", selected);
  if (collapsed.length) params.set("fold", collapsed.join(","));
  return params.size ? "?" + params : "";
}

export function focusNode(state, id) {
  const owner = moduleIds.has(id) ? id : moduleNode(concepts.get(id).module.id);
  return { selected: id, collapsed: state.collapsed.filter(module => module !== owner) };
}

export function toggleModule(state, id) {
  const collapsed = new Set(state.collapsed);
  if (collapsed.has(id)) collapsed.delete(id);
  else collapsed.add(id);
  return { selected: id, collapsed: [...collapsed] };
}

export const nodeWidth = 156;
export const nodeHeight = 40;
export const moduleWidth = nodeWidth * 2 + 68;
export const moduleHeight = 60;

// Pack whole modules into columns. Base starts at the top left, and a record
// keeps the same position when the reader focuses it or follows a relationship.
export function layoutGraph(graph, narrow) {
  const columns = narrow ? 2 : 4;
  const bottoms = Array(columns).fill(0);
  const positions = new Map();
  const frames = [];
  for (const id of moduleIds) {
    const col = bottoms.indexOf(Math.min(...bottoms));
    const x = col * (moduleWidth + 54);
    const y = bottoms[col];
    const records = members.get(id).filter(key => graph.nodes.has(key));
    positions.set(id, { x, y });
    records.forEach((key, i) => {
      positions.set(key, { x: x + 18 + (i % 2) * (nodeWidth + 32),
        y: y + moduleHeight + 16 + Math.floor(i / 2) * (nodeHeight + 12) });
    });
    const height = records.length ? moduleHeight + 20 + Math.ceil(records.length / 2) * (nodeHeight + 12) : moduleHeight;
    frames.push({ id, x, y, width: moduleWidth, height });
    bottoms[col] = y + height + 56;
  }
  return { positions, frames };
}
