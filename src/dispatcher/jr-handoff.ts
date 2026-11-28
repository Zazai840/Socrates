/**
 * Spike switch for the silent Socrates Jr. turn (#10): with `?jr-handoff=1` in
 * the page URL, the stand-in Help Ladder answers every report_answer with a
 * Move that hands off to Socrates Jr. Without the flag nothing changes.
 *
 * The instruction already uses the spec's fallback (a) wording, so the agent
 * is told explicitly to stay silent and speak only through jr_says. Remove
 * this file when Builder B's Help Ladder (#18) lands.
 */
import type { Move, ReportAnswerArgs } from "@/contract";

export function jrHandoffEnabled(): boolean {
  if (typeof window === "undefined") return false;
  return new URLSearchParams(window.location.search).get("jr-handoff") === "1";
}

export function jrHandoffMove({ concept }: ReportAnswerArgs): Move {
  return {
    step: "teach_back",
    active_persona: "jr",
    instruction:
      "Socrates Jr. is now the Active Persona. Respond only with a jr_says call and say nothing: " +
      "no spoken words at all. In the jr_says text, write one short, curious question " +
      `(under 12 words) that Socrates Jr. asks the Student about "${concept}".`,
  };
}
