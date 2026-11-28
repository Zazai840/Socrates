/**
 * The Contract between the voice agent and the app: the seven client tools,
 * their arguments and their replies.
 *
 * This file is the source of truth for the Contract (copied from issue #7 and
 * both builder briefs). Change it here, and only by agreement between
 * Builder A and Builder B.
 *
 * Calls marked "reply" wait for the app's answer; the rest are fire-and-forget.
 *
 *   set_goal({ goal, depth, concepts })          // reply: Move
 *   report_answer({ concept, verdict, summary }) // reply: Move
 *   draw({ diagram })                            // fire-and-forget
 *   mark_gap({ target, label })                  // reply: { gap_id }
 *   close_gap({ gap_id })                        // fire-and-forget
 *   show_choices({ question, options })          // fire-and-forget
 *   jr_says({ text })                            // fire-and-forget
 *
 * From the app to the agent: typed Student text and Multiple Choice clicks go
 * in as user messages (a click becomes "I pick B: <label>"); state the agent
 * should know without replying to goes in as a contextual update.
 */

export type Diagram = {
  /** Same id = merge into that diagram; new id = new diagram. */
  id: string;
  /** "tutor" only during Nudge and Reveal. */
  author: "student" | "tutor";
  nodes: {
    id: string;
    label: string;
    kind: "box" | "circle" | "text" | "icon";
    icon?: string;
    color?: "neutral" | "blue" | "green" | "red" | "yellow";
    emphasis?: boolean;
  }[];
  edges: {
    id: string;
    from: string;
    to: string;
    label?: string;
    style: "solid" | "dashed";
  }[];
};

export type Move = {
  step:
    | "goal"
    | "diagnose"
    | "challenge"
    | "nudge"
    | "multiple_choice"
    | "reveal"
    | "retest"
    | "teach_back"
    | "stretch"
    | "next_concept"
    | "done";
  active_persona: "socrates" | "jr";
  /** What the agent must do next, written by Builder B. */
  instruction: string;
};

export type DiagramNode = Diagram["nodes"][number];
export type DiagramEdge = Diagram["edges"][number];
export type Step = Move["step"];
export type Persona = Move["active_persona"];
export type Verdict = ReportAnswerArgs["verdict"];

export type SetGoalArgs = { goal: string; depth: string; concepts: string[] };
export type ReportAnswerArgs = {
  concept: string;
  verdict: "correct" | "wrong";
  /** One-line paraphrase of the Student. */
  summary: string;
};
export type DrawArgs = { diagram: Diagram };
export type MarkGapArgs = {
  /** Node or edge id. */
  target: string;
  label: string;
};
export type CloseGapArgs = { gap_id: string };
export type ShowChoicesArgs = {
  question: string;
  options: { id: string; label: string }[];
};
export type JrSaysArgs = { text: string };

export type MarkGapReply = { gap_id: string };

/** Each client tool's arguments, by tool name. */
export type ToolArgs = {
  set_goal: SetGoalArgs;
  report_answer: ReportAnswerArgs;
  draw: DrawArgs;
  mark_gap: MarkGapArgs;
  close_gap: CloseGapArgs;
  show_choices: ShowChoicesArgs;
  jr_says: JrSaysArgs;
};

/** Each client tool's reply, by tool name; `void` means fire-and-forget. */
export type ToolReplies = {
  set_goal: Move;
  report_answer: Move;
  draw: void;
  mark_gap: MarkGapReply;
  close_gap: void;
  show_choices: void;
  jr_says: void;
};

export type ToolName = keyof ToolArgs;

export const TOOL_NAMES = [
  "set_goal",
  "report_answer",
  "draw",
  "mark_gap",
  "close_gap",
  "show_choices",
  "jr_says",
] as const satisfies readonly ToolName[];
