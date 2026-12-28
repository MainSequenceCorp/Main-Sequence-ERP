import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import test from "node:test";
import {
  createTutorialPathResolver, findDeclaredGuideAnchors, listGuidePathAnchors, listGuideTexts,
  listTutorialPaths, tutorialWordingProblems,
} from "@dev-mainsequence/command-center-sdk/guide";
import { tours, availableTours, translate } from "../../src/app/tutorials/catalog.ts";
import { routeModule } from "../../src/app/erp-settings-api.ts";

const paths = listTutorialPaths(tours);

test("each section and both connectors have a distinct walkthrough and a published guide", () => {
  const menu = JSON.parse(readFileSync("documentation/erp/navigation.json", "utf8"));
  assert.deepEqual(tours.map(tour => translate(tour.titleKey)),
    [...menu.modules.items.map((item: {label: string}) => item.label), "Banking", "Google Workspace"]);
  const slugs = new Set(readdirSync("docs", { recursive: true }).filter(file => /\.mdx?$/.test(file))
    .map(file => "/docs" + readFileSync("docs/" + file, "utf8").match(/^slug:\s*(\S+)/m)?.[1]));
  const resolve = createTutorialPathResolver(tours);
  assert.equal(routeModule("/tutorials"), null);
  assert.equal(new Set(tours.map(tour => tour.key)).size, tours.length);
  for (const { key, guide, steps: [step] } of tours) {
    assert.match(key, /^[a-z][a-z0-9_]{0,63}$/);
    assert.ok(slugs.has(guide), guide);
    assert.equal(resolve(key), step.path);
    assert.ok(step.path.elements.length >= 2 && step.path.marksDoneAtEnd);
    assert.ok(step.path.elements.every(item => item.next && item.route?.startsWith("/")));
  }
});

test("walkthroughs point at declared ERP anchors and have concise, distinct English instructions", () => {
  const anchors = new Set(readdirSync("src", { recursive: true })
    .filter(file => file.endsWith(".tsx") && !file.includes("tutorials/"))
    .flatMap(file => findDeclaredGuideAnchors(readFileSync("src/" + file, "utf8"))));
  assert.deepEqual(listGuidePathAnchors(paths).filter(name => !anchors.has(name)), []);
  const texts = listGuideTexts(paths);
  assert.equal(new Set(texts.map(item => item.noteKey)).size, texts.length);
  const explanations = Object.fromEntries(texts.map(({ noteKey, explanationKey }) => {
    const title = translate(explanationKey + ".title");
    const body = translate(explanationKey + ".body");
    assert.ok(translate(noteKey) && title && body);
    return [explanationKey, { title, body }];
  }));
  const steps = Object.fromEntries(tours.map(({ key, steps: [{ copy }] }) => {
    assert.ok(translate(copy.titleKey) && translate(copy.valueKey));
    return [key, { value: translate(copy.valueKey), unlocks: copy.unlockKeys.map(translate) }];
  }));
  assert.deepEqual(tutorialWordingProblems({ steps, explanations }), []);
});

test("no hidden module destinations are visited from a connector walkthrough", () => {
  const restricted = availableTours(new Set(["/user-preferences", "/connectors"]));
  assert.deepEqual(restricted.map(item => item.key), ["settings", "banking", "google_workspace"]);
  for (const tour of restricted.slice(1)) assert.deepEqual(
    tour.steps[0].path.elements.map(element => element.route), ["/connectors", "/connectors"]);
  assert.deepEqual(availableTours(new Set()), []);
});

test("Google Contacts and Gmail correspondents lead to their own ERP destinations", () => {
  const google = tours.find(tour => tour.key === "google_workspace")!;
  const routes = google.steps[0].path.elements.map(item => item.route);
  assert.deepEqual(routes.slice(2), ["/directory/people", "/contacts", "/emails", "/finance/invoices"]);
  const directoryOnly = availableTours(new Set(["/connectors", "/directory/people"]));
  assert.deepEqual(directoryOnly.find(tour => tour.key === google.key)?.steps[0].path.elements.map(item => item.route),
    ["/connectors", "/connectors", "/directory/people"]);
});
