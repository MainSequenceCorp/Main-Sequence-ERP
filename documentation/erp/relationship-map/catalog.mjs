import directory from "../../base/relationships.mjs";
import settings from "../../base/settings-relationships.mjs";
import catalog from "../../catalog/relationships.mjs";
import collaboration from "../../collaboration/relationships.mjs";
import commerce from "../../commerce/relationships.mjs";
import crm from "../../crm/relationships.mjs";
import finance from "../../finance/relationships.mjs";
import inventory from "../../inventory/relationships.mjs";
import manufacturing from "../../manufacturing/relationships.mjs";
import marketing from "../../marketing/relationships.mjs";
import people from "../../people/relationships.mjs";
import projects from "../../projects/relationships.mjs";
import purchasing from "../../purchasing/relationships.mjs";
import reporting from "../../reporting/relationships.mjs";
import sales from "../../sales/relationships.mjs";
import navigation from "../navigation.json" with { type: "json" };

const catalogs = { directory, settings, catalog, collaboration, commerce, crm, finance, inventory,
  manufacturing, marketing, people, projects, purchasing, reporting, sales };

export const modules = [
  { id: "directory", label: "ERP Base · Business Directory" },
  ...navigation.modules.items.filter(({ id }) => id !== "directory").map(({ id, label }) => ({ id, label })),
];
export const concepts = new Map();
export const relationships = [];

for (const module of modules) {
  for (const [id, name, meaning, guide] of catalogs[module.id].concepts) {
    if (concepts.has(id)) throw new Error(`Duplicate ERP concept: ${id}`);
    concepts.set(id, { id, name, meaning, guide, module, connections: [] });
  }
  relationships.push(...catalogs[module.id].relationships);
}

// Each edge is authored once. A reader starting at either end gets a phrase
// that reads from their selected concept toward its neighbor.
for (const [from, forward, to, reverse] of relationships) {
  const source = concepts.get(from);
  const target = concepts.get(to);
  if (!source || !target) throw new Error(`Unknown concept on ERP relationship: ${from} → ${to}`);
  source.connections.push({ phrase: forward, target: to });
  target.connections.push({ phrase: reverse, target: from });
}

function searchWords(value) {
  return (value.toLowerCase().match(/[a-z0-9]+/g) ?? []).map(word => {
    if (word === "people") return "person";
    if (word.endsWith("ies")) return word.slice(0, -3) + "y";
    if (/(ches|shes|sses|xes|statuses)$/.test(word)) return word.slice(0, -2);
    if (word.length > 3 && word.endsWith("s") && !/(ss|us|is)$/.test(word)) return word.slice(0, -1);
    return word;
  });
}

const searchIndex = Array.from(concepts.values(), concept => ({
  concept,
  name: searchWords(concept.name).join(" "),
  context: searchWords([concept.meaning, concept.module.label, concept.guide].join(" ")).join(" "),
}));

export function findConcepts(moduleId, query) {
  const words = searchWords(query);
  const matches = [];
  for (const { concept, name, context } of searchIndex) {
    if (moduleId && concept.module.id !== moduleId) continue;
    if (!words.every(word => name.includes(word) || context.includes(word))) continue;
    const rank = name === words.join(" ") ? 0 : words.every(word => name.includes(word)) ? 1 : 2;
    matches.push({ concept, rank });
  }
  return matches.sort((a, b) => a.rank - b.rank || a.concept.name.localeCompare(b.concept.name, "en"))
    .map(match => match.concept);
}
