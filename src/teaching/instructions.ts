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

export function sessionWords(source: typeof words) {
  return {
    firstMessage: source.firstMessage,
    systemPrompt: [...source.systemPrompt, source.jrVoice, source.steps.goal].join("\n\n"),
  };
}

export const { firstMessage, systemPrompt } = sessionWords(words);
