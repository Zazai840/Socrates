/**
 * Text measuring in the browser, in the board’s Helvetica stack. Await
 * `fontsReady()` first, or text measures in a fallback font and labels may not
 * fit their shapes.
 */
import { FONT_STACK } from "./look";
import type { Measure } from "./layout";

let context: CanvasRenderingContext2D | null = null;

export const measureText: Measure = (text, fontSize) => {
  context ??= document.createElement("canvas").getContext("2d");
  if (!context) return text.length * fontSize * 0.6;
  context.font = `${fontSize}px ${FONT_STACK}`;
  return context.measureText(text).width;
};

/** Wait for the browser to settle fonts before measuring board labels. */
export async function fontsReady(): Promise<void> {
  await document.fonts.ready;
}
