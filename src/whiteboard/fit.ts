/**
 * Fitting the Diagrams to the Whiteboard: its aspect ratio (which picks the
 * columns) and the zoom that shows every Diagram.
 *
 * Excalidraw is passed in rather than imported, because it only loads in the
 * browser.
 */
import type { ExcalidrawImperativeAPI } from "@excalidraw/excalidraw/types";
import type { WhiteboardElements } from "./to-excalidraw";

/** Excalidraw's `getCommonBounds`: [minX, minY, maxX, maxY] around some elements. */
export type CommonBounds = (elements: WhiteboardElements) => readonly [number, number, number, number];

/** How much of the Whiteboard the Diagrams may cover, and the closest zoom. */
const FIT = { viewportZoomFactor: 0.9, maxZoom: 1.25 };

/** How many frames to wait for Excalidraw to take in a new size. */
const SIZE_WAIT_FRAMES = 10;

/** The Whiteboard's aspect ratio (width / height). */
export function aspectOf(el: HTMLElement | null): number {
  if (!el || el.clientWidth === 0 || el.clientHeight === 0) return 16 / 10;
  return el.clientWidth / el.clientHeight;
}

/** Excalidraw (inside `frame`) has taken in its current on-screen size. */
function sized(api: ExcalidrawImperativeAPI, frame: HTMLElement | null): boolean {
  const el = frame?.querySelector(".excalidraw");
  if (!el) return true;
  const rect = el.getBoundingClientRect();
  const { width, height } = api.getAppState();
  return width === rect.width && height === rect.height;
}

export type FitOptions = {
  api: ExcalidrawImperativeAPI;
  /** The element around the Excalidraw canvas. */
  frame: HTMLElement | null;
  /** Every element, including elements still waiting to appear. */
  elements: WhiteboardElements;
  commonBounds: CommonBounds;
  animate: boolean;
  /** False once the Whiteboard is gone; stops a pending fit. */
  alive: () => boolean;
};

/**
 * Zoom to fit every Diagram. After a resize Excalidraw takes in its new
 * size a frame or so later, so this waits for that (a few frames at most).
 */
export function zoomToFit(options: FitOptions, framesLeft = SIZE_WAIT_FRAMES): void {
  const { api, frame, elements, commonBounds, animate, alive } = options;
  if (elements.length === 0) return;
  if (!sized(api, frame) && framesLeft > 0) {
    requestAnimationFrame(() => {
      if (alive()) zoomToFit(options, framesLeft - 1);
    });
    return;
  }
  // Excalidraw rounds a fitted zoom down to a 10% step, which wastes a lot
  // of the Whiteboard at low zoom; the exact zoom as `minZoom` keeps it.
  const [x1, y1, x2, y2] = commonBounds(elements);
  const { width, height } = api.getAppState();
  const exact = Math.min(width / Math.max(x2 - x1, 1), height / Math.max(y2 - y1, 1)) * FIT.viewportZoomFactor;
  api.scrollToContent(elements, {
    fitToViewport: true,
    animate,
    duration: 300,
    ...FIT,
    minZoom: Math.min(exact, FIT.maxZoom),
  });
}
