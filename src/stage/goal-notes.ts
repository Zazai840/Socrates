/**
 * Goal notes: what the Student has said about their Goal so far (topic,
 * audience, depth), read from their own lines while Socrates is still probing
 * for it. A rough, live first draft: set_goal later corrects it with the
 * agreed Goal and depth.
 */
export type GoalNotes = { topic?: string; audience?: string; depth?: string };

const FILLER = /\b(?:uh+|um+|er+|erm|you know)\b,?\s*/gi;
const ASSENT = /^(?:yes|yeah|yep|sure|ok(?:ay)?|right|go ahead|sounds good|that'?s right|correct|no|nope)\b[\s.!,]*$/i;

const DEPTH = /\b(?:high[- ]level|big[- ]picture|rough(?:ly)?|basic(?:s)?|simple|intuition|intuitive|overview|in[- ]depth|deep(?:ly)?|detailed|technical|beginner|advanced|no maths?|eli5)\b/gi;
const AUDIENCE = /\b(?:(?:my|a|an|the|some)\s+)?(?:friends?|kids?|child(?:ren)?|son|daughter|students?|class(?:mates)?|team(?:mates)?|colleagues?|co-?workers?|boss|manager|parents?|mum|mom|dad|grandparents?|someone(?: else)?|anyone|people|audience|interviewers?|examiners?|myself)\b/i;

const TOPIC_LEAD = /^(?:(?:so|well|and|just|i think)\s+)*(?:i(?:'d| would)? (?:like|want|wanna) to (?:understand|know|learn|explain)(?: about)?|i(?:'m| am) curious about|tell me about|teach me(?: about)?|explain|understand|how about)\s+/i;

function clean(line: string): string {
  return line.replace(FILLER, "").replace(/\s+/g, " ").trim().replace(/[.!?,]+$/, "");
}

function capitalize(text: string): string {
  return text.charAt(0).toUpperCase() + text.slice(1);
}

function depthOf(line: string): string | undefined {
  const words = [...new Set((line.match(DEPTH) ?? []).map((word) => word.toLowerCase()))];
  return words.length ? capitalize(words.join(", ")) : undefined;
}

function audienceOf(line: string): string | undefined {
  const match = line.match(AUDIENCE);
  return match ? capitalize(match[0].toLowerCase()) : undefined;
}

function topicOf(line: string): string {
  // Keep the topic short: drop "I want to understand" and a leading "to a friend",
  // then stop at the first sentence end, "to <audience>" or ", just".
  const topic = line
    .replace(TOPIC_LEAD, "")
    .replace(/^(?:to|for)\s+(?:my|a|an|the|some)?\s*\w+(?:\s+else)?\s+/i, "")
    .split(/[.?!]\s|\s+(?:to|for)\s+(?:my|a|an|some)\s|,\s*(?:just|only|at)\b/i)[0];
  return capitalize(topic.length > 60 ? `${topic.slice(0, 57)}…` : topic);
}

/**
 * Folds one Student line into the notes. `question` is Socrates' last line,
 * used to place an answer that names no keyword (e.g. "my sister" after
 * "Who would you explain it to?").
 */
export function readGoalLine(notes: GoalNotes, line: string, question = ""): GoalNotes {
  const text = clean(line);
  if (!text || ASSENT.test(text)) return notes;

  const depth = depthOf(text);
  const audience = audienceOf(text);
  const next: GoalNotes = { ...notes, ...(depth && { depth }), ...(audience && { audience }) };

  if (!notes.topic) return { ...next, topic: topicOf(text) };
  if (depth || audience) return next;

  // No keywords: let Socrates' question decide which note this answers.
  if (/\bwho\b|\bwhom\b|explain (?:it|this|that) to/i.test(question)) return { ...next, audience: capitalize(text) };
  if (/\bdeep\b|\bdepth\b|detail|level|how much/i.test(question)) return { ...next, depth: capitalize(text) };
  return next;
}
