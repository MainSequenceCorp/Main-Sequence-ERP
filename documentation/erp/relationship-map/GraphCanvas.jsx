import React, { useEffect, useId, useLayoutEffect, useMemo, useRef, useState } from "react";
import { Background, BaseEdge, EdgeLabelRenderer, Handle, MarkerType, Position, ReactFlow } from "@xyflow/react";
import "@xyflow/react/dist/style.css";
import { baseNode, describeEdge, layoutGraph, moduleHeight, moduleIds, moduleWidth, nodeHeight, nodeInfo, nodeWidth } from "./graph.mjs";
import styles from "./map.module.css";

const sides = Object.values(Position);

function MapNode({ id, data }) {
  return <>
    {sides.map(side => <React.Fragment key={side}>
      <Handle id={"in-" + side} type="target" position={side} isConnectable={false} />
      <Handle id={"out-" + side} type="source" position={side} isConnectable={false} />
    </React.Fragment>)}
    <div className={moduleIds.has(id) ? styles.moduleHeader : styles.record} data-active={data.active} data-neighbor={data.neighbor}>
      <button type="button" className={styles.mapNode} aria-label={`Explore ${data.name}`} aria-pressed={data.active}
        aria-describedby={data.tipId}
        onFocus={event => {
          if (event.currentTarget.matches(":focus-visible")) data.focusHint(id, event.currentTarget);
        }}
        onBlur={data.clearHint} onClick={() => data.focus(id)}>
        <strong>{id === baseNode ? "ERP Base" : data.name}</strong>
        {data.count != null && <small>{id === baseNode ? "Business Directory · " : ""}{data.count} concepts</small>}
      </button>
      {moduleIds.has(id) && <button type="button" className={styles.fold} aria-expanded={!data.folded}
        aria-label={`${data.folded ? "Expand" : "Collapse"} ${data.name}`} onClick={() => data.fold(id)}>
        {data.folded ? "+" : "−"}
      </button>}
    </div>
  </>;
}

function MapEdge({ id, sourceX: x, sourceY: y, targetX: tx, targetY: ty, markerEnd, data, style }) {
  const dx = tx - x, dy = ty - y;
  const length = Math.hypot(dx, dy) || 1;
  const bend = data.bend;
  const cx = (x + tx) / 2 - dy / length * bend, cy = (y + ty) / 2 + dx / length * bend;
  const t = data.labelPosition;
  const axis = (start, control, end) => (1-t)**2 * start + 2*(1-t)*t*control + t**2*end;
  const path = data.loop ? `M ${x},${y} C ${x+85},${y-90} ${tx+65},${ty-85} ${tx},${ty}` :
    `M ${x},${y} Q ${cx},${cy} ${tx},${ty}`;
  const labelX = data.loop ? x + 12 : axis(x, cx, tx);
  const labelY = data.loop ? y - 72 : axis(y, cy, ty);
  return <>
    <BaseEdge id={id} path={path} markerEnd={markerEnd} style={style} interactionWidth={18}
      label={data.foreground ? undefined : data.label} labelX={labelX} labelY={labelY} labelBgPadding={[5, 3]}
      labelBgBorderRadius={4} labelStyle={{ fill: "var(--ifm-font-color-base)", fontSize: 14 }}
      labelBgStyle={{ fill: "var(--ifm-background-color)" }} />
    {data.foreground && data.label && <EdgeLabelRenderer>
      <span className={styles.foregroundLabel} style={{ transform: `translate(-50%, -50%) translate(${labelX}px, ${labelY}px)` }}>
        {data.label}
      </span>
    </EdgeLabelRenderer>}
  </>;
}

function ModuleFrame() { return <div className={styles.moduleFrame} />; }
const nodeTypes = { concept: MapNode, frame: ModuleFrame };
const accents = ["#3177ac", "#985485", "#51804c", "#b26732", "#715fa9", "#377d78"];
const edgeTypes = { connection: MapEdge };
const fitOptions = { padding: 0.1, maxZoom: 1.15 };


