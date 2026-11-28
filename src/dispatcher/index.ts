/**
 * The app's dispatcher, wired to today's handlers. Swap a route here when its
 * real handler lands:
 *   - set_goal, report_answer -> Builder B's Help Ladder (#18)
 */
import type { Move } from "@/contract";
import { stageStore } from "@/stage/stage-store";
import { whiteboard } from "@/whiteboard";
import { createDispatcher, DroppedCall } from "./dispatcher";
import { jrHandoffMode, jrHandoffMove } from "./jr-handoff";

export { createDispatcher, Declined, DroppedCall } from "./dispatcher";
export type { Dispatch, Route, Routes, ToolReply } from "./dispatcher";

/** The fixed reply to set_goal and report_answer until the Help Ladder lands. */
export const STAND_IN_MOVE: Move = {
  step: "diagnose",
  active_persona: "socrates",
  instruction:
    "Stand-in Move: ask the Student what they already know about the current Concept.",
};

export const dispatch = createDispatcher({
  set_goal: { to: "help ladder (stand-in)", handle: () => STAND_IN_MOVE },
  report_answer: {
    to: "help ladder (stand-in)",
    // `?jr-handoff=1` (or `=a`) hands off to Socrates Jr. for the silent-turn spike (#10).
    handle: (args) => {
      const mode = jrHandoffMode();
      return mode ? jrHandoffMove(args, mode) : STAND_IN_MOVE;
    },
  },
  draw: { to: "renderer", handle: ({ diagram }) => whiteboard.draw(diagram) },
  mark_gap: {
    to: "renderer",
    handle: ({ target, label }) => {
      const gapId = whiteboard.markGap(target, label);
      if (!gapId) {
        // Not an error for the agent: retrying cannot help, so it carries on.
        throw new DroppedCall(
          `no node or edge "${target}" on the Whiteboard`,
          `No node or edge "${target}" on the Whiteboard; Gap not marked. Carry on.`,
        );
      }
      return { gap_id: gapId };
    },
  },
  close_gap: {
    to: "renderer",
    handle: ({ gap_id }) => {
      if (!whiteboard.closeGap(gap_id)) throw new DroppedCall(`no Gap "${gap_id}"`);
    },
  },
  show_choices: {
    to: "stage store",
    handle: (args) => stageStore.showMultipleChoice(args),
  },
  jr_says: {
    to: "stage store",
    handle: ({ text }) => stageStore.showThoughtBubble(text),
  },
});
