/**
 * The Whiteboard model: every Diagram on the Whiteboard, by id, in the order they
 * first appeared. The dispatcher's `draw` route writes here; the Whiteboard
 * component lays the Diagrams out and draws them whenever they change.
 *
 * Merge rule for a `draw` with a known id: nodes and edges with new ids are
 * added; ones with a known id are replaced by the new description (label,
 * kind, colour, emphasis, endpoints, style). Nothing is ever removed. The
 * Diagram's author follows the latest `draw`.
 *
 * Gaps: `markGap` attaches a Gap to a node or edge of the most recent
 * Diagram that has it, and `closeGap` closes it. Gap marks are placed on
 * every layout, beside their target (see `gaps.ts`).
 *
 * Diagrams sit in newspaper columns (see `assignColumns`), chosen for the
 * Whiteboard's shape. A Diagram keeps its column once it has one; the columns
 * are only chosen afresh when the Whiteboard's shape changes a lot.
 */
import type { Diagram, DiagramEdge, DiagramNode } from "@/contract";
import { placeGaps, type GapSides, type GapSpec } from "./gaps";
import {
  assignColumns,
  layoutDiagram,
  placeInColumns,
  type LayoutState,
  type Measure,
  type PlacedDiagram,
} from "./layout";

type Gap = GapSpec & { diagramId: string };

type Entry = LayoutState & {
  /** Laid out since the last change? */
  placed: PlacedDiagram | null;
};

const TAG = "[whiteboard]";

/**
 * The columns are chosen afresh when the Whiteboard's aspect ratio has
 * changed by more than this factor since they were chosen.
 */
const REPACK_ASPECT_CHANGE = 1.15;

let entries = new Map<string, Entry>();
/** Gaps by id, in the order they were marked. */
let gaps = new Map<string, Gap>();
let gapSides: GapSides = new Map();
/** Each Diagram's column, in Whiteboard order, and the aspect ratio the columns were first chosen for. */
let columns: number[] = [];
let columnsAspect: number | null = null;
/** Never reset, so a Gap id is never reused within a page load. */
let gapCount = 0;
const listeners = new Set<() => void>();

function changed() {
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

export const whiteboard = {
  /** Merge one `draw` into the Whiteboard. */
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
   * Lay out every changed Diagram and arrange them all in columns, for a
   * Whiteboard of this aspect ratio (width / height). Called by the
   * Whiteboard once fonts are loaded, so text measures true.
   */
  layout(measure: Measure, aspect: number): PlacedDiagram[] {
    for (const entry of entries.values()) {
      if (!entry.placed) entry.placed = layoutDiagram(entry, measure);
    }
    const all = [...gaps.values()];
    const diagrams = [...entries.values()].map((e) =>
      placeGaps(e.placed!, all.filter((g) => g.diagramId === e.diagram.id), measure, gapSides),
    );
    if (columnsAspect === null || !whiteboard.columnsSuit(aspect)) {
      columns = [];
      columnsAspect = aspect;
    }
    columns = assignColumns(diagrams, columns, aspect);
    return placeInColumns(diagrams, columns);
  },

  /**
   * Do the current columns still suit a Whiteboard of this aspect ratio? When
   * not, the next `layout` chooses them afresh.
   */
  columnsSuit(aspect: number): boolean {
    if (columnsAspect === null) return true;
    const change = Math.max(aspect / columnsAspect, columnsAspect / aspect);
    return change <= REPACK_ASPECT_CHANGE;
  },

  /**
   * Mark a Gap beside a node or edge. The target resolves to the most recent
   * Diagram that has it, and the Gap stays with that Diagram. Returns the new
   * Gap's id, or null when no Diagram has the target (the caller logs it).
   */
  markGap(target: string, label: string): string | null {
    const entry = [...entries.values()]
      .reverse()
      .find(({ diagram }) => diagram.nodes.some((n) => n.id === target) || diagram.edges.some((e) => e.id === target));
    if (!entry) return null;
    gapCount += 1;
    const id = `gap-${gapCount}`;
    gaps.set(id, { id, target, label, closed: false, diagramId: entry.diagram.id });
    changed();
    return id;
  },

  /** Turn a Gap's "?" into a tick. Returns false for an unknown Gap id (the caller logs it). */
  closeGap(id: string): boolean {
    const gap = gaps.get(id);
    if (!gap) return false;
    if (!gap.closed) {
      gaps.set(id, { ...gap, closed: true });
      changed();
    }
    return true;
  },

  subscribe(listener: () => void): () => void {
    listeners.add(listener);
    return () => listeners.delete(listener);
  },

  /** Clear the Whiteboard. */
  reset() {
    entries = new Map();
    gaps = new Map();
    gapSides = new Map();
    columns = [];
    columnsAspect = null;
    changed();
  },
};
