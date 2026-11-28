/**
 * Gap marks: where each Gap's "?" (or tick, once closed) and short label go.
 *
 * A mark sits beside its target: a node, or an edge (beside the edge's label
 * when it has one, else beside a point near the arrow's middle). Where it
 * can, it sits closer to its target than to any other node, or points at its
 * arrow with a clearly visible leader, so it does not read as another node's.
 * It is placed after the Diagram's nodes and arrows, in free space: never on
 * a shape, a label, an arrow or another mark. Nodes never move to make room, so a Gap never disturbs the drawing.
 * When the nearest free spot is not right next to the target, a thin leader
 * line joins the mark to it, so a crowded mark still reads as attached.
 * When the Diagram re-lays out the mark is placed again, on the same side of
 * its target as before when that side is still free, so it follows its target.
 *
 * Pure geometry, like `layout.ts`.
 */
import { FONT, LINE_HEIGHT } from "./look";
import {
  boundsOf,
  inflate,
  rectsOverlap,
  segmentHitsRect,
  segmentsCross,
  wrap,
  type Measure,
  type PlacedDiagram,
  type PlacedGap,
  type PlacedNode,
  type Point,
  type Rect,
} from "./layout";

/** A Gap as the layout needs it. */
export type GapSpec = { id: string; target: string; label: string; closed: boolean };

/** Which side of its target each Gap's mark took last time, by Gap id. */
export type GapSides = Map<string, Side>;

type Side = "right" | "above" | "below" | "left" | "above-right" | "below-right" | "above-left" | "below-left";

const NODE_SIDES: Side[] = ["right", "above", "below", "left", "above-right", "below-right", "above-left", "below-left"];
const EDGE_SIDES: Side[] = ["above", "below", "right", "left", "above-right", "below-right", "above-left", "below-left"];

/** How far from its target a mark may sit, nearest first. */
const DISTANCES = [10, 18, 28, 40, 56, 76, 100, 130, 170, 220, 280];
/** A mark keeps to its previous side if that side is free this close. */
const KEEP_SIDE_WITHIN = 40;

/** Clearances, in canvas pixels. */
const CLEAR = { node: 6, label: 6, arrow: 8, mark: 10, leader: 4 };
/**
 * A mark further than this from its target gets a leader line. A mark for an
 * unlabelled edge points at the edge's midpoint sooner, as there is no label
 * beside it to show which arrow it means.
 */
const LEADER_FROM = { shape: 32, point: 14 };

/**
 * Where along an unlabelled arrow its mark may point, as fractions of the
 * arrow's length, preferred first. A short arrow often has no room by its
 * middle, so the mark may point a little to either side of it.
 */
const EDGE_POINTS = [0.5, 0.4, 0.6, 0.3, 0.7];
/** A mark's middle must be at least this much closer to its target than to any other node. */
const OWN_MARGIN = 8;
/** A leader at least this long reads as a pointer, not a stray tick. */
const VISIBLE_LEADER = 24;
/**
 * Search passes, in order: [must be closer to its target than to other nodes,
 * leader may cross other arrows]. Later passes are fallbacks for crowded spots.
 */
const PASSES: [boolean, boolean][] = [
  [true, false],
  [true, true],
  [false, false],
  [false, true],
];

const GLYPH_GAP = 4;
const GLYPH_MIN_WIDTH = 24;

/** The mark's size and inner layout, relative to its top-left corner. */
function sizeMark(gap: GapSpec, measure: Measure) {
  const glyphW = Math.max(GLYPH_MIN_WIDTH, Math.ceil(measure("?", FONT.gapGlyph)));
  const glyphH = Math.ceil(FONT.gapGlyph * LINE_HEIGHT);
  const label = wrap(gap.label, 150, FONT.gapLabel, measure);
  const w = glyphW + GLYPH_GAP + label.w;
  const h = Math.max(glyphH, label.h);
  return {
    w,
    h,
    glyph: { x: 0, y: (h - glyphH) / 2, w: glyphW, h: glyphH },
    label: { ...label, box: { x: glyphW + GLYPH_GAP, y: (h - label.h) / 2, w: label.w, h: label.h } },
  };
}

function at(side: Side, anchor: Rect, w: number, h: number, d: number): Rect {
  const left = anchor.x - d - w;
  const right = anchor.x + anchor.w + d;
  const top = anchor.y - d - h;
  const bottom = anchor.y + anchor.h + d;
  const midX = anchor.x + anchor.w / 2 - w / 2;
  const midY = anchor.y + anchor.h / 2 - h / 2;
  const pos: Record<Side, Point> = {
    right: { x: right, y: midY },
    left: { x: left, y: midY },
    above: { x: midX, y: top },
    below: { x: midX, y: bottom },
    "above-right": { x: right, y: top },
    "below-right": { x: right, y: bottom },
    "above-left": { x: left, y: top },
    "below-left": { x: left, y: bottom },
  };
  return { ...pos[side], w, h };
}

