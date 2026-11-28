"use client";

import "@excalidraw/excalidraw/index.css";
import type { ExcalidrawImperativeAPI } from "@excalidraw/excalidraw/types";
import dynamic from "next/dynamic";
import { useEffect, useRef, useState } from "react";
import { createRevealQueue } from "@/pacing/reveal-queue";
import { sketching } from "@/pacing/sketching";
import { board, fontsReady, measureText, toElements, type BoardElements } from "@/whiteboard";
import { SketchingPencil } from "./SketchingPencil";

// Excalidraw touches `window` on import, so it only loads in the browser.
const Excalidraw = dynamic(
  () => import("@excalidraw/excalidraw").then((m) => m.Excalidraw),
  { ssr: false },
);

/** The Whiteboard's aspect ratio (width / height), which picks the board's columns. */
function aspectOf(el: HTMLElement | null): number {
  if (!el || el.clientWidth === 0 || el.clientHeight === 0) return 16 / 10;
  return el.clientWidth / el.clientHeight;
}

/** How much of the Whiteboard the board may cover, and the closest zoom. */
const FIT = { viewportZoomFactor: 0.9, maxZoom: 1.25 };

/**
 * The Whiteboard: an Excalidraw canvas the app draws on (the Student does
 * not). Redraws the board model whenever it changes, in columns that suit
 * the Whiteboard's shape, and zooms to fit the whole new board; the reveal
 * queue then fades new elements in one at a time. The sketching pencil sits
 * in the corner.
 */
export function Whiteboard() {
  const [api, setApi] = useState<ExcalidrawImperativeAPI | null>(null);
  const frame = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!api) return;
    let alive = true;
    let queue = Promise.resolve();
    /** The whole board as it will end up, including elements still waiting to appear. */
    let shown: BoardElements = [];
    let commonBounds: ((elements: BoardElements) => readonly [number, number, number, number]) | null = null;
    const reveal = createRevealQueue({
      render: (elements) => api.updateScene({ elements, captureUpdate: "NEVER" }),
      onBusyChange: sketching.setRevealing,
    });

    /** Excalidraw has taken in the Whiteboard's current size. */
    function sized(): boolean {
      const el = frame.current?.querySelector(".excalidraw");
      if (!api || !el) return true;
      const rect = el.getBoundingClientRect();
      const { width, height } = api.getAppState();
      return width === rect.width && height === rect.height;
    }

    /**
     * Zoom to fit the whole board. After a resize Excalidraw takes in its new
     * size a frame or so later, so this waits for that (a few frames at most).
     */
    function fit(animate: boolean, framesLeft = 10) {
      if (!api || !commonBounds || shown.length === 0) return;
      if (!sized() && framesLeft > 0) {
        requestAnimationFrame(() => {
          if (alive) fit(animate, framesLeft - 1);
        });
        return;
      }
      // Excalidraw rounds a fitted zoom down to a 10% step, which wastes a
      // lot of the Whiteboard at low zoom; the exact zoom as `minZoom` keeps it.
      const [x1, y1, x2, y2] = commonBounds(shown);
      const { width, height } = api.getAppState();
      const exact = Math.min(width / Math.max(x2 - x1, 1), height / Math.max(y2 - y1, 1)) * FIT.viewportZoomFactor;
      api.scrollToContent(shown, {
        fitToViewport: true,
        animate,
        duration: 300,
        ...FIT,
        minZoom: Math.min(exact, FIT.maxZoom),
      });
    }

    async function redraw() {
      await fontsReady();
      const { convertToExcalidrawElements, getCommonBounds } = await import("@excalidraw/excalidraw");
      commonBounds = getCommonBounds;
      if (!alive || !api) return;
      const elements = toElements(
        board.layout(measureText, aspectOf(frame.current)),
        convertToExcalidrawElements,
      );
      reveal.setTarget(elements);
      shown = elements;
      fit(true);
    }

    function scheduleRedraw() {
      queue = queue.then(redraw).catch((error) => {
        console.error("[whiteboard] redraw failed; board left as it was", error);
      });
    }

    scheduleRedraw();
    const unsubscribe = board.subscribe(scheduleRedraw);
    // A resize zooms the board to fit again; a big change of shape also
    // chooses the columns afresh.
    const resize = new ResizeObserver(() => {
      if (board.columnsSuit(aspectOf(frame.current))) fit(false);
      else scheduleRedraw();
    });
    if (frame.current) resize.observe(frame.current);
    return () => {
      alive = false;
      unsubscribe();
      resize.disconnect();
      reveal.dispose();
    };
  }, [api]);

  return (
    <div className="whiteboard" aria-label="Whiteboard" ref={frame}>
      <Excalidraw
        excalidrawAPI={setApi}
        viewModeEnabled
        initialData={{ appState: { viewBackgroundColor: "#fdfcf9" } }}
        UIOptions={{
          canvasActions: {
            changeViewBackgroundColor: false,
            clearCanvas: false,
            export: false,
            loadScene: false,
            saveAsImage: false,
            saveToActiveFile: false,
            toggleTheme: false,
          },
        }}
      />
      <SketchingPencil />
    </div>
  );
}
