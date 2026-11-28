/**
 * Layout: decides where every node, arrow and label of a Diagram goes. The
 * model never sends coordinates (ADR 0002); this is the only place positions
 * come from.
 *
 * Per Diagram: dagre lays the graph out left to right. On a repeat `draw`,
 * nodes placed earlier stay where they are unless keeping them would make
 * the drawing worse (see `layoutDiagram`).
 * Leftover overlaps are pushed apart, then each arrow takes a straight line,
 * or a curve when a straight one would cross another node or hide its label.
 *
 * On the board: Diagrams sit in newspaper columns (see `assignColumns`).
 *
 * Pure geometry: no Excalidraw and no DOM; text is measured by the `measure`
 * function passed in.
 */
import dagre from "dagre";
import type { Diagram, DiagramEdge, DiagramNode } from "@/contract";
import { FONT, LINE_HEIGHT } from "./look";

export type Measure = (text: string, fontSize: number) => number;
export type Point = { x: number; y: number };
/** A rectangle by its top-left corner. */
export type Rect = { x: number; y: number; w: number; h: number };

/** Lines of text, already wrapped, and the size they take. */
export type TextBlock = { text: string; fontSize: number; w: number; h: number };

export type PlacedNode = {
  node: DiagramNode;
  /** Everything the node takes up; layout keeps footprints apart. */
  footprint: Rect;
  /** The drawn shape. For `text` nodes it has no stroke or fill. */
  shape: Rect & { type: "rectangle" | "ellipse" };
  /** Text inside the shape: the label, or the glyph for an icon. */
  inside: TextBlock;
  /** Icons only: the label, under the circle. */
  below?: TextBlock & { box: Rect };
};

export type PlacedEdge = {
  edge: DiagramEdge;
  /** Absolute points from the source shape's border to the target's. */
  points: Point[];
  label?: TextBlock & { box: Rect };
};

/** A Gap mark: the glyph ("?" or tick) with the short label to its right. */
export type PlacedGap = {
  gap: { id: string; label: string; closed: boolean };
  /** The whole mark. */
  box: Rect;
  /** Where the "?" or the tick goes. */
  glyph: Rect;
  label: TextBlock & { box: Rect };
  /** A thin line to the target, when the mark had to sit away from it. */
  leader?: [Point, Point];
};

export type PlacedDiagram = {
  id: string;
  author: Diagram["author"];
  nodes: PlacedNode[];
  edges: PlacedEdge[];
  /** Gap marks, placed after the nodes and arrows (see `gaps.ts`). */
  gaps: PlacedGap[];
  /** Everything above, Gap marks included. */
  bounds: Rect;
};

/** Spacing, in canvas pixels. */
const GAP = {
  /** Between nodes in one column. */
  node: 48,
  /** Between columns. */
  rank: 80,
  /** Kept clear between two nodes' footprints after layout. */
  clearX: 48,
  clearY: 32,
  /** Arrow ends stop this far from a shape. */
  arrowEnd: 6,
  /** Arrows and labels keep this far from other nodes. */
  clear: 8,
};

/** Excalidraw's padding between a container and its bound text. */
const BOUND_TEXT_PADDING = 5;

// ---------------------------------------------------------------------------
// Text

export function wrap(text: string, maxWidth: number, fontSize: number, measure: Measure): TextBlock {
  const lines: string[] = [];
  for (const paragraph of text.split("\n")) {
    let line = "";
    for (const word of paragraph.split(/\s+/).filter(Boolean)) {
      const candidate = line ? `${line} ${word}` : word;
      if (line && measure(candidate, fontSize) > maxWidth) {
        lines.push(line);
        line = word;
      } else {
        line = candidate;
      }
    }
    lines.push(line);
  }
  const w = Math.max(1, ...lines.map((l) => measure(l, fontSize)));
  const h = lines.length * fontSize * LINE_HEIGHT;
  return { text: lines.join("\n"), fontSize, w: Math.ceil(w), h: Math.ceil(h) };
}

// ---------------------------------------------------------------------------
// Node sizes

type NodeSize = {
  w: number;
  h: number;
  shapeType: "rectangle" | "ellipse";
  shape: Rect; // relative to the footprint's top-left
  inside: TextBlock;
  below?: TextBlock & { box: Rect }; // box relative to the footprint's top-left
};

