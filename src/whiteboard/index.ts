/**
 * The diagram renderer: `draw` calls become hand-drawn diagrams on the
 * Whiteboard.
 *
 *   board.ts         the board model: Diagrams by id, the merge rule, `locate`
 *   layout.ts        dagre layout, stable positions, arrow routing, stacking
 *   to-excalidraw.ts the laid-out board as Excalidraw elements
 *   look.ts          colours, strokes, fonts
 *   measure.ts       text measuring in Excalidraw's font
 */
export { board, type Location } from "./board";
export type { PlacedDiagram, PlacedEdge, PlacedNode, Point, Rect } from "./layout";
export { toElements, nodeElementId, edgeElementId, type BoardElements } from "./to-excalidraw";
export { measureText, fontsReady } from "./measure";
