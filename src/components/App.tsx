"use client";

import { useEffect, useRef, useState } from "react";
import { dispatch } from "@/dispatcher";
import { fakeSession, playFakeSession, type Line } from "@/fake-session";
import { sketching } from "@/pacing/sketching";
import { stageStore, useStage } from "@/stage/stage-store";
import { useVoice, voiceBridge } from "@/voice/voice-bridge";
import { board } from "@/whiteboard";
import { DebugLine } from "./DebugLine";
import { StartScreen } from "./StartScreen";
import { TutorLedge } from "./TutorLedge";
import { VoiceControls } from "./VoiceControls";
import { Whiteboard } from "./Whiteboard";

/** Playback speed from the page URL, e.g. `/?speed=10` for quick checks. */
function speedFromUrl(): number {
  const speed = Number(new URLSearchParams(window.location.search).get("speed"));
  return speed > 0 ? speed : 1;
}

export function App() {
  const { ladder } = useStage();
  const { status, error, replyText, spokenChunk, textOnly, replyStreaming } = useVoice();
  const [demo, setDemo] = useState(false);
  const live = status !== "disconnected";
  const debug = useRef<HTMLDialogElement>(null);
  const [playing, setPlaying] = useState(false);
  const [lastLine, setLastLine] = useState<Line | null>(null);
  const playback = useRef<AbortController | null>(null);

  useEffect(() => () => {
    playback.current?.abort();
    if (voiceBridge.getState().status !== "disconnected") void voiceBridge.end();
  }, []);

  function startLive() {
    if (playback.current || voiceBridge.getState().status !== "disconnected") return;
    stageStore.reset();
    board.reset();
    sketching.reset();
    setDemo(false);
    setLastLine(null);
    void voiceBridge.start();
  }

  async function play() {
    if (playback.current || voiceBridge.getState().status !== "disconnected") return;
    const controller = new AbortController();
    playback.current = controller;
    stageStore.reset();
    board.reset();
    sketching.reset();
    setLastLine(null);
    setDemo(true);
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

  function endReplay() {
    playback.current?.abort();
    playback.current = null;
    sketching.reset();
    setPlaying(false);
    board.reset();
    setDemo(false);
    setLastLine(null);
    stageStore.reset();
  }

  const teachBack = ladder.step === "teach_back";
  const caption = demo ? lastLine?.text : (!textOnly && spokenChunk) || replyText;
  const speaker = demo && lastLine?.who === "student" ? "Student" : "Socrates";

  return (
    <main className="stage" aria-label="Socratic Whiteboard Tutor">
      <section className="stage-frame" aria-label="Whiteboard stage">
        <div className="stage-surface">
          {live || demo ? <Whiteboard /> : <StartScreen onStart={startLive} />}
        </div>
        <footer className="stage-ledge">
          <div className="session-controls">
            {error && !demo && <p role="alert" className="voice-error" data-testid="voice-error">{error.message}</p>}
            {(live || demo) && (
              <>
                <p className="session-caption" data-text-only={!demo && textOnly} role="status" aria-live="polite" aria-atomic="true"
                  aria-busy={!demo && !teachBack && !spokenChunk && replyStreaming}>
                  {teachBack ? "Socrates is listening while you teach Socrates Jr." : caption && (
                    <><strong>{speaker}:</strong> {caption}</>
                  )}
                </p>
                <VoiceControls endReplay={demo ? endReplay : undefined} />
              </>
            )}
            <div className="playback-controls">
              {!live && !playing && <button type="button" onClick={play}>Play fake session</button>}
              {demo && !playing && <button type="button" onClick={startLive}>Start talking</button>}
              {(live || demo) && <button type="button" onClick={() => debug.current?.showModal()}>Session details</button>}
            </div>
          </div>
          <TutorLedge demo={demo} active={ladder.activePersona} recordedSpeech={playing && lastLine?.who === "socrates"} />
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
