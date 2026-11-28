"use client";

import { SPEAKER, type Line } from "@/fake-session";
import { useStage } from "@/stage/stage-store";

/**
 * A plain debug readout of the stage store, until Builder B's stage UI shows
 * Thought Bubbles and the Multiple Choice properly.
 */
export function DebugLine({ lastLine }: { lastLine: Line | null }) {
  const { ladder, thoughtBubble, choices } = useStage();
  const options = choices?.options
    .map((option) => `${option.id}) ${option.label}`)
    .join(" · ");

  return (
    <dl className="debug-line" aria-label="Debug">
      <div>
        <dt>Step / Active Persona</dt>
        <dd>{ladder.step} / {ladder.activePersona}</dd>
      </div>
      <div>
        <dt>Last line</dt>
        <dd data-testid="debug-last-line">
          {lastLine ? `${SPEAKER[lastLine.who]}: ${lastLine.text}` : "-"}
        </dd>
      </div>
      <div>
        <dt>Thought Bubble</dt>
        <dd data-testid="debug-thought-bubble">{thoughtBubble?.text ?? "-"}</dd>
      </div>
      <div>
        <dt>Multiple Choice</dt>
        <dd data-testid="debug-choices">
          {choices ? `${choices.question} → ${options}` : "-"}
        </dd>
      </div>
    </dl>
  );
}
