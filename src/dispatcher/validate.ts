/**
 * Loose argument validation for the seven client tools.
 *
 * "Loose" means: required fields must be present with the right type and
 * enum values, but extra fields are ignored, and a nested object or list that
 * arrives as a JSON string (as some voice-agent tool setups send it) is
 * parsed first. Anything else is reported as an error for the dispatcher to
 * log and drop.
 */
import type {
  Diagram,
  DiagramEdge,
  DiagramNode,
  ReportAnswerArgs,
  ToolArgs,
  ToolName,
} from "@/contract";

export type Parsed<T> = { ok: true; args: T } | { ok: false; error: string };

type Obj = Record<string, unknown>;

class Invalid extends Error {}

function fail(message: string): never {
  throw new Invalid(message);
}

/** Accept a value that may have been sent as a JSON string. */
function decoded(value: unknown): unknown {
  if (typeof value !== "string") return value;
  const trimmed = value.trim();
  if (!trimmed.startsWith("{") && !trimmed.startsWith("[")) return value;
  try {
    return JSON.parse(trimmed);
  } catch {
    return value;
  }
}

function object(value: unknown, path: string): Obj {
  const v = decoded(value);
  if (typeof v !== "object" || v === null || Array.isArray(v)) {
    fail(`${path} must be an object`);
  }
  return v as Obj;
}

function list(value: unknown, path: string): unknown[] {
  const v = decoded(value);
  if (!Array.isArray(v)) fail(`${path} must be a list`);
  return v;
}

function text(o: Obj, key: string, path: string): string {
  const v = o[key];
  if (typeof v !== "string") fail(`${path}.${key} must be a string`);
  return v;
}

function optionalText(o: Obj, key: string, path: string): string | undefined {
  return o[key] === undefined ? undefined : text(o, key, path);
}

function oneOf<T extends string>(
  o: Obj,
  key: string,
  allowed: readonly T[],
  path: string,
): T {
  const v = o[key];
  if (typeof v !== "string" || !allowed.includes(v as T)) {
    fail(`${path}.${key} must be one of ${allowed.join(", ")}`);
  }
  return v as T;
}

function optionalOneOf<T extends string>(
  o: Obj,
  key: string,
  allowed: readonly T[],
  path: string,
): T | undefined {
  return o[key] === undefined ? undefined : oneOf(o, key, allowed, path);
}

/**
 * Every value of a Contract string union, checked by the compiler: a value
 * missing from or added to the Contract fails the typecheck here.
 */
function allOf<T extends string>(values: Record<T, true>): readonly T[] {
  return Object.keys(values) as T[];
}

const NODE_KINDS = allOf<DiagramNode["kind"]>({
  box: true,
  circle: true,
  text: true,
  icon: true,
});
const COLORS = allOf<NonNullable<DiagramNode["color"]>>({
  neutral: true,
  blue: true,
  green: true,
  red: true,
  yellow: true,
});
const EDGE_STYLES = allOf<DiagramEdge["style"]>({ solid: true, dashed: true });
const AUTHORS = allOf<Diagram["author"]>({ student: true, tutor: true });
const VERDICTS = allOf<ReportAnswerArgs["verdict"]>({
  correct: true,
  wrong: true,
});

function node(value: unknown, path: string): DiagramNode {
  const o = object(value, path);
  const emphasis = o.emphasis;
  if (emphasis !== undefined && typeof emphasis !== "boolean") {
    fail(`${path}.emphasis must be true or false`);
  }
  return {
    id: text(o, "id", path),
    label: text(o, "label", path),
    kind: oneOf(o, "kind", NODE_KINDS, path),
    icon: optionalText(o, "icon", path),
    color: optionalOneOf(o, "color", COLORS, path),
    emphasis,
  };
}

function edge(value: unknown, path: string): DiagramEdge {
  const o = object(value, path);
  return {
    id: text(o, "id", path),
    from: text(o, "from", path),
    to: text(o, "to", path),
    label: optionalText(o, "label", path),
    style: oneOf(o, "style", EDGE_STYLES, path),
  };
}

function diagram(value: unknown, path: string): Diagram {
  const o = object(value, path);
  return {
    id: text(o, "id", path),
    author: oneOf(o, "author", AUTHORS, path),
    nodes: list(o.nodes, `${path}.nodes`).map((n, i) =>
      node(n, `${path}.nodes[${i}]`),
    ),
    edges: list(o.edges, `${path}.edges`).map((e, i) =>
      edge(e, `${path}.edges[${i}]`),
    ),
  };
}

const parsers: { [K in ToolName]: (args: Obj) => ToolArgs[K] } = {
  set_goal: (a) => ({
    goal: text(a, "goal", "args"),
    depth: text(a, "depth", "args"),
    concepts: list(a.concepts, "args.concepts").map((c, i) => {
      if (typeof c !== "string") fail(`args.concepts[${i}] must be a string`);
      return c;
    }),
  }),
  report_answer: (a) => ({
    concept: text(a, "concept", "args"),
    verdict: oneOf(a, "verdict", VERDICTS, "args"),
    summary: text(a, "summary", "args"),
  }),
  draw: (a) => ({ diagram: diagram(a.diagram, "args.diagram") }),
  mark_gap: (a) => ({
    target: text(a, "target", "args"),
    label: text(a, "label", "args"),
  }),
  close_gap: (a) => ({ gap_id: text(a, "gap_id", "args") }),
  show_choices: (a) => ({
    question: text(a, "question", "args"),
    options: list(a.options, "args.options").map((opt, i) => {
      const path = `args.options[${i}]`;
      const o = object(opt, path);
      return { id: text(o, "id", path), label: text(o, "label", path) };
    }),
  }),
  jr_says: (a) => ({ text: text(a, "text", "args") }),
};

export function isToolName(name: unknown): name is ToolName {
  return typeof name === "string" && Object.hasOwn(parsers, name);
}

/** Check one tool call's arguments; never throws. */
export function parseArgs<K extends ToolName>(
  name: K,
  args: unknown,
): Parsed<ToolArgs[K]> {
  try {
    return { ok: true, args: parsers[name](object(args, "args")) };
  } catch (error) {
    if (error instanceof Invalid) return { ok: false, error: error.message };
    return { ok: false, error: String(error) };
  }
}
