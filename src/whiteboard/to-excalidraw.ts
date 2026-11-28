/**
 * Turns the laid-out Whiteboard into Excalidraw elements, through Excalidraw's
 * skeleton-to-elements helper so every arrow binds to its shapes.
 *
 * Element ids are stable across redraws (`<diagram>:<node>`, `<diagram>:<edge>`,
 * plus `:label` for text inside a shape or on an arrow, `:caption` for an
 * icon's label and `:emphasis` for the underline of an emphasised text node;
 * Gap marks are `<diagram>:gap:<gap id>` plus `:open` for the "?", `:closed`
 * for the tick, `:label` for the label and `:leader` for the line to a
 * target the mark could not sit right next to),
 * and each element's hand-drawn wobble is seeded from its id, so redrawing the
 * the Whiteboard leaves unchanged elements looking exactly the same. Draw-in pacing
 * (#13) diffs the element lists by id, and `revealGroupOf` tells it which
 * elements belong together.
 *
 * Excalidraw is passed in rather than imported, because it only loads in the
 * browser.
 */
import type { convertToExcalidrawElements } from "@excalidraw/excalidraw";
import type { PlacedDiagram, PlacedEdge, PlacedGap, PlacedNode } from "./layout";
import {
  EMPHASIS_STROKE_WIDTH,
  EMPHASIS_UNDERLINE,
  FILL,
  FONT_FAMILY,
  GAP_CLOSED,
  GAP_OPEN,
  GAP_TICK_WIDTH,
  INK,
  STROKE_WIDTH,
  TEXT_COLOR,
  TUTOR_INK,
  strokeFor,
} from "./look";

type Convert = typeof convertToExcalidrawElements;
type Skeleton = NonNullable<Parameters<Convert>[0]>[number];
export type WhiteboardElements = ReturnType<Convert>;

