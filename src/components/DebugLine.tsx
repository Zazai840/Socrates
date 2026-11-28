"use client";

import type { Line } from "@/fake-session";
import { useStage } from "@/stage/stage-store";

/**
 * A plain debug readout of the stage store, until Builder B's stage UI shows
 * Thought Bubbles and Choice cards properly.
 */
export function DebugLine({ lastLine }: { lastLine: Line | null }) {
  const { thoughtBubble, choices } = useStage();
  const options = choices?.options
    .map((option) => `${option.id}) ${option.label}`)
    .join(" · ");

  return (
    <dl className="debug-line" aria-label="Debug">
      <div>
        <dt>Last line</dt>
        <dd data-testid="debug-last-line">
          {lastLine
            ? `${lastLine.who === "student" ? "Student" : "Socrates"}: ${lastLine.text}`
            : "-"}
        </dd>
      </div>
      <div>
        <dt>Thought Bubble</dt>
        <dd data-testid="debug-thought-bubble">{thoughtBubble?.text ?? "-"}</dd>
      </div>
      <div>
        <dt>Choices</dt>
        <dd data-testid="debug-choices">
          {choices ? `${choices.question} → ${options}` : "-"}
        </dd>
      </div>
    </dl>
  );
}
