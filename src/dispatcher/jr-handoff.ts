/**
 * Spike switch for the silent Socrates Jr. turn (#10): with `?jr-handoff` in
 * the page URL, the stand-in Help Ladder answers every report_answer with a
 * Move that hands off to Socrates Jr. Without the flag nothing changes.
 *
 *   ?jr-handoff=1   a plain handoff: the instruction asks for a jr_says call,
 *                   nothing more. Try this first.
 *   ?jr-handoff=a   the spec's fallback (a): the instruction also says
 *                   "respond only with a jr_says call and say nothing".
 *
 * Remove this file when Builder B's Help Ladder (#18) lands.
 */
import type { Move, ReportAnswerArgs } from "@/contract";
import { instructionFor } from "@/teaching/instructions";

export type JrHandoffMode = "plain" | "fallback-a";

/** The handoff mode from the page URL, or null when the spike is off. */
export function jrHandoffMode(): JrHandoffMode | null {
  if (typeof window === "undefined") return null;
  const flag = new URLSearchParams(window.location.search).get("jr-handoff");
  if (flag === "1") return "plain";
  if (flag === "a") return "fallback-a";
  return null;
}

export function jrHandoffMove(
  { concept, summary }: ReportAnswerArgs,
  mode: JrHandoffMode,
): Move {
  const ask =
    "write one short, curious question (under 12 words) that Socrates Jr. " +
    `asks the Student about "${concept}".`;
  return {
    step: "teach_back",
    active_persona: "jr",
    instruction: instructionFor("teach_back", { concept, summary }) + " " + (
      mode === "plain"
        ? `Socrates Jr. is now the Active Persona. Call jr_says: in its text, ${ask}`
        : "Socrates Jr. is now the Active Persona. Respond only with a jr_says call and say nothing: " +
          `no spoken words at all. In the jr_says text, ${ask}`),
  };
}