/** A stable 31-bit seed from an id. */
function seedOf(id: string): number {
  let h = 2166136261;
  for (let i = 0; i < id.length; i += 1) {
    h ^= id.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return (h >>> 0) % 2 ** 31;
}

const nodeElementId = (diagramId: string, nodeId: string) => `${diagramId}:${nodeId}`;
const edgeElementId = (diagramId: string, edgeId: string) => `${diagramId}:${edgeId}`;
const gapElementId = (diagramId: string, gapId: string) => `${diagramId}:gap:${gapId}`;

/** A piece of a Gap mark; group 1 is the whole mark's id. */
const GAP_PART = /^(.+:gap:[^:]+):(open|closed|label|leader)$/;
/** A part of a shape or arrow; group 1 is the owner's id. */
const OWNED_PART = /^(.+):(label|caption|emphasis)$/;

/**
 * Which group an element appears with, for draw-in pacing: a whole Gap mark
 * (its "?" or tick, label and leader line) shares the mark's id; a shape's or
 * arrow's label, an icon's caption and an emphasis underline share their
 * owner's id; anything else is its own group (its own id). The returned id
 * names an element on the Whiteboard, except for a Gap mark's group.
 */
export function revealGroupOf(id: string): string {
  return GAP_PART.exec(id)?.[1] ?? OWNED_PART.exec(id)?.[1] ?? id;
}

function nodeSkeletons(d: PlacedDiagram, placed: PlacedNode): Skeleton[] {
  const { node, shape, inside, below } = placed;
  const id = nodeElementId(d.id, node.id);
  const tutor = d.author === "tutor";
  const color = node.color ?? "neutral";
  const isText = node.kind === "text";
  const textColor = isText ? (color === "neutral" && tutor ? TUTOR_INK : TEXT_COLOR[color]) : INK;

  const shapeSkeleton: Skeleton = {
    type: shape.type,
    id,
    x: shape.x,
    y: shape.y,
    width: shape.w,
    height: shape.h,
    strokeColor: isText ? "transparent" : strokeFor(d.author),
    backgroundColor: isText ? "transparent" : FILL[color],
    fillStyle: "solid",
    strokeWidth: node.emphasis ? EMPHASIS_STROKE_WIDTH : STROKE_WIDTH,
    strokeStyle: tutor ? "dashed" : "solid",
    roughness: 1,
    roundness: shape.type === "rectangle" && !isText ? { type: 3 } : null,
    seed: seedOf(id),
    label: {
      text: inside.text,
      fontSize: inside.fontSize,
      fontFamily: FONT_FAMILY,
      strokeColor: textColor,
    },
  };
  const extras: Skeleton[] = [];
  if (isText && node.emphasis) {
    // A text node has no outline to thicken, so emphasis is a hand-drawn
    // underline at the emphasis stroke width, inside the node's box.
    const { inset, overhang } = EMPHASIS_UNDERLINE;
    const width = inside.w + 2 * overhang;
    extras.push({
      type: "line",
      id: `${id}:emphasis`,
      x: shape.x + (shape.w - width) / 2,
      y: shape.y + shape.h - inset,
      points: [
        [0, 0],
        [width, 0],
      ] as never,
      strokeColor: textColor,
      strokeWidth: EMPHASIS_STROKE_WIDTH,
      roughness: 1,
      roundness: null,
      seed: seedOf(`${id}:emphasis`),
    });
  }
  if (below) {
    extras.push({
      type: "text",
      id: `${id}:caption`,
      // Centre-aligned text is positioned by its top centre.
      x: below.box.x + below.box.w / 2,
      y: below.box.y,
      text: below.text,
      fontSize: below.fontSize,
      fontFamily: FONT_FAMILY,
      textAlign: "center",
      strokeColor: INK,
    });
  }
  return [shapeSkeleton, ...extras];
}

function edgeSkeleton(d: PlacedDiagram, placed: PlacedEdge): Skeleton {
  const { edge, points, label } = placed;
  const id = edgeElementId(d.id, edge.id);
  const [first] = points;
  return {
    type: "arrow",
    id,
    x: first.x,
    y: first.y,
    points: points.map((p) => [p.x - first.x, p.y - first.y] as const) as never,
    strokeColor: strokeFor(d.author),
    strokeWidth: STROKE_WIDTH,
    strokeStyle: edge.style,
    roughness: 1,
    roundness: points.length > 2 ? { type: 2 } : null,
    seed: seedOf(id),
    endArrowhead: "arrow",
    start: { id: nodeElementId(d.id, edge.from) },
    end: { id: nodeElementId(d.id, edge.to) },
    label: label && {
      text: label.text,
      fontSize: label.fontSize,
      fontFamily: FONT_FAMILY,
      strokeColor: INK,
    },
  };
}

/** A Gap mark: a red "?" while open, a hand-drawn green tick once closed, then the label. */
function gapSkeletons(d: PlacedDiagram, placed: PlacedGap): Skeleton[] {
  const { gap, glyph, label, leader } = placed;
  const id = gapElementId(d.id, gap.id);
  const color = gap.closed ? GAP_CLOSED : GAP_OPEN;
  const mark: Skeleton = gap.closed
    ? {
        type: "line",
        id: `${id}:closed`,
        x: glyph.x + glyph.w * 0.12,
        y: glyph.y + glyph.h * 0.55,
        points: [
          [0, 0],
          [glyph.w * 0.3, glyph.h * 0.25],
          [glyph.w * 0.78, -glyph.h * 0.35],
        ] as never,
        strokeColor: color,
        strokeWidth: GAP_TICK_WIDTH,
        roughness: 1,
        roundness: null,
        seed: seedOf(`${id}:closed`),
      }
    : {
        type: "text",
        id: `${id}:open`,
        x: glyph.x + glyph.w / 2,
        y: glyph.y,
        text: "?",
        fontSize: glyph.h / 1.25,
        fontFamily: FONT_FAMILY,
        textAlign: "center",
        strokeColor: color,
      };
  const leaderLine: Skeleton[] = leader
    ? [
        {
          type: "line",
          id: `${id}:leader`,
          x: leader[0].x,
          y: leader[0].y,
          points: [
            [0, 0],
            [leader[1].x - leader[0].x, leader[1].y - leader[0].y],
          ] as never,
          strokeColor: color,
          strokeWidth: 1.5,
          strokeStyle: "dotted",
          roughness: 1,
          roundness: null,
          seed: seedOf(`${id}:leader`),
        },
      ]
    : [];
  return [
    ...leaderLine,
    mark,
    {
      type: "text",
      id: `${id}:label`,
      x: label.box.x,
      y: label.box.y,
      text: label.text,
      fontSize: label.fontSize,
      fontFamily: FONT_FAMILY,
      strokeColor: color,
    },
  ];
}

export function toSkeletons(diagrams: PlacedDiagram[]): Skeleton[] {
  return diagrams.flatMap((d) => [
    ...d.nodes.flatMap((n) => nodeSkeletons(d, n)),
    ...d.edges.map((e) => edgeSkeleton(d, e)),
    ...d.gaps.flatMap((g) => gapSkeletons(d, g)),
  ]);
}

/** Give text bound inside a shape or arrow a stable id: `<container id>:label`. */
function stabiliseBoundTextIds(elements: WhiteboardElements): WhiteboardElements {
  const renamed = new Map<string, string>();
  for (const el of elements) {
    if (el.type === "text" && el.containerId) {
      const id = `${el.containerId}:label`;
      renamed.set(el.id, id);
      Object.assign(el, { id });
    }
  }
  for (const el of elements) {
    if (!el.boundElements) continue;
    Object.assign(el, {
      boundElements: el.boundElements.map((b) => ({ ...b, id: renamed.get(b.id) ?? b.id })),
    });
  }
  return elements;
}

export function toElements(diagrams: PlacedDiagram[], convert: Convert): WhiteboardElements {
  return stabiliseBoundTextIds(convert(toSkeletons(diagrams), { regenerateIds: false }));
}
