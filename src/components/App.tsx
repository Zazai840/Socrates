"use client";

import { useEffect, useRef, useState } from "react";
import { dispatch } from "@/dispatcher";
import { fakeSession, playFakeSession, type Line } from "@/fake-session";
import { sketching } from "@/pacing/sketching";
import { stageStore, useStage } from "@/stage/stage-store";
import { goalNotesContext } from "@/stage/goal-notes";
import { useSpokenText, useTypedOut } from "@/voice/spoken-text";
import { sendContext } from "@/voice/student-input";
import { useVoice, voiceBridge } from "@/voice/voice-bridge";
import { whiteboard } from "@/whiteboard";
import { DebugLine } from "./DebugLine";
import { GoalPlan } from "./GoalPlan";
import { StartScreen } from "./StartScreen";
import { TutorLedge } from "./TutorLedge";
import { VoiceControls } from "./VoiceControls";
import { Whiteboard } from "./Whiteboard";

/** Replay typing pace for Socrates' bubble: about 18 characters a second, like speech. */
const DEMO_MS_PER_CHAR = 55;

/** Playback speed from the page URL, e.g. `/?speed=10` for quick checks. */
function speedFromUrl(): number {
  const speed = Number(new URLSearchParams(window.location.search).get("speed"));
  return speed > 0 ? speed : 1;
}

export function App() {
  const { ladder } = useStage();
  const { status, error, replyText, spokenChunk, replyStreaming } = useVoice();
  const [demo, setDemo] = useState(false);
  const live = status !== "disconnected";
  const debug = useRef<HTMLDialogElement>(null);
  const [playing, setPlaying] = useState(false);
  const [lastLine, setLastLine] = useState<Line | null>(null);
  const playback = useRef<AbortController | null>(null);
  const [replaySpeed, setReplaySpeed] = useState(1);
  const spoken = useSpokenText();
  const typedOut = useTypedOut(demo && lastLine?.who === "socrates" ? lastLine.text : "", DEMO_MS_PER_CHAR / replaySpeed);

  useEffect(() => () => {
    playback.current?.abort();
    if (voiceBridge.getState().status !== "disconnected") void voiceBridge.end();
  }, []);

  // Live lines feed the Goal card while Socrates probes for the Goal, and
  // Socrates hears what is already known so he asks only about what is missing.
  useEffect(() => {
    const offStudent = voiceBridge.onStudentStoppedTalking(({ transcript }) => {
      const before = stageStore.getState().goalNotes;
      stageStore.noteGoalTalk("student", transcript);
      const { goalNotes, ladder } = stageStore.getState();
      const changed = JSON.stringify(goalNotes) !== JSON.stringify(before);
      const note = ladder.step === "goal" && changed && goalNotesContext(goalNotes);
      if (note) sendContext(note);
    });
    const offSocrates = voiceBridge.onSocratesLine(({ text }) => stageStore.noteGoalTalk("socrates", text));
    return () => {
      offStudent();
      offSocrates();
    };
  }, []);

  function startLive() {
    if (playback.current || voiceBridge.getState().status !== "disconnected") return;
    stageStore.reset();
    whiteboard.reset();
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
    whiteboard.reset();
    sketching.reset();
    setLastLine(null);
    setDemo(true);
    setPlaying(true);
    const speed = speedFromUrl();
    setReplaySpeed(speed);
    try {
      await playFakeSession(fakeSession, {
        dispatch,
        speed,
        signal: controller.signal,
        onLine: (line) => {
          setLastLine(line);
          stageStore.noteGoalTalk(line.who, line.text);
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
    whiteboard.reset();
    setDemo(false);
    setLastLine(null);
    stageStore.reset();
  }

  const teachBack = ladder.step === "teach_back";
  const caption = demo ? lastLine?.text : spokenChunk || replyText;
  const studentLine = demo && lastLine?.who === "student";
  // Socrates' bubble fills in as he speaks (live) or at speaking pace (replay).
  const socratesLine = studentLine || teachBack ? "" : demo ? typedOut : spoken;

  return (
    <main className="stage" aria-label="Socratic Whiteboard Tutor">
      <section className="stage-frame" aria-label="Whiteboard stage">
        <div className="stage-surface">
          {live || demo ? <Whiteboard /> : <StartScreen onStart={startLive} />}
          {(live || demo) && <GoalPlan />}
          <TutorLedge speech={socratesLine ?? ""} streaming={!demo && replyStreaming && !spokenChunk} demo={demo} active={ladder.activePersona} recordedSpeech={playing && lastLine?.who === "socrates"} />
        </div>
        <footer className="stage-ledge">
          <div className="session-controls">
            {error && !demo && <p role="alert" className="voice-error" data-testid="voice-error">{error.message}</p>}
            {(live || demo) && (
              <>
                {studentLine && !teachBack && <p className="session-caption"><strong>Student</strong> {caption}</p>}
                {teachBack && <p className="session-caption">Socrates is listening while you teach Socrates Jr.</p>}
                <VoiceControls endReplay={demo ? endReplay : undefined} />
              </>
            )}
            <div className="playback-controls">
              {!live && !playing && <button type="button" onClick={play}>Play fake session</button>}
              {demo && !playing && <button type="button" onClick={startLive}>Start talking</button>}
              {(live || demo) && <button type="button" onClick={() => debug.current?.showModal()}>Session details</button>}
            </div>
          </div>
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
