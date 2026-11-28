"use client";

import "@excalidraw/excalidraw/index.css";
import type { ExcalidrawImperativeAPI } from "@excalidraw/excalidraw/types";
import dynamic from "next/dynamic";
import { useEffect, useRef, useState } from "react";
import { board, fontsReady, measureText, toElements, type BoardElements } from "@/whiteboard";

// Excalidraw touches `window` on import, so it only loads in the browser.
const Excalidraw = dynamic(
  () => import("@excalidraw/excalidraw").then((m) => m.Excalidraw),
  { ssr: false },
);

/** How much of the Whiteboard the board may cover, and the closest zoom. */
const FIT = { viewportZoomFactor: 0.9, maxZoom: 1.25 };

/**
 * The Whiteboard: an Excalidraw canvas the app draws on (the Student does
 * not). Redraws the board model whenever it changes, then zooms to fit.
 */
export function Whiteboard() {
  const [api, setApi] = useState<ExcalidrawImperativeAPI | null>(null);
  const frame = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!api) return;
    let alive = true;
    let queue = Promise.resolve();
    let shown: BoardElements = [];

    function fit(animate: boolean) {
      if (!api || shown.length === 0) return;
      api.scrollToContent(shown, { fitToViewport: true, animate, duration: 300, ...FIT });
    }

    async function redraw() {
      await fontsReady();
      const { convertToExcalidrawElements } = await import("@excalidraw/excalidraw");
      if (!alive || !api) return;
      const elements = toElements(board.layout(measureText), convertToExcalidrawElements);
      api.updateScene({ elements, captureUpdate: "NEVER" });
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
    const resize = new ResizeObserver(() => fit(false));
    if (frame.current) resize.observe(frame.current);
    return () => {
      alive = false;
      unsubscribe();
      resize.disconnect();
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
    </div>
  );
}
