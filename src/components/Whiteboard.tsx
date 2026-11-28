"use client";

import "@excalidraw/excalidraw/index.css";
import dynamic from "next/dynamic";

// Excalidraw touches `window` on import, so it only loads in the browser.
const Excalidraw = dynamic(
  () => import("@excalidraw/excalidraw").then((m) => m.Excalidraw),
  { ssr: false },
);

/** The Whiteboard: an Excalidraw canvas the app draws on (the Student does not). */
export function Whiteboard() {
  return (
    <div className="whiteboard" aria-label="Whiteboard">
      <Excalidraw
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
