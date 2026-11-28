import type { Move, ReportAnswerArgs } from "@/contract";

import { instructionFor } from "@/teaching/instructions";

/** Force a silent Teach-back on each reported answer for the live #10 spike. */
export function jrHandoffEnabled(): boolean {
  if (typeof window === "undefined") return false;
  return new URLSearchParams(window.location.search).get("jr-handoff") === "1";
}

export function jrHandoffMove({ concept, summary }: ReportAnswerArgs): Move {
  return {
    step: "teach_back",
    active_persona: "jr",
    instruction: instructionFor("teach_back", { concept, summary }),
  };
}
