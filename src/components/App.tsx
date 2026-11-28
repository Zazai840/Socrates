"use client";

import { useEffect, useRef, useState } from "react";
import { dispatch } from "@/dispatcher";
import { fakeSession, playFakeSession, type Line } from "@/fake-session";
import { stageStore, useStage } from "@/stage/stage-store";
import { DebugLine } from "./DebugLine";
import { StartScreen } from "./StartScreen";
import { TutorLedge } from "./TutorLedge";
import { Whiteboard } from "./Whiteboard";

/** Playback speed from the page URL, e.g. `/?speed=10` for quick checks. */
function speedFromUrl(): number {
  const speed = Number(new URLSearchParams(window.location.search).get("speed"));
  return speed > 0 ? speed : 1;
}

export function App() {
  const { ladder } = useStage();
  const [started, setStarted] = useState(false);
  const debug = useRef<HTMLDialogElement>(null);
  const [playing, setPlaying] = useState(false);
  const [lastLine, setLastLine] = useState<Line | null>(null);
  const playback = useRef<AbortController | null>(null);

  useEffect(() => () => playback.current?.abort(), []);

  async function play() {
    if (playback.current) return;
    const controller = new AbortController();
    playback.current = controller;
    stageStore.reset();
    setLastLine(null);
    setStarted(true);
    setPlaying(true);
    try {
      await playFakeSession(fakeSession, {
        dispatch,
        speed: speedFromUrl(),
        signal: controller.signal,
        onLine: setLastLine,
      });
    } finally {
      if (playback.current === controller) {
        playback.current = null;
        setPlaying(false);
      }
    }
  }

  function stop() {
    playback.current?.abort();
  }

  return (
    <main className="stage" aria-label="Socratic Whiteboard Tutor">
      <section className="stage-frame" aria-label="Whiteboard stage">
        <div className="stage-surface">
          {started ? <Whiteboard /> : <StartScreen onStart={play} />}
        </div>
        <footer className="stage-ledge">
          {started && (
            <div className="session-controls">
              <p className="session-caption" aria-live="polite">
                {lastLine ? `${lastLine.who === "socrates" ? "Socrates" : "Student"}: ${lastLine.text}` : "Starting the recorded session…"}
              </p>
              <div className="playback-controls">
                <button type="button" onClick={playing ? stop : play}>
                  {playing ? "Stop fake session" : "Play fake session"}
                </button>
                <button type="button" onClick={() => debug.current?.showModal()}>Session details</button>
              </div>
            </div>
          )}
          <TutorLedge active={ladder.activePersona} />
        </footer>
      </section>
      <dialog className="session-details" ref={debug}>
        <h2>Session details</h2>
        <DebugLine lastLine={lastLine} />
        <form method="dialog"><button>Close</button></form>
      </dialog>
    </main>
  );
}
