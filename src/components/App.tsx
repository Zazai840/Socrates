"use client";

import { useEffect, useRef, useState } from "react";
import { dispatch } from "@/dispatcher";
import { fakeSession, playFakeSession, type Line } from "@/fake-session";
import { sketching } from "@/pacing/sketching";
import { stageStore } from "@/stage/stage-store";
import { whiteboard } from "@/whiteboard";
import { DebugLine } from "./DebugLine";
import { TextBox } from "./TextBox";
import { VoiceControls } from "./VoiceControls";
import { Whiteboard } from "./Whiteboard";

/** Playback speed from the page URL, e.g. `/?speed=10` for quick checks. */
function speedFromUrl(): number {
  const speed = Number(new URLSearchParams(window.location.search).get("speed"));
  return speed > 0 ? speed : 1;
}

export function App() {
  const [playing, setPlaying] = useState(false);
  const [lastLine, setLastLine] = useState<Line | null>(null);
  const playback = useRef<AbortController | null>(null);

  useEffect(() => () => playback.current?.abort(), []);

  async function play() {
    const controller = new AbortController();
    playback.current = controller;
    stageStore.reset();
    whiteboard.reset();
    sketching.reset();
    setLastLine(null);
    setPlaying(true);
    try {
      await playFakeSession(fakeSession, {
        dispatch,
        speed: speedFromUrl(),
        signal: controller.signal,
        onLine: (line) => {
          setLastLine(line);
          // Fake lines stand in for speech: the pencil fills the pause after the Student.
          if (line.who === "student") sketching.studentStoppedTalking();
          else sketching.socratesStarted();
        },
      });
    } finally {
      if (playback.current === controller) {
        sketching.reset();
        playback.current = null;
        setPlaying(false);
      }
    }
  }

  function stop() {
    playback.current?.abort();
  }

  return (
    <div className="app">
      <header className="app-header">
        <h1>Socratic Whiteboard Tutor</h1>
        <span className="topic">{fakeSession.topic}</span>
        <VoiceControls />
        <button type="button" className="secondary" onClick={playing ? stop : play}>
          {playing ? "Stop fake session" : "Play fake session"}
        </button>
      </header>
      <main className="app-whiteboard">
        <Whiteboard />
      </main>
      <footer className="app-footer">
        <TextBox />
        <DebugLine lastLine={lastLine} />
      </footer>
    </div>
  );
}