const ICON_DIAMETER = 64;

function sizeNode(node: DiagramNode, measure: Measure): NodeSize {
  const pad = BOUND_TEXT_PADDING;
  switch (node.kind) {
    case "box": {
      const t = wrap(node.label, 200, FONT.node, measure);
      const w = Math.max(110, t.w + 2 * (pad + 18));
      const h = Math.max(56, t.h + 2 * (pad + 12));
      return { w, h, shapeType: "rectangle", shape: { x: 0, y: 0, w, h }, inside: t };
    }
    case "circle": {
      const t = wrap(node.label, 80, FONT.node, measure);
      // Excalidraw fits bound text in the square inscribed in the ellipse.
      const side = Math.max(t.w, t.h) + 2 * pad + 8;
      const d = Math.max(84, Math.ceil(side * Math.SQRT2));
      return { w: d, h: d, shapeType: "ellipse", shape: { x: 0, y: 0, w: d, h: d }, inside: t };
    }
    case "text": {
      const t = wrap(node.label, 240, FONT.node, measure);
      const w = t.w + 2 * pad + 8;
      const h = t.h + 2 * pad + 4;
      return { w, h, shapeType: "rectangle", shape: { x: 0, y: 0, w, h }, inside: t };
    }
    case "icon": {
      const glyphText = node.icon?.trim() || node.label.trim().charAt(0).toUpperCase() || "?";
      const glyph = wrap(glyphText, 200, FONT.iconGlyph, measure);
      const label = wrap(node.label, 170, FONT.iconLabel, measure);
      const d = ICON_DIAMETER;
      const w = Math.max(d, label.w);
      const labelGap = 6;
      // Room above the circle to match the caption below, so the circle sits
      // at the node's centre and arrows from neighbours in a row stay level.
      const top = labelGap + label.h;
      const h = top + d + labelGap + label.h;
      return {
        w,
        h,
        shapeType: "ellipse",
        shape: { x: (w - d) / 2, y: top, w: d, h: d },
        inside: glyph,
        below: { ...label, box: { x: (w - label.w) / 2, y: top + d + labelGap, w: label.w, h: label.h } },
      };
    }
  }
}

function edgeLabel(edge: DiagramEdge, measure: Measure): TextBlock | undefined {
  const text = edge.label?.trim();
  if (!text) return undefined;
  const t = wrap(text, 140, FONT.edge, measure);
  return { ...t, w: t.w + 12, h: t.h + 6 };
}

// ---------------------------------------------------------------------------
// Geometry helpers

export function inflate(r: Rect, by: number): Rect {
  return { x: r.x - by, y: r.y - by, w: r.w + 2 * by, h: r.h + 2 * by };
}

export function rectsOverlap(a: Rect, b: Rect): boolean {
  return a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;
}

export function centerOf(r: Rect): Point {
  return { x: r.x + r.w / 2, y: r.y + r.h / 2 };
}

/** Does the segment a-b pass through rectangle r? (Liang-Barsky clipping.) */
export function segmentHitsRect(a: Point, b: Point, r: Rect): boolean {
  let t0 = 0;
  let t1 = 1;
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const checks: [number, number][] = [
    [-dx, a.x - r.x],
    [dx, r.x + r.w - a.x],
    [-dy, a.y - r.y],
    [dy, r.y + r.h - a.y],
  ];
  for (const [p, q] of checks) {
    if (p === 0) {
      if (q < 0) return false;
      continue;
    }
    const t = q / p;
    if (p < 0) {
      if (t > t1) return false;
      if (t > t0) t0 = t;
    } else {
      if (t < t0) return false;
      if (t < t1) t1 = t;
    }
  }
  return t0 < t1;
}

