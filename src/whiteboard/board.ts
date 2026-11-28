/**
 * The board model: every Diagram on the Whiteboard, by id, in the order they
 * first appeared. The dispatcher's `draw` route writes here; the Whiteboard
 * component lays the board out and draws it whenever it changes.
 *
 * Merge rule for a `draw` with a known id: nodes and edges with new ids are
 * added; ones with a known id are replaced by the new description (label,
 * kind, colour, emphasis, endpoints, style). Nothing is ever removed. The
 * Diagram's author follows the latest `draw`.
 *
 * Gaps (#12) attach with `locate`, which gives a node's or edge's place on
 * the board after the latest layout.
 */
import type { Diagram, DiagramEdge, DiagramNode } from "@/contract";
import {
  layoutDiagram,
  stackDiagrams,
  type LayoutState,
  type Measure,
  type PlacedDiagram,
  type PlacedEdge,
  type PlacedNode,
} from "./layout";

type Entry = LayoutState & {
  /** Laid out since the last change? */
  placed: PlacedDiagram | null;
};

export type Location =
  | { kind: "node"; diagramId: string; node: PlacedNode }
  | { kind: "edge"; diagramId: string; edge: PlacedEdge; midpoint: { x: number; y: number } };

const TAG = "[whiteboard]";

let entries = new Map<string, Entry>();
let laidOut: PlacedDiagram[] = [];
let version = 0;
const listeners = new Set<() => void>();

function changed() {
  version += 1;
  for (const listener of listeners) listener();
}

/** Upsert by id, keeping first-seen order. */
function upsert<T extends { id: string }>(list: T[], items: T[]): T[] {
  const byId = new Map(list.map((item) => [item.id, item]));
  for (const item of items) byId.set(item.id, item);
  return [...byId.values()];
}

function warnDanglingEdges(diagram: Diagram) {
  const ids = new Set(diagram.nodes.map((n) => n.id));
  for (const edge of diagram.edges) {
    if (edge.from === edge.to) {
      console.warn(`${TAG} ${diagram.id}: edge "${edge.id}" loops to itself; not drawn`);
    } else if (!ids.has(edge.from) || !ids.has(edge.to)) {
      console.warn(
        `${TAG} ${diagram.id}: edge "${edge.id}" names a node that is not there yet; not drawn until it is`,
      );
    }
  }
}

/** Where Excalidraw puts an arrow's label: its middle point, or the middle of its middle segment. */
function midpointOf(points: { x: number; y: number }[]) {
  if (points.length % 2 === 1) return points[(points.length - 1) / 2];
  const a = points[points.length / 2 - 1];
  const b = points[points.length / 2];
  return { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
}

export const board = {
  /** Merge one `draw` into the board. */
  draw(diagram: Diagram) {
    const entry = entries.get(diagram.id);
    const nodes: DiagramNode[] = upsert(entry?.diagram.nodes ?? [], diagram.nodes);
    const edges: DiagramEdge[] = upsert(entry?.diagram.edges ?? [], diagram.edges);
    const merged: Diagram = { id: diagram.id, author: diagram.author, nodes, edges };
    warnDanglingEdges(merged);
    entries.set(diagram.id, {
      diagram: merged,
      positions: entry?.positions ?? new Map(),
      placed: null,
    });
    changed();
  },

  /**
   * Lay out every changed Diagram and stack them all, top to bottom. Called by
   * the Whiteboard once fonts are loaded, so text measures true.
   */
  layout(measure: Measure): PlacedDiagram[] {
    for (const entry of entries.values()) {
      if (!entry.placed) entry.placed = layoutDiagram(entry, measure);
    }
    laidOut = stackDiagrams([...entries.values()].map((e) => e.placed!));
    return laidOut;
  },

  /**
   * Where a node or edge is on the board, after the latest layout. A target
   * id found in several Diagrams resolves to the most recent Diagram.
   */
  locate(target: string): Location | null {
    for (const d of [...laidOut].reverse()) {
      const node = d.nodes.find((n) => n.node.id === target);
      if (node) return { kind: "node", diagramId: d.id, node };
      const edge = d.edges.find((e) => e.edge.id === target);
      if (edge) return { kind: "edge", diagramId: d.id, edge, midpoint: midpointOf(edge.points) };
    }
    return null;
  },

  /** Increases on every change. */
  version: () => version,

  subscribe(listener: () => void): () => void {
    listeners.add(listener);
    return () => listeners.delete(listener);
  },

  /** Clear the Whiteboard. */
  reset() {
    entries = new Map();
    laidOut = [];
    changed();
  },
};
