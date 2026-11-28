/**
 * The stage store: what the stage UI shows, outside React so the dispatcher
 * can write to it from anywhere. Builder B's stage UI reads it with
 * `useStage()` and extends `StageState` (Active Persona, current step, Goal
 * progress, caption).
 */
import { useSyncExternalStore } from "react";
import type { ShowChoicesArgs } from "@/contract";
import { playHm } from "./hm-sound";

export type ThoughtBubble = {
  /** Increases with every Thought Bubble, so a repeated line still counts as new. */
  id: number;
  text: string;
};

export type StageState = {
  /** The latest Thought Bubble from Socrates Jr., or none yet. */
  thoughtBubble: ThoughtBubble | null;
  /** The Multiple Choice currently offered, or none. */
  multipleChoice: ShowChoicesArgs | null;
};

const initialState: StageState = { thoughtBubble: null, multipleChoice: null };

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

  showMultipleChoice(multipleChoice: ShowChoicesArgs) {
    update({ multipleChoice });
  },

  clearMultipleChoice() {
    update({ multipleChoice: null });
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
