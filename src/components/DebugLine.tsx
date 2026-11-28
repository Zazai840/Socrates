"use client";

import { SPEAKER, type Line } from "@/fake-session";
import { useStage } from "@/stage/stage-store";
import { pickMultipleChoice } from "@/voice/student-input";
import { useVoice } from "@/voice/voice-bridge";

/**
 * A plain debug readout of the stage store, until Builder B's stage UI shows
 * Thought Bubbles and the Multiple Choice properly. The Multiple Choice options are
 * clickable in a live session and send "I pick B: <label>".
 */
export function DebugLine({ lastLine }: { lastLine: Line | null }) {
  const { ladder, thoughtBubble, multipleChoice } = useStage();
  const { status, replyText } = useVoice();
  const connected = status === "connected";

  return (
    <dl className="debug-line" aria-label="Debug">
      <div>
        <dt>Step / Active Persona</dt>
        <dd>{ladder.step} / {ladder.activePersona}</dd>
      </div>
      <div>
        <dt>Last line</dt>
        <dd data-testid="debug-last-line">
          {lastLine ? `${SPEAKER[lastLine.who]}: ${lastLine.text}` : replyText ? `Socrates: ${replyText}` : "-"}
        </dd>
      </div>
      <div>
        <dt>Thought Bubble</dt>
        <dd data-testid="debug-thought-bubble">{thoughtBubble?.text ?? "-"}</dd>
      </div>
      <div>
        <dt>Multiple Choice</dt>
        <dd className="debug-multiple-choice" data-testid="debug-multiple-choice">
          {multipleChoice ? (
            <>
              <span>{multipleChoice.question} →</span>
              {multipleChoice.options.map((option) => (
                <button
                  key={option.id}
                  type="button"
                  className="debug-option"
                  disabled={!connected}
                  title={connected ? undefined : "Start a session to answer"}
                  onClick={() => pickMultipleChoice(option)}
                >
                  {option.id}) {option.label}
                </button>
              ))}
            </>
          ) : (
            "-"
          )}
        </dd>
      </div>
    </dl>
  );
}
