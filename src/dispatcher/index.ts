import { next, type LadderEvent } from "@/help-ladder";
import { stageStore } from "@/stage/stage-store";
import { whiteboard } from "@/whiteboard";
import { createDispatcher, DroppedCall } from "./dispatcher";
import { jrHandoffMode, jrHandoffMove } from "./jr-handoff";

export { createDispatcher, Declined, DroppedCall } from "./dispatcher";
export type { Dispatch, Route, Routes, ToolReply } from "./dispatcher";

function advance(event: LadderEvent) {
  const previous = stageStore.getState().ladder;
  // While the Goal is being agreed, each report_answer names one settled part of it.
  if (event.type === "report_answer" && previous.step === "goal") stageStore.addGoalPoint(event.args.summary);
  const concept = previous.concepts[previous.conceptIndex];
  if (event.type === "report_answer" && concept && event.args.concept !== concept) {
    console.warn("[help ladder] applying answer to current Concept", {
      reported: event.args.concept, current: concept,
    });
  }
  const handoff = event.type === "report_answer" ? jrHandoffMode() : null;
  if (event.type === "report_answer" && handoff) {
    const move = jrHandoffMove({ ...event.args, concept: concept ?? event.args.concept }, handoff);
    stageStore.applyMove({ ...previous, step: move.step, activePersona: move.active_persona });
    return move;
  }
  const { state, move } = next(previous, event);
  stageStore.applyMove(state);
  return move;
}

export const dispatch = createDispatcher({
  set_goal: { to: "help ladder", handle: (args) => advance({ type: "set_goal", args }) },
  report_answer: { to: "help ladder", handle: (args) => advance({ type: "report_answer", args }) },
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
