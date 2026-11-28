import { useEffect, useRef } from "react";
import type { Persona } from "@/contract";
import { stageStore, useStage } from "@/stage/stage-store";
import { pickMultipleChoice } from "@/voice/student-input";
import { useVoice, voiceBridge } from "@/voice/voice-bridge";

function Egg({ persona }: { persona: Persona }) {
  const glasses = persona === "socrates";
  return (
    <svg viewBox="0 -5 100 107" aria-hidden="true">
      <path
        d="M50 3C75 3 96 29 96 57C96 82 77 99 50 99S4 82 4 57C4 29 25 3 50 3Z"
        fill={glasses ? "var(--socrates-blue)" : "var(--jr)"}
      />
      {!glasses && (
        <path d="M45 5Q42 0 44 -3Q45 1 50 3Q52 -1 56 -2Q54 1 53 4"
          fill="#946a30" />
      )}
      <g transform="translate(59 39) rotate(-15)">
        {glasses && (
          <g fill="none" stroke="var(--ink)" strokeWidth="3">
            <circle cx="-13" r="12" />
            <circle cx="14" r="11" />
            <path d="M-1 0Q1 -2 3 0" />
          </g>
        )}
        <g className="tutor-eyes" fill={glasses ? "#fff" : "var(--ink)"}>
          <rect x="-17" y="-8" width="8" height="16" rx="4" transform="rotate(-9 -13 0)" />
          <rect x="11" y="-8" width="6" height="15" rx="3" transform="rotate(-9 14 0)" />
        </g>
      </g>
    </svg>
  );
}

export function TutorLedge({ active, recordedSpeech, demo, speech, streaming }: { speech: string; streaming: boolean; active: Persona; recordedSpeech: boolean; demo: boolean }) {
  const { isSpeaking, status } = useVoice();
  const { thoughtBubble, multipleChoice } = useStage();
  const bob = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const body = bob.current;
    if (!body || !isSpeaking || active !== "socrates") return;
    let frame = requestAnimationFrame(function tick() {
      body.style.setProperty("--volume", String(voiceBridge.getOutputVolume()));
      frame = requestAnimationFrame(tick);
    });
    return () => {
      cancelAnimationFrame(frame);
      body.style.removeProperty("--volume");
    };
  }, [active, isSpeaking]);

  useEffect(() => voiceBridge.onStudentStoppedTalking(({ transcript }) => {
    stageStore.clearSelectedChoice(transcript);
  }), []);

  return (
    <aside className="tutor-ledge" aria-label="Tutors">
      <div className="dialogue" data-speaker={active} aria-live="polite" aria-relevant="additions text">
        {active === "jr" && thoughtBubble ? (
          <div className="speech-bubble junior-bubble" aria-atomic="true">
            {thoughtBubble.text}
          </div>
        ) : multipleChoice && (demo || status === "connected") ? (
          <section className="choice-group" aria-labelledby="choice-question">
            <h2 className="speech-bubble choice-question" id="choice-question">{multipleChoice.question}</h2>
            <div className="choice-panel">
              {multipleChoice.options.map((option) => (
                <button type="button" key={option.id} onClick={() => {
                  if (demo) stageStore.clearMultipleChoice();
                  else pickMultipleChoice(option);
                }}>
                  <span className="choice-key">{option.id}</span>
                  {option.label}
                </button>
              ))}
            </div>
          </section>
        ) : active === "socrates" && speech ? (
          <div className="speech-bubble" aria-atomic="true" aria-busy={streaming}>
            {speech}
          </div>
        ) : null}
      </div>
      <div className="tutor-pair" data-speaker={active}>
        <div className="tutor" data-active={active === "socrates"} role="img"
          aria-label={active === "socrates" ? "Socrates, active tutor" : "Socrates"}>
          <div className="tutor-drift">
            <div className="tutor-bob" ref={bob} data-recorded-speech={active === "socrates" && recordedSpeech}>
              <Egg persona="socrates" />
            </div>
          </div>
        </div>
        <div className="tutor tutor-jr" data-active={active === "jr"} role="img"
          aria-label={active === "jr" ? "Socrates Jr., active tutor" : "Socrates Jr."}>
          <div className="tutor-drift">
            <div key={thoughtBubble?.id ?? "quiet"} className={thoughtBubble ? "jr-hop" : undefined}>
              <Egg persona="jr" />
            </div>
          </div>
        </div>
      </div>
    </aside>
  );
}
