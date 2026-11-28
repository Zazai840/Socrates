import type { Step } from "../contract";
import words from "./words.json";

type InstructionContext = {
  concept?: string | null;
  summary?: string | null;
  revealCount?: number;
  previousConcept?: string | null;
};

export function instructionFor(step: Step, context: InstructionContext = {}): string {
  const { concept, summary, revealCount = 0, previousConcept } = context;
  const template = step === "reveal" && revealCount >= 2 ? words.secondReveal : words.steps[step];

  return [
    template,
    previousConcept && step === "next_concept" && `Previous Concept: ${JSON.stringify(previousConcept)}`,
    concept && `Current Concept: ${JSON.stringify(concept)}`,
    summary && `Student's last answer: ${JSON.stringify(summary)}`,
  ].filter(Boolean).join("\n");
}

// Builder A's voice bridge uses these two strings as session overrides.
export const firstMessage = words.firstMessage;
export const systemPrompt = [
  ...words.systemPrompt,
  words.jrVoice,
  words.steps.goal,
].join("\n\n");