/**
 * The arrow as Excalidraw draws it: straight, or a smooth curve through its
 * points. Sampled into short segments for overlap tests.
 */
function arrowPath(points: Point[]): Point[] {
  if (points.length < 3) return points;
  const path: Point[] = [];
  const p = (i: number) => points[Math.max(0, Math.min(points.length - 1, i))];
  for (let i = 0; i < points.length - 1; i += 1) {
    const [p0, p1, p2, p3] = [p(i - 1), p(i), p(i + 1), p(i + 2)];
    for (let s = 0; s < 12; s += 1) {
      const t = s / 12;
      const t2 = t * t;
      const t3 = t2 * t;
      const c = (a: number, b: number, e: number, f: number) =>
        0.5 * (2 * b + (-a + e) * t + (2 * a - 5 * b + 4 * e - f) * t2 + (-a + 3 * b - 3 * e + f) * t3);
      path.push({ x: c(p0.x, p1.x, p2.x, p3.x), y: c(p0.y, p1.y, p2.y, p3.y) });
    }
  }
  path.push(points[points.length - 1]);
  return path;
}

/** The drawn part of a node: its shape, and an icon's caption (not the empty room kept above an icon). */
function bodyOf(n: PlacedNode): Rect {
  if (!n.below) return n.shape;
  const b = n.below.box;
  const x = Math.min(n.shape.x, b.x);
  const y = Math.min(n.shape.y, b.y);
  return {
    x,
    y,
    w: Math.max(n.shape.x + n.shape.w, b.x + b.w) - x,
    h: Math.max(n.shape.y + n.shape.h, b.y + b.h) - y,
  };
}

/** The closest pair of points between two rectangles (a point is a 0 by 0 rectangle). */
function closestPoints(a: Rect, b: Rect): [Point, Point] {
  const axis = (a0: number, a1: number, b0: number, b1: number): [number, number] => {
    if (a1 < b0) return [a1, b0];
    if (b1 < a0) return [a0, b1];
    const mid = (Math.max(a0, b0) + Math.min(a1, b1)) / 2;
    return [mid, mid];
  };
  const [ax, bx] = axis(a.x, a.x + a.w, b.x, b.x + b.w);
  const [ay, by] = axis(a.y, a.y + a.h, b.y, b.y + b.h);
  return [
    { x: ax, y: ay },
    { x: bx, y: by },
  ];
}

/** The shortest distance between two rectangles. */
function distance(a: Rect, b: Rect): number {
  const [p, q] = closestPoints(a, b);
  return Math.hypot(q.x - p.x, q.y - p.y);
}

/** Points at these fractions of a path's length. */
function alongPath(path: Point[], fractions: number[]): Point[] {
  const lengths = path.map((p, i) => (i === 0 ? 0 : Math.hypot(p.x - path[i - 1].x, p.y - path[i - 1].y)));
  const total = lengths.reduce((a, b) => a + b, 0);
  return fractions.map((f) => {
    let left = f * total;
    for (let i = 1; i < path.length; i += 1) {
      if (left <= lengths[i] || i === path.length - 1) {
        const t = lengths[i] === 0 ? 0 : Math.min(1, left / lengths[i]);
        return { x: path[i - 1].x + (path[i].x - path[i - 1].x) * t, y: path[i - 1].y + (path[i].y - path[i - 1].y) * t };
      }
      left -= lengths[i];
    }
    return path[0];
  });
}

/** A leader from the mark to its target, a little short of both, or none when the mark is close. */
function leaderFor(mark: Rect, anchor: Rect): [Point, Point] | undefined {
  const [from, to] = closestPoints(mark, anchor);
  const len = Math.hypot(to.x - from.x, to.y - from.y);
  if (len <= (anchor.w === 0 && anchor.h === 0 ? LEADER_FROM.point : LEADER_FROM.shape)) return undefined;
  const ux = (to.x - from.x) / len;
  const uy = (to.y - from.y) / len;
  return [
    { x: from.x + ux * 2, y: from.y + uy * 2 },
    { x: to.x - ux * 3, y: to.y - uy * 3 },
  ];
}

