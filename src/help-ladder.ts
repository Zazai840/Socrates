import type { Move, Persona, ReportAnswerArgs, SetGoalArgs, Step, Verdict } from "@/contract";
import { instructionFor } from "./teaching/instructions";

export type LadderState = SetGoalArgs & {
  step: Step;
  activePersona: Persona;
  /** Number of completed Concepts, also the index of the current one. */
  conceptIndex: number;
  revealCount: number;
};

export const initialLadder: LadderState = {
  goal: "", depth: "", concepts: [], conceptIndex: 0, revealCount: 0,
  step: "goal", activePersona: "socrates",
};

export type LadderEvent =
  | { type: "set_goal"; args: SetGoalArgs }
  | { type: "report_answer"; args: ReportAnswerArgs };

function answerStep(state: LadderState, verdict: Verdict): Step {
  const correct = verdict === "correct";
  switch (state.step) {
    case "goal":
    case "done":
      return state.step;
    case "diagnose":
    case "next_concept": // This Move already asked the new Diagnose question.
      return "challenge";
    case "challenge":
      return correct ? "teach_back" : "nudge";
    case "nudge":
      return correct ? "teach_back" : "multiple_choice";
    case "multiple_choice":
      return correct ? "teach_back" : "reveal";
    case "reveal":
      return "retest";
    case "retest":
      return correct || state.revealCount >= 2 ? "teach_back" : "reveal";
    case "teach_back":
      return correct ? "stretch" : "nudge";
    case "stretch":
      return state.conceptIndex + 1 < state.concepts.length ? "next_concept" : "done";
  }
}

export function next(previous: LadderState, event: LadderEvent): { state: LadderState; move: Move } {
  let state = previous;
  if (event.type === "set_goal" && previous.step === "goal" && event.args.concepts.length) {
    state = { ...initialLadder, ...event.args, step: "diagnose" };
  }
  if (event.type === "report_answer") {
    const step = answerStep(previous, event.args.verdict);
    const finishedConcept = previous.step === "stretch";
    state = {
      ...previous, step,
      activePersona: step === "teach_back" ? "jr" : "socrates",
      conceptIndex: previous.conceptIndex + Number(finishedConcept),
      revealCount: finishedConcept ? 0 : previous.revealCount + Number(step === "reveal"),
    };
  }
  return {
    state,
    move: {
      step: state.step,
      active_persona: state.activePersona,
      instruction: instructionFor(state.step, {
        concept: state.step === "done" ? state.concepts.at(-1) : state.concepts[state.conceptIndex],
        previousConcept: previous.concepts[previous.conceptIndex],
        summary: event.type === "report_answer" ? event.args.summary : undefined,
        revealCount: state.revealCount,
      }),
    },
  };
}
