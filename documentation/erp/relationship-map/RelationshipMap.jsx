import React, { useMemo, useRef, useState } from "react";
import Link from "@docusaurus/Link";
import useIsBrowser from "@docusaurus/useIsBrowser";
import { useHistory, useLocation } from "@docusaurus/router";
import { concepts, findConcepts, modules, relationships } from "./catalog.mjs";
import { baseNode, describeEdge, focusNode, graphQuery, moduleConnections, moduleNode, nodeInfo, projectGraph, readGraphLocation, toggleModule } from "./graph.mjs";
import GraphCanvas from "./GraphCanvas";
import styles from "./map.module.css";

export default function RelationshipMap() {
  const history = useHistory();
  const location = useLocation();
  const isBrowser = useIsBrowser();
  const search = isBrowser ? location.search : "";
  const state = useMemo(() => readGraphLocation(search), [search]);
  const graph = useMemo(() => projectGraph(state.collapsed), [state]);
  const [query, setQuery] = useState("");
  const [browseAll, setBrowseAll] = useState(false);
  const [resetCount, setResetCount] = useState(0);
  const [inspected, setInspected] = useState(null);
  const inspector = useRef(null);
  const diagram = useRef(null);
  const connection = inspected?.search === search && graph.edges.find(e => e.id === inspected.id);
  const selected = state.selected && nodeInfo(state.selected);
  const showResults = Boolean(query.trim()) || browseAll;
  const results = showResults ? findConcepts("", query) : [];

  function navigate(next) {
    setQuery("");
    setBrowseAll(false);
    setInspected(null);
    const url = graphQuery(next);
    if (url !== location.search) history.push(location.pathname + url);
    else setResetCount(n => n + 1);
  }
  function reveal(id) {
    navigate(focusNode(state, id));
    requestAnimationFrame(() => diagram.current?.scrollIntoView({ block: "start" }));
  }
  function showAll() {
    navigate({ collapsed: [], selected: null });
    requestAnimationFrame(() => diagram.current?.scrollIntoView({ block: "start" }));
  }
  function inspectEdge(edge) {
    setInspected({ id: edge.id, search });
    requestAnimationFrame(() => inspector.current?.focus({ preventScroll: false }));
  }

  return <div className={styles.explorer}>
    <div className={styles.toolbar}>
      <label>Find a concept
        <input type="search" value={query} placeholder="e.g. companies or invoices" onChange={event => setQuery(event.target.value)} />
      </label>
      <button type="button" aria-controls="map-concepts" aria-expanded={showResults}
        onClick={() => { setQuery(""); setBrowseAll(!showResults); }}>
        {showResults ? "Close results" : "Browse all concepts"}
      </button>

    </div>
    {showResults && <section id="map-concepts" className={styles.results} aria-label="Search results">
      <p role="status">{query.trim() ? (results.length ? `${results.length} matching concept${results.length === 1 ? "" : "s"}` : "No matching concepts") :
        `All ${results.length} concepts`}</p>
      <ul>{results.map(c => <li key={c.id}><button onClick={() => reveal(c.id)}>
        {c.name}<small>{c.module.label}</small></button></li>)}</ul>
    </section>}
    {state.missing && <p role="status">This link points to an unavailable concept. Choose a module to explore.</p>}
    <nav aria-label="Modules on the map" className={styles.moduleIndex}>
      <button type="button" onClick={showAll} aria-pressed={!state.selected && !state.collapsed.length}>All modules</button>
      {modules.map(module => <button type="button" key={module.id} onClick={() => reveal(moduleNode(module.id))}
        aria-pressed={selected?.module.id === module.id}>{moduleNode(module.id) === baseNode ? "ERP Base" : module.label}</button>)}
    </nav>
    <div ref={diagram} className={styles.diagram}>
      <div className={styles.mapHeader}>
        <strong>{selected?.name ?? "Full ERP graph"}</strong>
        <span>{modules.length} modules · {state.collapsed.length ? `${graph.nodes.size - modules.length} of ` : ""}{concepts.size} concepts · {state.collapsed.length ? `${graph.edges.filter(e => e.kind === "relation").length} of ` : ""}{relationships.length} business relationships</span>
        {(state.selected || state.collapsed.length > 0) && <button type="button" onClick={showAll}>Show full graph</button>}
      </div>
      {isBrowser ? <GraphCanvas graph={graph} collapsed={state.collapsed} selected={state.selected} focus={reveal}
        fold={id => navigate(toggleModule(state, id))} inspectEdge={inspectEdge} resetCount={resetCount} showAll={showAll} /> :
        <div className={styles.canvas}><p role="status">Loading the ERP graph…</p></div>}
    </div>
    <section className={styles.legend} aria-label="Map legend">
      <strong>How to read the lines</strong>
      <ul>
        <li><span aria-hidden="true" className={styles.dashedArrow} /><span><b>Dashed arrow</b> A module contains this type of record.</span></li>
        <li><span aria-hidden="true" className={styles.solidArrow} /><span><b>Solid arrow</b> Read from the first record to the second, for example “Employee works for an Operating company.”</span></li>
        <li><span aria-hidden="true" className={styles.solidLine} /><span><b>Solid line</b> Two modules have related records. Select the line to see how they connect.</span></li>
      </ul>
    </section>

    {connection ? <section className={styles.inspector} aria-label="Selected connection">
      <h2 tabIndex={-1} ref={inspector}>{nodeInfo(connection.source).name} and {nodeInfo(connection.target).name}</h2>
      <ul>{(connection.examples ?? [connection]).map(e => <li key={e.id}><button onClick={() => reveal(e.source)}>{nodeInfo(e.source).name}</button>
        {" "}{e.phrase}{" "}<button onClick={() => reveal(e.target)}>{nodeInfo(e.target).name}</button>.</li>)}</ul>
    </section> : selected && <section className={styles.inspector} aria-label="Selected node">
      <h2>{selected.name}</h2>
      {selected.meaning && <p>{selected.meaning} <Link to={`/docs${selected.guide}`}>Read the guide</Link></p>}
      {selected.members ? <>
        <ul className={styles.chips} aria-label={`Concepts in ${selected.name}`}>
          {selected.members.map(id => <li key={id}><button onClick={() => reveal(id)}>{nodeInfo(id).name}</button></li>)}
        </ul>
        {selected.related.length > 0 && <>
          <h3>Connected records from other modules</h3>
          <ul className={styles.relatedList}>
            {selected.related.map(({ id, edges }) => <li key={id}>
              <button onClick={() => reveal(id)}>{nodeInfo(id).name}</button> <small>{nodeInfo(id).module.label}</small>
              <ul>{edges.map(edge => <li key={edge.id}>{describeEdge(edge)}.</li>)}</ul>
            </li>)}
          </ul>
        </>}
      </> : <div><h3>How {selected.name.toLowerCase()} connects</h3><ul>
        {selected.connections.map(({ phrase, target }) => <li key={phrase + ":" + target}>
          {selected.name} {phrase} <button onClick={() => reveal(target)}>{concepts.get(target).name}</button>.
        </li>)}
      </ul></div>}
    </section>}

    <details className={styles.index}><summary>Connections between modules</summary>
      <ul>{moduleConnections.map(e => <li key={e.id}>
        <button onClick={() => inspectEdge(e)}>{nodeInfo(e.source).name} and {nodeInfo(e.target).name}</button>
        <small>{describeEdge(e.examples[0])}</small>
      </li>)}</ul>
    </details>
  </div>;
}
