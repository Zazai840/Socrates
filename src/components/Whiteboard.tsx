"use client";

import "@excalidraw/excalidraw/index.css";
import type { ExcalidrawImperativeAPI } from "@excalidraw/excalidraw/types";
import dynamic from "next/dynamic";
import { useEffect, useRef, useState } from "react";
import { createRevealQueue } from "@/pacing/reveal-queue";
import { sketching } from "@/pacing/sketching";
import {
  aspectOf,
  board,
  fontsReady,
  measureText,
  toElements,
  zoomToFit,
  type BoardElements,
  type CommonBounds,
} from "@/whiteboard";
import { SketchingPencil } from "./SketchingPencil";

// Excalidraw touches `window` on import, so it only loads in the browser.
const Excalidraw = dynamic(
  () => import("@excalidraw/excalidraw").then((m) => m.Excalidraw),
  { ssr: false },
);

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
    let commonBounds: CommonBounds | null = null;
    const reveal = createRevealQueue({
      render: (elements) => api.updateScene({ elements, captureUpdate: "NEVER" }),
      onBusyChange: sketching.setRevealing,
    });

    function fit(animate: boolean) {
      if (!api || !commonBounds) return;
      zoomToFit({ api, frame: frame.current, elements: shown, commonBounds, animate, alive: () => alive });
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
        initialData={{ appState: { viewBackgroundColor: "#ffffff" } }}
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