function graphEdges(graph, positions, selected, hovered, onMapEdge) {
  const parallel = new Map();
  for (const edge of graph.edges) {
    const key = [edge.source, edge.target].sort().join("/");
    if (!parallel.has(key)) parallel.set(key, []);
    parallel.get(key).push(edge.id);
  }
  return graph.edges.map(edge => {
    const from = positions.get(edge.source), to = positions.get(edge.target);
    const dx = to.x - from.x, dy = to.y - from.y;
    const horizontal = Math.abs(dx) >= Math.abs(dy);
    const side = horizontal ? (dx >= 0 ? "right" : "left") : (dy >= 0 ? "bottom" : "top");
    const opposite = { left: "right", right: "left", top: "bottom", bottom: "top" };
    const focus = hovered ?? selected;
    const adjacent = edge.source === focus || edge.target === focus;
    const highlighted = adjacent || onMapEdge === edge.id;
    const isPair = edge.kind === "pair";
    const siblings = parallel.get([edge.source, edge.target].sort().join("/"));
    const lane = siblings.indexOf(edge.id) - (siblings.length - 1) / 2;
    const description = isPair ? edge.examples.map(describeEdge).join(". ") : describeEdge(edge);
    const color = highlighted ? "var(--ifm-color-primary)" : "var(--ifm-color-emphasis-600)";
    const alignedBend = !dx || !dy ? Math.min(115, Math.hypot(dx, dy) / 4) : 12;
    return {
      id: edge.id, type: "connection", source: edge.source, target: edge.target,
      sourceHandle: "out-" + side, targetHandle: "in-" + (edge.source === edge.target ? "top" : opposite[side]),
      markerEnd: isPair ? undefined : { type: MarkerType.ArrowClosed, color, width: 14, height: 14 },
      ariaLabel: isPair ? `Connections between ${nodeInfo(edge.source).name} and ${nodeInfo(edge.target).name}` : description,
      zIndex: highlighted ? 2 : 0,
      style: { stroke: color, strokeWidth: highlighted ? 2.5 : 1.5,
        opacity: highlighted ? 1 : focus ? 0.10 : edge.kind === "member" ? 0.16 : isPair ? 0.28 : 0.32,
        strokeDasharray: edge.kind === "member" ? "4 3" : undefined },
      data: { loop: edge.source === edge.target,
        foreground: edge.id === onMapEdge || edge.source === hovered || edge.target === hovered,
        hint: isPair ? describeEdge(edge.examples[0]) : description,
        labelPosition: selected === edge.source ? 0.61 : selected === edge.target ? 0.39 : 0.5,
        bend: lane * 76 * (edge.source < edge.target ? 1 : -1) + alignedBend,
        label: edge.kind === "relation" && highlighted ? edge.phrase : undefined },
    };
  });
}