/** Where a ray from the shape's centre toward `toward` leaves the shape, pulled back by `gap`. */
function borderPoint(shape: PlacedNode["shape"], toward: Point, gap: number): Point {
  const c = centerOf(shape);
  const dx = toward.x - c.x;
  const dy = toward.y - c.y;
  const len = Math.hypot(dx, dy) || 1;
  const a = shape.w / 2 + gap;
  const b = shape.h / 2 + gap;
  let t: number;
  if (shape.type === "ellipse") {
    t = 1 / Math.sqrt((dx / a) ** 2 + (dy / b) ** 2);
  } else {
    const tx = dx === 0 ? Infinity : a / Math.abs(dx);
    const ty = dy === 0 ? Infinity : b / Math.abs(dy);
    t = Math.min(tx, ty);
  }
  if (!Number.isFinite(t)) t = 0;
  // Never start beyond the point aimed at.
  t = Math.min(t, (len - 1) / len);
  return { x: c.x + dx * t, y: c.y + dy * t };
}

// ---------------------------------------------------------------------------
// Layout of one Diagram

/** The part of a Diagram's state layout reads and writes. */
export type LayoutState = {
  diagram: Diagram;
  /** Footprint centres from the last layout, by node id (local coordinates). */
  positions: Map<string, Point>;
};

/** Edges that can be drawn now: both ends exist and differ. */
function drawableEdges(diagram: Diagram): DiagramEdge[] {
  const ids = new Set(diagram.nodes.map((n) => n.id));
  return diagram.edges.filter((e) => e.from !== e.to && ids.has(e.from) && ids.has(e.to));
}

function dagreCentres(
  diagram: Diagram,
  sizes: Map<string, NodeSize>,
  labels: Map<string, TextBlock | undefined>,
): Map<string, Point> {
  const g = new dagre.graphlib.Graph({ multigraph: true });
  g.setGraph({ rankdir: "LR", nodesep: GAP.node, ranksep: GAP.rank, edgesep: 24, marginx: 0, marginy: 0 });
  g.setDefaultEdgeLabel(() => ({}));
  for (const node of diagram.nodes) {
    const size = sizes.get(node.id)!;
    g.setNode(node.id, { width: size.w, height: size.h });
  }
  for (const edge of drawableEdges(diagram)) {
    const label = labels.get(edge.id);
    g.setEdge(
      edge.from,
      edge.to,
      label ? { width: label.w + 24, height: label.h, labelpos: "c" } : {},
      edge.id,
    );
  }
  dagre.layout(g);
  const centres = new Map<string, Point>();
  for (const node of diagram.nodes) {
    const { x, y } = g.node(node.id);
    centres.set(node.id, { x, y });
  }
  return centres;
}

/**
 * The shift that lines the fresh layout up with the previous one: the one
 * that puts the most existing nodes exactly back where they were.
 */
function bestShift(fresh: Map<string, Point>, previous: Map<string, Point>): Point {
  const kept = [...previous.keys()].filter((id) => fresh.has(id));
  const near = (a: Point, b: Point) => Math.abs(a.x - b.x) < 1 && Math.abs(a.y - b.y) < 1;
  let best = { x: 0, y: 0 };
  let bestStill = -1;
  for (const anchor of kept) {
    const f = fresh.get(anchor)!;
    const p = previous.get(anchor)!;
    const shift = { x: p.x - f.x, y: p.y - f.y };
    const still = kept.filter((id) => {
      const q = fresh.get(id)!;
      return near({ x: q.x + shift.x, y: q.y + shift.y }, previous.get(id)!);
    }).length;
    if (still > bestStill) {
      best = shift;
      bestStill = still;
    }
  }
  return best;
}

/** Push overlapping footprints apart; new nodes move before existing ones. */
function separate(
  order: string[],
  centres: Map<string, Point>,
  sizes: Map<string, NodeSize>,
  isNew: (id: string) => boolean,
) {
  for (let pass = 0; pass < 60; pass += 1) {
    let moved = false;
    for (let i = 0; i < order.length; i += 1) {
      for (let j = i + 1; j < order.length; j += 1) {
        const [a, b] = [order[i], order[j]];
        const ca = centres.get(a)!;
        const cb = centres.get(b)!;
        const sa = sizes.get(a)!;
        const sb = sizes.get(b)!;
        const dx = cb.x - ca.x;
        const dy = cb.y - ca.y;
        const ox = (sa.w + sb.w) / 2 + GAP.clearX - Math.abs(dx);
        const oy = (sa.h + sb.h) / 2 + GAP.clearY - Math.abs(dy);
        if (ox <= 0 || oy <= 0) continue;
        // Move the newer node; when both are equally new, the later one.
        const moveA = isNew(a) && !isNew(b);
        const mover = moveA ? ca : cb;
        const sign = moveA ? -1 : 1;
        if (ox < oy) mover.x += (dx === 0 ? 1 : Math.sign(dx)) * sign * ox;
        else mover.y += (dy === 0 ? 1 : Math.sign(dy)) * sign * oy;
        moved = true;
      }
    }
    if (!moved) return;
  }
}

