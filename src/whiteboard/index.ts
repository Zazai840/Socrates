/**
 * The diagram renderer: `draw` calls become hand-drawn diagrams on the
 * Whiteboard.
 *
 *   board.ts         the board model: Diagrams by id, the merge rule, Gaps
 *   layout.ts        dagre layout, stable positions, arrow routing, newspaper columns
 *   gaps.ts          Gap marks placed beside their target, in free space
 *   to-excalidraw.ts the laid-out board as Excalidraw elements
 *   look.ts          colours, strokes, fonts
 *   measure.ts       text measuring in Excalidraw's font
 *   fit.ts           the Whiteboard's aspect ratio and the zoom that fits the board
 */
export { board } from "./board";
export type { PlacedDiagram, PlacedEdge, PlacedGap, PlacedNode, Point, Rect } from "./layout";
export { toElements, revealGroupOf, type BoardElements } from "./to-excalidraw";
export { measureText, fontsReady } from "./measure";
export { aspectOf, zoomToFit, type CommonBounds } from "./fit";
