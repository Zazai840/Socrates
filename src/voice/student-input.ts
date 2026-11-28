/**
 * What the Student sends to the agent without speaking, plus the contextual
 * update helper for the stage UI. All go through the voice bridge and are
 * dropped (return false) when no session is connected.
 *
 *   sendTypedLine(text)   a typed line; a Student turn, answered like speech
 *   pickMultipleChoice(option)
 *                         a Multiple Choice click; sends "I pick B: <label>"
 *                         and clears the Multiple Choice from the stage
 *   sendContext(text)     state the agent should know without replying, e.g.
 *                         "The Student is looking at the Goal checklist"
 */
import type { ShowChoicesArgs } from "@/contract";
import { stageStore } from "@/stage/stage-store";
import { voiceBridge } from "./voice-bridge";

export type MultipleChoiceOption = ShowChoicesArgs["options"][number];

export function sendTypedLine(text: string): boolean {
  const line = text.trim();
  if (!line) return false;
  return voiceBridge.sendUserMessage(line);
}

export function pickMultipleChoice(option: MultipleChoiceOption): boolean {
  const sent = voiceBridge.sendUserMessage(`I pick ${option.id}: ${option.label}`);
  if (sent) stageStore.clearMultipleChoice();
  return sent;
}

export function sendContext(text: string): boolean {
  return voiceBridge.sendContextualUpdate(text);
}