export default function GraphCanvas({ graph, collapsed, selected, focus, fold, inspectEdge, resetCount, showAll }) {
  const frame = useRef(null);
  const surface = useRef(null);
  const [size, setSize] = useState({ width: 0, height: 0 });
  const narrow = size.width > 0 && size.width < 620;
  const [flow, setFlow] = useState(null);
  const [magnified, setMagnified] = useState(false);
  const [hint, setHint] = useState(null);
  const tipId = useId();
  const tip = useRef(null);
  const pointer = useRef({ x: 0, y: 0 });
  const hovered = hint?.kind === "node" ? hint.id : null;
  const hoverEdge = hint?.kind === "edge" ? hint.id : null;
  function positionTip() {
    if (!tip.current) return;
    const rect = frame.current.getBoundingClientRect();
    const { offsetWidth: width, offsetHeight: height } = tip.current;
    function coordinate(cursor, start, space, size) {
      const local = cursor - start;
      const near = local + size + 18 <= space ? local + 12 : local - size - 12;
      return Math.max(6, Math.min(near, space - size - 6));
    }
    tip.current.style.left = coordinate(pointer.current.x, rect.left, rect.width, width) + "px";
    tip.current.style.top = coordinate(pointer.current.y, rect.top, rect.height, height) + "px";
  }
  function showHint(event, kind, id) {
    if (event.nativeEvent.sourceCapabilities?.firesTouchEvents) return;
    pointer.current = { x: event.clientX, y: event.clientY };
    setHint({ kind, id });
  }
  function focusHint(id, element) {
    const { left, bottom, width } = element.getBoundingClientRect();
    pointer.current = { x: left + width / 2, y: bottom };
    setHint({ kind: "node", id });
  }
  useLayoutEffect(positionTip, [hint]);
  useEffect(() => {
    if (!hint) return;
    function dismiss(event) { if (event.key === "Escape") setHint(null); }
    window.addEventListener("keydown", dismiss);
    return () => window.removeEventListener("keydown", dismiss);
  }, [hint]);
  const { positions, frames } = useMemo(() => layoutGraph(graph, narrow), [graph, narrow]);
  useLayoutEffect(() => {
    const observer = new ResizeObserver(([entry]) => {
      const { width, height } = entry.contentRect;
      setSize({ width, height });
    });
    observer.observe(surface.current);
    return () => observer.disconnect();
  }, []);
  const neighbors = new Set(selected ? nodeInfo(selected).connections?.map(edge => edge.target) : []);
  const nodes = frames.map(({ id, x, y, width, height }, index) => ({
    id: "frame:" + id, type: "frame", position: { x, y }, width, height, measured: { width, height },
    zIndex: -2, ariaHidden: true, data: {},
    style: { "--module-accent": accents[index % accents.length], pointerEvents: "none" },
  }));
  const moduleColors = new Map(frames.map(({ id }, i) => [id, accents[i % accents.length]]));
  for (const id of graph.nodes) {
    const info = nodeInfo(id);
    const isModule = moduleIds.has(id);
    const size = isModule ? { width: moduleWidth, height: moduleHeight } : { width: nodeWidth, height: nodeHeight };
    nodes.push({ id, type: "concept", position: positions.get(id), ...size, measured: size,
      style: { "--module-accent": moduleColors.get("module:" + info.module.id) },
      zIndex: id === hovered ? 5 : id === selected ? 4 : 3,
      data: { name: info.name, count: info.members?.length, active: id === selected, neighbor: neighbors.has(id),
        folded: collapsed.includes(id), fold, focus, focusHint, clearHint: () => setHint(null),
        tipId: hovered === id ? tipId : undefined } });
  }
  const edges = graphEdges(graph, positions, selected, hovered, hoverEdge);
  const hintNode = hovered && graph.nodes.has(hovered) ? nodeInfo(hovered) : null;
  const hintText = hintNode ? hintNode.meaning ?? hintNode.preview : edges.find(edge => edge.id === hoverEdge)?.data.hint;

  useEffect(() => {
    if (!flow) return;
    if (!selected) {
      void flow.fitView({ nodes: frames.map(({ id }) => ({ id: "frame:" + id })), padding: 0.045, maxZoom: 1 });
    } else if (moduleIds.has(selected)) {
      void flow.fitView({ nodes: [{ id: "frame:" + selected }], padding: 0.1, maxZoom: 1.35 });
    } else {
      const { x, y } = positions.get(selected);
      void flow.setCenter(x + nodeWidth / 2, y + nodeHeight / 2, { zoom: narrow ? 1 : 1.25 });
    }
  }, [flow, selected, positions, frames, resetCount, narrow, size]);

  const mobileOverview = narrow && !selected;
  const mapWidth = Math.max(...frames.map(f => f.x + f.width));
  const overviewHeight = mobileOverview ? Math.ceil(size.width * Math.max(...frames.map(f => f.y + f.height)) / mapWidth) + 48 : undefined;
  return <div ref={frame} className={styles.canvas} aria-label="Expandable ERP graph"
    style={{ height: overviewHeight }} data-mobile-overview={mobileOverview && !magnified}
    onPointerMove={event => {
      pointer.current = { x: event.clientX, y: event.clientY };
      positionTip();
    }} onPointerLeave={() => setHint(null)} onPointerDownCapture={() => setHint(null)}>
    <div ref={surface} className={styles.flowSurface}>
    <ReactFlow nodes={nodes} edges={edges} nodeTypes={nodeTypes} edgeTypes={edgeTypes} onInit={setFlow}
      fitView fitViewOptions={fitOptions} minZoom={0.06} maxZoom={2.4}
      panOnDrag={!mobileOverview || magnified}
      nodesDraggable={false} nodesConnectable={false} nodesFocusable={false} elementsSelectable={false}
      edgesFocusable={false} deleteKeyCode={null} zoomOnDoubleClick={false} preventScrolling={false}
      onNodeMouseEnter={(event, node) => { if (node.type !== "frame") showHint(event, "node", node.id); }} onNodeMouseLeave={() => setHint(null)}
      onEdgeMouseEnter={(event, edge) => showHint(event, "edge", edge.id)} onEdgeMouseLeave={() => setHint(null)}
      onMoveStart={() => setHint(null)}
      onMoveEnd={(_, view) => setMagnified(view.zoom > size.width / mapWidth * 1.05)}
      onEdgeClick={(_, edge) => {
        const connection = graph.edges.find(e => e.id === edge.id);
        if (connection) inspectEdge(connection);
      }}>
      <Background gap={20} size={1} color="var(--ifm-color-emphasis-300)" />
    </ReactFlow>
    </div>
    <div className={styles.zoomControls} aria-label="Graph controls">
      <button type="button" aria-label="Zoom in" onClick={() => flow?.zoomIn()}>+</button>
      <button type="button" aria-label="Zoom out" onClick={() => flow?.zoomOut()}>−</button>
      <button type="button" onClick={showAll}>Fit full graph</button>
    </div>
    {hintText && <div ref={tip} id={tipId} role="tooltip" className={styles.hoverTip}>
      {hintNode && <strong>{hintNode.name}</strong>}{hintText}
    </div>}
  </div>;
}
