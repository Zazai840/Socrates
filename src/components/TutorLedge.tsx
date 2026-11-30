import { useEffect, useRef } from "react";
import type { Persona } from "@/contract";
import { stageStore, useStage } from "@/stage/stage-store";
import { pickMultipleChoice } from "@/voice/student-input";
import { useVoice, voiceBridge } from "@/voice/voice-bridge";

/** Socrates' beard: rows of curls [cx, cy, r] tapering to a curled tip. */
const BEARD_CURLS: [number, number, number][] = [
  [-18, 6, 7], [-9, 6, 7], [0, 6, 7], [9, 6, 7], [18, 6, 7],
  [-13.5, 15, 7.5], [-4.5, 15, 7.5], [4.5, 15, 7.5], [13.5, 15, 7.5],
  [-9, 24, 7], [0, 24, 7], [9, 24, 7],
  [-4.5, 32, 6], [4.5, 32, 6],
  [0, 38.5, 4.5],
];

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
      {glasses ? (
        // Socrates: a long curly beard under a curled moustache and a calm smile.
        <>
          <g transform="translate(58 57) rotate(-8)">
            <g fill="#d7e0ee">
              {BEARD_CURLS.map(([cx, cy, r]) => <circle key={`${cx},${cy}`} cx={cx} cy={cy} r={r} />)}
            </g>
            <g fill="#f4f7fc">
              {BEARD_CURLS.map(([cx, cy, r]) => <circle key={`${cx},${cy}`} cx={cx} cy={cy - 1.5} r={r * 0.92} />)}
            </g>
            <g fill="none" stroke="#c3cfe0" strokeWidth="1.4" strokeLinecap="round">
              <path d="M-15 14a2.6 2.6 0 1 1 2.6 2.6M3 14a2.6 2.6 0 1 1 2.6 2.6M-10.5 23a2.6 2.6 0 1 1 2.6 2.6M7.5 23a2.6 2.6 0 1 1 2.6 2.6M-1.5 31a2.2 2.2 0 1 1 2.2 2.2" />
            </g>
          </g>
          <g transform="translate(58 62) rotate(-10)">
            <path d="M-4 5Q0 8 4 5" fill="none" stroke="var(--ink)" strokeWidth="2.2" strokeLinecap="round" />
            <path d="M-15 -1Q-8 -7 0 -2Q8 -7 15 -1Q9 3 0 1Q-9 3 -15 -1Z" fill="#fff" stroke="#b9c6d9" strokeWidth="1.3" strokeLinejoin="round" />
            <path d="M-14 -1Q-19 -1 -18.5 -5.5M14 -1Q19 -1 18.5 -5.5" fill="none" stroke="#fff" strokeWidth="2.6" strokeLinecap="round" />
          </g>
        </>
      ) : (
        // Jr.: rosy blush and a small smile.
        <g>
          <ellipse cx="36" cy="58" rx="6" ry="3.5" fill="#ff8a9e" opacity=".5" />
          <ellipse cx="82" cy="50" rx="5" ry="3" fill="#ff8a9e" opacity=".5" />
          <path d="M55 60Q60 65 66 58" fill="none" stroke="var(--ink)" strokeWidth="2.2" strokeLinecap="round" />
        </g>
      )}
      <g transform="translate(59 39) rotate(-15)">
        {glasses && (
          <>
            <g fill="none" stroke="#fff" strokeWidth="3.5" strokeLinecap="round">
              <path d="M-23 -15Q-14 -20 -5 -16" />
              <path d="M6 -17Q14 -21 22 -15" />
            </g>
            <g fill="none" stroke="var(--ink)" strokeWidth="3">
              <circle cx="-13" r="12" />
              <circle cx="14" r="11" />
              <path d="M-1 0Q1 -2 3 0" />
            </g>
          </>
        )}
        <g className="tutor-eyes" fill={glasses ? "#fff" : "var(--ink)"}>
          <rect x="-17" y="-8" width="8" height="16" rx="4" transform="rotate(-9 -13 0)" />
          <rect x="11" y="-8" width="6" height="15" rx="3" transform="rotate(-9 14 0)" />
          {!glasses && (
            <>
              <circle cx="-12" cy="-4" r="1.8" fill="#fff" />
              <circle cx="15" cy="-4" r="1.5" fill="#fff" />
            </>
          )}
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
