/**
 * The dispatcher: the single entry point for every client-tool call, from the
 * live voice bridge and from the fake-session player alike.
 *
 * Each tool has one route: a label naming where the call goes (shown in the
 * console) and a handler. Arguments are checked loosely first. A bad call, an
 * unknown tool or a handler error is logged and dropped: `dispatch` never
 * throws, and resolves to `undefined` for a dropped call. A handler drops a
 * call it cannot act on (say, a Gap on a node that is not there) by throwing
 * `DroppedCall`; that is logged as a warning, like a bad call. When the
 * DroppedCall carries a note for the agent, `dispatch` resolves to a
 * `Declined` with that note instead, so the agent gets a normal answer and
 * carries on rather than retrying.
 */
import type { ToolArgs, ToolName, ToolReplies } from "@/contract";
import { isToolName, parseArgs } from "./validate";

export type Route<K extends ToolName> = {
  /** Where the call is routed, for the console log, e.g. "stage store". */
  to: string;
  handle: (args: ToolArgs[K]) => ToolReplies[K] | Promise<ToolReplies[K]>;
};

export type Routes = { [K in ToolName]: Route<K> };

export type ToolReply = ToolReplies[ToolName];

export type Dispatch = (
  name: string,
  args: unknown,
) => Promise<ToolReply | Declined | undefined>;

const TAG = "[dispatcher]";

/**
 * Thrown by a handler to drop a well-formed call it cannot act on. The
 * message says why, for the console. `note`, when given, is what to tell the
 * agent instead of a reply (see `Declined`).
 */
export class DroppedCall extends Error {
  constructor(
    message: string,
    readonly note?: string,
  ) {
    super(message);
  }
}

/** A call the app did not act on, with a plain note for the agent (not an error). */
export class Declined {
  constructor(readonly note: string) {}
}

export function createDispatcher(routes: Routes): Dispatch {
  return async function dispatch(name, args) {
    if (!isToolName(name)) {
      console.warn(`${TAG} dropped call to unknown tool "${name}"`, args);
      return undefined;
    }
    return route(routes, name, args);
  };
}

async function route<K extends ToolName>(
  routes: Routes,
  name: K,
  args: unknown,
): Promise<ToolReplies[K] | Declined | undefined> {
  const parsed = parseArgs(name, args);
  if (!parsed.ok) {
    console.warn(`${TAG} dropped ${name}: ${parsed.error}`, args);
    return undefined;
  }
  const { to, handle } = routes[name];
  try {
    const reply = await handle(parsed.args);
    const shownReply = reply === undefined ? [] : ["reply:", reply];
    console.info(`${TAG} ${name} -> ${to}`, parsed.args, ...shownReply);
    return reply;
  } catch (error) {
    if (error instanceof DroppedCall) {
      console.warn(`${TAG} dropped ${name}: ${error.message}`, parsed.args);
      return error.note === undefined ? undefined : new Declined(error.note);
    }
    console.error(`${TAG} ${name} -> ${to} failed; call dropped`, error);
    return undefined;
  }
}
