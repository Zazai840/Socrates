/**
 * The stage store: what the stage UI shows, outside React so the dispatcher
 * can write to it from anywhere. Stage components subscribe with `useStage()`.
 */
import { useSyncExternalStore } from "react";
import type { ShowChoicesArgs } from "@/contract";
import { initialLadder, type LadderState } from "@/help-ladder";
import { readGoalLine, type GoalNotes } from "./goal-notes";
import { playHm } from "./hm-sound";

export type ThoughtBubble = {
  /** Increases with every Thought Bubble, so a repeated line still counts as new. */
  id: number;
  text: string;
};

export type StageState = {
  ladder: LadderState;
  /** The latest Thought Bubble from Socrates Jr., or none yet. */
  thoughtBubble: ThoughtBubble | null;
  /** The Multiple Choice currently offered, or none. */
  multipleChoice: ShowChoicesArgs | null;
  /** What the Student has said about the Goal while Socrates probes for it. */
  goalNotes: GoalNotes;
};

const initialState: StageState = {
  ladder: initialLadder, thoughtBubble: null, multipleChoice: null, goalNotes: {},
};

let state = initialState;
/** Socrates' last line during the Goal step, to place the Student's answer. */
let lastQuestion = "";
const listeners = new Set<() => void>();

function update(patch: Partial<StageState>) {
  state = { ...state, ...patch };
  for (const listener of listeners) listener();
}

export const stageStore = {
  getState: (): StageState => state,

  subscribe(listener: () => void): () => void {
    listeners.add(listener);
    return () => listeners.delete(listener);
  },

  showThoughtBubble(text: string) {
    update({ thoughtBubble: { id: (state.thoughtBubble?.id ?? 0) + 1, text } });
    playHm();
  },

  /** A spoken or typed line while the Goal is being agreed; later lines are ignored. */
  noteGoalTalk(who: "student" | "socrates", text: string) {
    if (state.ladder.step !== "goal") return;
    if (who === "socrates") lastQuestion = text;
    else update({ goalNotes: readGoalLine(state.goalNotes, text, lastQuestion) });
  },

  showMultipleChoice(multipleChoice: ShowChoicesArgs) {
    update({ multipleChoice });
  },

  applyMove(ladder: LadderState) {
    update({
      ladder,
      multipleChoice: null,
      thoughtBubble: ladder.activePersona === "jr" ? state.thoughtBubble : null,
    });
  },

  clearSelectedChoice(transcript: string) {
    const normalize = (line: string) => line.trim().toLowerCase().replace(/[.!]+$/, "").trim();
    const answer = normalize(transcript);
    const selected = state.multipleChoice?.options.some(({ id, label }) => {
      const letter = normalize(id);
      return [letter, `option ${letter}`, `i pick ${letter}`, normalize(label)].includes(answer);
    });
    if (selected) update({ multipleChoice: null });
  },

  clearMultipleChoice() {
    if (state.multipleChoice) update({ multipleChoice: null });
  },

  reset() {
    lastQuestion = "";
    update(initialState);
  },
};

export function useStage(): StageState {
  return useSyncExternalStore(
    stageStore.subscribe,
    stageStore.getState,
    () => initialState,
  );
}