function placeNode(node: DiagramNode, size: NodeSize, centre: Point): PlacedNode {
  const x = centre.x - size.w / 2;
  const y = centre.y - size.h / 2;
  return {
    node,
    footprint: { x, y, w: size.w, h: size.h },
    shape: { type: size.shapeType, x: x + size.shape.x, y: y + size.shape.y, w: size.shape.w, h: size.shape.h },
    inside: size.inside,
    below: size.below && {
      ...size.below,
      box: { ...size.below.box, x: x + size.below.box.x, y: y + size.below.box.y },
    },
  };
}

const CURVE_OFFSETS = [0, 44, -44, 72, -72, 104, -104, 140, -140, 180, -180, 230, -230];

/** Arrows routed, and how many could not avoid a node or another label. */
type Routes = { edges: PlacedEdge[]; blocked: number };

function routeEdges(
  edges: DiagramEdge[],
  byId: Map<string, PlacedNode>,
  labels: Map<string, TextBlock | undefined>,
  /** Try curves on the other side first. */
  flip: boolean,
): Routes {
  const placedLabels: Rect[] = [];
  const nodes = [...byId.values()];
  let blocked = 0;
  const routed = edges.map((edge) => {
    const from = byId.get(edge.from)!;
    const to = byId.get(edge.to)!;
    const label = labels.get(edge.id);
    // Arrows keep off other nodes, and off the captions under their own icons.
    const others = [
      ...nodes.filter((n) => n !== from && n !== to).map((n) => inflate(n.footprint, GAP.clear)),
      ...[from, to].flatMap((n) => (n.below ? [inflate(n.below.box, 2)] : [])),
    ];
    const a = centerOf(from.shape);
    const b = centerOf(to.shape);
    const len = Math.hypot(b.x - a.x, b.y - a.y) || 1;
    const normal = { x: -(b.y - a.y) / len, y: (b.x - a.x) / len };

    let fallback: PlacedEdge | undefined;
    for (const offset of CURVE_OFFSETS.map((o) => (flip ? -o : o))) {
      let points: Point[];
      let mid: Point;
      if (offset === 0) {
        const start = borderPoint(from.shape, b, GAP.arrowEnd);
        const end = borderPoint(to.shape, a, GAP.arrowEnd);
        points = [start, end];
        mid = { x: (start.x + end.x) / 2, y: (start.y + end.y) / 2 };
      } else {
        mid = { x: (a.x + b.x) / 2 + normal.x * offset, y: (a.y + b.y) / 2 + normal.y * offset };
        points = [borderPoint(from.shape, mid, GAP.arrowEnd), mid, borderPoint(to.shape, mid, GAP.arrowEnd)];
      }
      const box = label && { x: mid.x - label.w / 2, y: mid.y - label.h / 2, w: label.w, h: label.h };
      const candidate: PlacedEdge = { edge, points, label: label && box && { ...label, box } };
      fallback ??= candidate;
      const lineClear = points.every(
        (p, i) => i === 0 || others.every((r) => !segmentHitsRect(points[i - 1], p, r)),
      );
      const labelClear =
        !box ||
        (nodes.every((n) => !rectsOverlap(inflate(n.footprint, GAP.clear), box)) &&
          placedLabels.every((r) => !rectsOverlap(inflate(r, 4), box)));
      if (lineClear && labelClear) {
        if (box) placedLabels.push(box);
        return candidate;
      }
    }
    blocked += 1;
    if (fallback!.label) placedLabels.push(fallback!.label.box);
    return fallback!;
  });
  return { edges: routed, blocked };
}

