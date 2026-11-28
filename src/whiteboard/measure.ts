/**
 * Text measuring in the browser, in Excalidraw's hand-drawn font. Await
 * `fontsReady()` first, or text measures in a fallback font and labels may not
 * fit their shapes.
 */
import { FONT, FONT_STACK } from "./look";
import type { Measure } from "./layout";

let context: CanvasRenderingContext2D | null = null;

export const measureText: Measure = (text, fontSize) => {
  context ??= document.createElement("canvas").getContext("2d");
  if (!context) return text.length * fontSize * 0.6;
  context.font = `${fontSize}px ${FONT_STACK}`;
  return context.measureText(text).width;
};

/** Resolves once Excalidraw's font (registered by Excalidraw on mount) is loaded. */
export async function fontsReady(): Promise<void> {
  try {
    await Promise.all(
      [FONT.node, FONT.edge, FONT.iconLabel, FONT.gapGlyph, FONT.gapLabel].map((size) =>
        document.fonts.load(`${size}px Excalifont`, "Aa"),
      ),
    );
  } catch (error) {
    console.warn("[whiteboard] font did not load; text may measure a little off", error);
  }
}
