/**
 * How diagrams look on the Whiteboard: colours, strokes, fonts and sizes.
 * One place to retune the look (the tutor colour follows the stage tokens in
 * #16: Socrates blue).
 */
import type { Diagram, DiagramNode } from "@/contract";

export type Color = NonNullable<DiagramNode["color"]>;

/** Ink for the Student's drawings. */
export const INK = "#303034";

/** Tutor drawings (Nudge and Reveal): dashed outlines in Socrates blue. */
export const TUTOR_INK = "#3b7dd8";

/** Shape fill per Contract colour. */
export const FILL: Record<Color, string> = {
  neutral: "transparent",
  blue: "#e1efff",
  green: "#dff4e8",
  red: "#fce4e4",
  yellow: "#fff1c4",
};

/** Text colour per Contract colour, for `text` nodes (no shape to fill). */
export const TEXT_COLOR: Record<Color, string> = {
  neutral: INK,
  blue: "#1971c2",
  green: "#2f9e44",
  red: "#e03131",
  yellow: "#e8590c",
};

export function strokeFor(author: Diagram["author"]): string {
  return author === "tutor" ? TUTOR_INK : INK;
}

/** Gap marks: a red "?" while open, a green tick once closed. */
export const GAP_OPEN = "#e03131";
export const GAP_CLOSED = "#2f9e44";
export const GAP_TICK_WIDTH = 3;

export const STROKE_WIDTH = 2;
export const EMPHASIS_STROKE_WIDTH = 4;
/**
 * Emphasis on a `text` node (no outline to thicken): an underline at
 * EMPHASIS_STROKE_WIDTH, `inset` px above the bottom of the node's box and
 * reaching `overhang` px past the text on each side.
 */
export const EMPHASIS_UNDERLINE = { inset: 4, overhang: 4 };

/** Excalidraw’s built-in Helvetica font family. */
export const FONT_FAMILY = 2;
/** The CSS font stack Excalidraw uses for Helvetica, for measuring text. */
export const FONT_STACK = "Helvetica, Arial, sans-serif";
export const LINE_HEIGHT = 1.25;

export const FONT = {
  node: 20,
  edge: 16,
  iconGlyph: 28,
  iconLabel: 18,
  gapGlyph: 28,
  gapLabel: 16,
} as const;