export function segmentsCross(a: Point, b: Point, c: Point, d: Point): boolean {
  const cross = (p: Point, q: Point, r: Point) => (q.x - p.x) * (r.y - p.y) - (q.y - p.y) * (r.x - p.x);
  const d1 = cross(c, d, a);
  const d2 = cross(c, d, b);
  const d3 = cross(a, b, c);
  const d4 = cross(a, b, d);
  return d1 * d2 < 0 && d3 * d4 < 0;
}

/** Pairs of arrows that cross, not counting arrows that share a node. */
function crossings(edges: PlacedEdge[]): number {
  let count = 0;
  for (let i = 0; i < edges.length; i += 1) {
    for (let j = i + 1; j < edges.length; j += 1) {
      const [e, f] = [edges[i], edges[j]];
      const ends = new Set([e.edge.from, e.edge.to]);
      if (ends.has(f.edge.from) || ends.has(f.edge.to)) continue;
      const hit = e.points.some((p, k) =>
        k > 0 && f.points.some((q, l) => l > 0 && segmentsCross(e.points[k - 1], p, f.points[l - 1], q)),
      );
      if (hit) count += 1;
    }
  }
  return count;
}

/** Where Excalidraw puts an arrow's label: its middle point, or the middle of its middle segment. */
export function midpointOf(points: Point[]): Point {
  if (points.length % 2 === 1) return points[(points.length - 1) / 2];
  const a = points[points.length / 2 - 1];
  const b = points[points.length / 2];
  return { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
}

export function boundsOf(nodes: PlacedNode[], edges: PlacedEdge[], gaps: PlacedGap[] = []): Rect {
  const rects: Rect[] = [
    ...nodes.map((n) => n.footprint),
    ...gaps.map((g) => g.box),
    ...edges.flatMap((e) => [
      ...e.points.map((p) => ({ x: p.x, y: p.y, w: 0, h: 0 })),
      ...(e.label ? [e.label.box] : []),
    ]),
  ];
  if (rects.length === 0) return { x: 0, y: 0, w: 0, h: 0 };
  const minX = Math.min(...rects.map((r) => r.x));
  const minY = Math.min(...rects.map((r) => r.y));
  const maxX = Math.max(...rects.map((r) => r.x + r.w));
  const maxY = Math.max(...rects.map((r) => r.y + r.h));
  return { x: minX, y: minY, w: maxX - minX, h: maxY - minY };
}

const copy = (centres: Map<string, Point>) => new Map([...centres].map(([id, p]) => [id, { ...p }]));

type Candidate = {
  centres: Map<string, Point>;
  nodes: PlacedNode[];
  edges: PlacedEdge[];
  /** Lower is better. */
  cost: number;
};

function arrange(
  diagram: Diagram,
  centres: Map<string, Point>,
  sizes: Map<string, NodeSize>,
  labels: Map<string, TextBlock | undefined>,
  previous: Map<string, Point>,
  flip: boolean,
): Candidate {
  const before = new Map([...centres].map(([id, p]) => [id, { ...p }]));
  separate(
    diagram.nodes.map((n) => n.id),
    centres,
    sizes,
    (id) => !previous.has(id),
  );
  const byId = new Map(diagram.nodes.map((n) => [n.id, placeNode(n, sizes.get(n.id)!, centres.get(n.id)!)]));
  const routes = routeEdges(drawableEdges(diagram), byId, labels, flip);
  const moved = (a: Point, b: Point) => Math.abs(a.x - b.x) >= 1 || Math.abs(a.y - b.y) >= 1;
  // What the Student sees go wrong, worst first: arrows through nodes or
  // hidden labels, arrows crossing, existing shapes moving, new shapes
  // landing away from where the clean layout wanted them.
  const existingMoved = [...previous].filter(([id, p]) => centres.has(id) && moved(centres.get(id)!, p)).length;
  const pushed = [...before].filter(([id, p]) => !previous.has(id) && moved(centres.get(id)!, p)).length;
  return {
    centres,
    nodes: [...byId.values()],
    edges: routes.edges,
    cost: routes.blocked * 1000 + crossings(routes.edges) * 300 + existingMoved * 10 + pushed * 15,
  };
}

/**
 * Lay out one Diagram in its own coordinates. Updates `state.positions` so
 * the next layout of the same Diagram keeps these places.
 *
 * A repeat `draw` weighs two arrangements and keeps the one that looks
 * better: existing nodes pinned with new ones fitted around them, or a fresh
 * layout of the whole Diagram lined up with the old one (some existing nodes
 * move, as when a node is inserted into the middle of a chain). Each is tried
 * with curved arrows bending either way first.
 */
export function layoutDiagram(state: LayoutState, measure: Measure): PlacedDiagram {
  const { diagram } = state;
  const previous = state.positions;
  const sizes = new Map(diagram.nodes.map((n) => [n.id, sizeNode(n, measure)]));
  const labels = new Map(diagram.edges.map((e) => [e.id, edgeLabel(e, measure)]));

  const fresh = dagreCentres(diagram, sizes, labels);
  const shift = bestShift(fresh, previous);
  const relaid = new Map([...fresh].map(([id, p]) => [id, { x: p.x + shift.x, y: p.y + shift.y }]));
  const pinned = new Map([...relaid].map(([id, p]) => [id, { ...(previous.get(id) ?? p) }]));

  const starts = previous.size > 0 ? [pinned, relaid] : [pinned];
  const candidates = starts.flatMap((centres) =>
    [false, true].map((flip) => arrange(diagram, copy(centres), sizes, labels, previous, flip)),
  );
  const best = candidates.reduce((a, b) => (b.cost < a.cost ? b : a));

  state.positions = new Map([...best.centres].map(([id, p]) => [id, { ...p }]));
  return {
    id: diagram.id,
    author: diagram.author,
    nodes: best.nodes,
    edges: best.edges,
    gaps: [],
    bounds: boundsOf(best.nodes, best.edges),
  };
}

// ---------------------------------------------------------------------------
// Moving a laid-out Diagram onto the board

function shiftRect<T extends Rect>(r: T, dx: number, dy: number): T {
  return { ...r, x: r.x + dx, y: r.y + dy };
}

export function shiftDiagram(d: PlacedDiagram, dx: number, dy: number): PlacedDiagram {
  return {
    ...d,
    nodes: d.nodes.map((n) => ({
      ...n,
      footprint: shiftRect(n.footprint, dx, dy),
      shape: shiftRect(n.shape, dx, dy),
      below: n.below && { ...n.below, box: shiftRect(n.below.box, dx, dy) },
    })),
    edges: d.edges.map((e) => ({
      ...e,
      points: e.points.map((p) => ({ x: p.x + dx, y: p.y + dy })),
      label: e.label && { ...e.label, box: shiftRect(e.label.box, dx, dy) },
    })),
    gaps: d.gaps.map((g) => ({
      ...g,
      box: shiftRect(g.box, dx, dy),
      glyph: shiftRect(g.glyph, dx, dy),
      label: { ...g.label, box: shiftRect(g.label.box, dx, dy) },
      leader: g.leader && [
        { x: g.leader[0].x + dx, y: g.leader[0].y + dy },
        { x: g.leader[1].x + dx, y: g.leader[1].y + dy },
      ],
    })),
    bounds: shiftRect(d.bounds, dx, dy),
  };
}

// ---------------------------------------------------------------------------
// Arranging Diagrams on the board: newspaper columns

/** Space between two Diagrams in one column. */
export const DIAGRAM_GAP = 96;
/** Space between two columns. */
export const COLUMN_GAP = 128;

type Size = { w: number; h: number };

/**
 * A new column opens only when it makes the board show at least 25% larger
 * (1 / 0.8) than stacking would. More Diagrams usually follow, and a column
 * opened too early stays short, leaving the space below it empty.
 */
const STACK_BIAS = 0.8;

/** Each column's size, for Diagrams in columns `columns[i]` (0, 1, 2, ... in order). */
function columnSizes(diagrams: PlacedDiagram[], columns: number[]): Size[] {
  const sizes: Size[] = [];
  diagrams.forEach((d, i) => {
    const c = columns[i];
    const col = sizes[c];
    sizes[c] = col
      ? { w: Math.max(col.w, d.bounds.w), h: col.h + DIAGRAM_GAP + d.bounds.h }
      : { w: d.bounds.w, h: d.bounds.h };
  });
  return sizes;
}

/**
 * How large the board shows when zoomed to fit a viewport of this aspect
 * (width / height). Only comparisons between boards mean anything.
 */
function fitScale(sizes: Size[], aspect: number): number {
  const w = sizes.reduce((sum, s) => sum + s.w, 0) + COLUMN_GAP * (sizes.length - 1);
  const h = Math.max(...sizes.map((s) => s.h));
  return Math.min(aspect / Math.max(w, 1), 1 / Math.max(h, 1));
}

/**
 * Newspaper columns: Diagrams stack down a column, and the next one starts a
 * new column to the right when that lets the board show clearly larger (see
 * STACK_BIAS). So the board grows towards the shape of the viewport
 * (`aspect`, width / height) and stays as large as it can.
 *
 * `known` holds the columns of the first Diagrams, chosen earlier; they are
 * kept, so a Diagram never jumps to another column once shown, and only the
 * Diagrams after them get a column. With nothing known (a new board, or the
 * Whiteboard changed shape), all the Diagrams are already there, so they are
 * packed as well as possible instead. Returns every Diagram's column.
 */
export function assignColumns(diagrams: PlacedDiagram[], known: number[], aspect: number): number[] {
  if (known.length === 0) return bestColumns(diagrams, aspect);
  const columns = known.slice(0, diagrams.length);
  for (let i = columns.length; i < diagrams.length; i += 1) {
    const last = columns[i - 1];
    const upTo = diagrams.slice(0, i + 1);
    const stacked = fitScale(columnSizes(upTo, [...columns, last]), aspect);
    const beside = fitScale(columnSizes(upTo, [...columns, last + 1]), aspect);
    columns.push(beside * STACK_BIAS > stacked ? last + 1 : last);
  }
  return columns;
}

/**
 * The columns that let these Diagrams, in order, show largest. Tries each
 * column height the Diagrams can make (any run of them stacked) as the limit,
 * filling columns up to it.
 */
function bestColumns(diagrams: PlacedDiagram[], aspect: number): number[] {
  const fill = (limit: number) => {
    const columns: number[] = [];
    let column = 0;
    let height = -DIAGRAM_GAP;
    for (const d of diagrams) {
      if (height >= 0 && height + DIAGRAM_GAP + d.bounds.h > limit) {
        column += 1;
        height = -DIAGRAM_GAP;
      }
      height += DIAGRAM_GAP + d.bounds.h;
      columns.push(column);
    }
    return columns;
  };
  let best: number[] = diagrams.map(() => 0);
  let bestScale = fitScale(columnSizes(diagrams, best), aspect);
  for (let i = 0; i < diagrams.length; i += 1) {
    let height = -DIAGRAM_GAP;
    for (let j = i; j < diagrams.length; j += 1) {
      height += DIAGRAM_GAP + diagrams[j].bounds.h;
      const columns = fill(height);
      const scale = fitScale(columnSizes(diagrams, columns), aspect);
      if (scale > bestScale) {
        best = columns;
        bestScale = scale;
      }
    }
  }
  return best;
}

/**
 * Move each Diagram into its column: columns side by side from the left,
 * Diagrams top to bottom inside each. A column keeps its Diagrams' left edges
 * as they were laid out relative to each other.
 */
export function placeInColumns(diagrams: PlacedDiagram[], columns: number[]): PlacedDiagram[] {
  const count = Math.max(-1, ...columns) + 1;
  const lefts: number[] = [];
  let left = 0;
  for (let c = 0; c < count; c += 1) {
    const inColumn = diagrams.filter((_, i) => columns[i] === c);
    if (inColumn.length === 0) continue;
    const minX = Math.min(...inColumn.map((d) => d.bounds.x));
    const maxX = Math.max(...inColumn.map((d) => d.bounds.x + d.bounds.w));
    lefts[c] = left - minX;
    left += maxX - minX + COLUMN_GAP;
  }
  const tops: number[] = [];
  return diagrams.map((d, i) => {
    const c = columns[i];
    const top = tops[c] ?? 0;
    const placed = shiftDiagram(d, lefts[c], top - d.bounds.y);
    tops[c] = placed.bounds.y + placed.bounds.h + DIAGRAM_GAP;
    return placed;
  });
}