/** Place every Gap of one laid-out Diagram. Gaps whose target is not drawn are left out. */
export function placeGaps(d: PlacedDiagram, gaps: GapSpec[], measure: Measure, sides: GapSides): PlacedDiagram {
  const bodies = d.nodes.map((n) => ({ id: n.node.id, rect: inflate(bodyOf(n), CLEAR.node) }));
  const labels = d.edges.flatMap((e) => (e.label ? [{ id: e.edge.id, rect: inflate(e.label.box, CLEAR.label) }] : []));
  const arrows = d.edges.map((e) => ({ id: e.edge.id, path: arrowPath(e.points) }));
  const shapes = d.nodes.map((n) => ({ id: n.node.id, rect: bodyOf(n) }));
  const marks: Rect[] = [];

  const pathHits = (path: Point[], r: Rect) => path.some((p, i) => i > 0 && segmentHitsRect(path[i - 1], p, r));

  /**
   * Is the mark, and its leader if any, clear of everything but the target?
   * With `crossArrows`, the leader may cross other arrows (line over line),
   * for a target boxed in by arrows.
   */
  const free = (r: Rect, leader: [Point, Point] | undefined, target: string, crossArrows: boolean) => {
    const near = inflate(r, CLEAR.arrow);
    const markClear =
      bodies.every((b) => !rectsOverlap(b.rect, r)) &&
      labels.every((l) => !rectsOverlap(l.rect, r)) &&
      marks.every((m) => !rectsOverlap(inflate(m, CLEAR.mark), r)) &&
      arrows.every((a) => !pathHits(a.path, near));
    if (!markClear || !leader) return markClear;
    const [a, b] = leader;
    const hits = (rect: Rect) => segmentHitsRect(a, b, inflate(rect, -CLEAR.node + CLEAR.leader));
    return (
      bodies.every((x) => x.id === target || !hits(x.rect)) &&
      labels.every((x) => x.id === target || !hits(x.rect)) &&
      marks.every((m) => !segmentHitsRect(a, b, inflate(m, CLEAR.leader))) &&
      (crossArrows || arrows.every((x) => x.id === target || x.path.every((p, i) => i === 0 || !segmentsCross(x.path[i - 1], p, a, b))))
    );
  };

  const placed: PlacedGap[] = [];
  for (const gap of gaps) {
    const node = d.nodes.find((n) => n.node.id === gap.target);
    const edge = node ? undefined : d.edges.find((e) => e.edge.id === gap.target);
    if (!node && !edge) continue;
    const anchors: Rect[] = node
      ? [bodyOf(node)]
      : edge!.label
        ? [edge!.label.box]
        : alongPath(arrowPath(edge!.points), EDGE_POINTS).map((p) => ({ x: p.x, y: p.y, w: 0, h: 0 }));
    const order = node ? NODE_SIDES : EDGE_SIDES;
    const size = sizeMark(gap, measure);

    const previous = sides.get(gap.id);
    const tries: [Side, number, Rect][] = [
      ...(previous
        ? DISTANCES.filter((dist) => dist <= KEEP_SIDE_WITHIN).map((dist) => [previous, dist, anchors[0]] as [Side, number, Rect])
        : []),
      ...DISTANCES.flatMap((dist) =>
        anchors.flatMap((anchor) => order.map((side) => [side, dist, anchor] as [Side, number, Rect])),
      ),
    ];
    /**
     * Does the mark clearly belong to its target? Its middle is closer to the
     * target than to any other node, or, for a point on an arrow, a leader
     * long enough to see points at the arrow.
     */
    const owned = (r: Rect, anchor: Rect, leader: [Point, Point] | undefined) => {
      if (anchor.w === 0 && anchor.h === 0 && leader) {
        const [a, b] = leader;
        if (Math.hypot(b.x - a.x, b.y - a.y) >= VISIBLE_LEADER) return true;
      }
      const mid = { x: r.x + r.w / 2, y: r.y + r.h / 2, w: 0, h: 0 };
      const own = distance(mid, anchor);
      return shapes.every((b) => b.id === gap.target || distance(mid, b.rect) > own + OWN_MARGIN);
    };
    let box: Rect | undefined;
    let leader: [Point, Point] | undefined;
    let anchor = anchors[0];
    search: for (const [mustOwn, crossArrows] of PASSES) {
      for (const [side, dist, a] of tries) {
        const r = at(side, a, size.w, size.h, dist);
        const l = leaderFor(r, a);
        if (free(r, l, gap.target, crossArrows) && (!mustOwn || owned(r, a, l))) {
          box = r;
          leader = l;
          anchor = a;
          sides.set(gap.id, side);
          break search;
        }
      }
    }
    if (!box) {
      console.warn(`[whiteboard] no free space beside "${gap.target}" for Gap ${gap.id}; placed under the drawing`);
      box = { x: anchor.x, y: d.bounds.y + d.bounds.h + 24, w: size.w, h: size.h };
      leader = leaderFor(box, anchor);
    }
    marks.push(box);
    placed.push({
      gap: { id: gap.id, label: gap.label, closed: gap.closed },
      box,
      glyph: { ...size.glyph, x: box.x + size.glyph.x, y: box.y + size.glyph.y },
      label: { ...size.label, box: { ...size.label.box, x: box.x + size.label.box.x, y: box.y + size.label.box.y } },
      leader,
    });
  }
  return { ...d, gaps: placed, bounds: boundsOf(d.nodes, d.edges, placed) };
}
