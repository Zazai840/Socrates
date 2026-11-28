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
  choices: ShowChoicesArgs | null;
};

const initialState: StageState = {
  ladder: initialLadder, thoughtBubble: null, choices: null,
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

  showChoices(choices: ShowChoicesArgs) {
    update({ choices });
  },

  applyMove(ladder: LadderState) {
    update({
      ladder,
      choices: null,
      thoughtBubble: ladder.activePersona === "jr" ? state.thoughtBubble : null,
    });
  },

  clearSelectedChoice(transcript: string) {
    const normalize = (line: string) => line.trim().toLowerCase().replace(/[.!]+$/, "").trim();
    const answer = normalize(transcript);
    const selected = state.choices?.options.some(({ id, label }) => {
      const letter = normalize(id);
      return [letter, `option ${letter}`, `i pick ${letter}`, normalize(label)].includes(answer);
    });
    if (selected) update({ choices: null });
  },

  clearChoices() {
    if (state.choices) update({ choices: null });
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
