/**
 * The stage store: what the stage UI shows, outside React so the dispatcher
 * can write to it from anywhere. Stage components subscribe with `useStage()`.
 */
import { useSyncExternalStore } from "react";
import type { ShowChoicesArgs } from "@/contract";
import { initialLadder, type LadderState } from "@/help-ladder";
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
  /** Parts of the Goal agreed so far, while Socrates is still settling it. */
  goalPoints: string[];
};

const initialState: StageState = {
  ladder: initialLadder, thoughtBubble: null, multipleChoice: null, goalPoints: [],
};

let state = initialState;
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

  addGoalPoint(text: string) {
    const point = text.trim();
    if (point && !state.goalPoints.includes(point)) update({ goalPoints: [...state.goalPoints, point] });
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
