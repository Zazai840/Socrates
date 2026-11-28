/**
 * The dispatcher: the single entry point for every client-tool call, from the
 * live voice bridge and from the fake-session player alike.
 *
 * Each tool has one route: a label naming where the call goes (shown in the
 * console) and a handler. Arguments are checked loosely first. A bad call, an
 * unknown tool or a handler error is logged and dropped: `dispatch` never
 * throws, and resolves to `undefined` for a dropped call.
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
) => Promise<ToolReply | undefined>;

const TAG = "[dispatcher]";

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
): Promise<ToolReplies[K] | undefined> {
  const parsed = parseArgs(name, args);
  if (!parsed.ok) {
    console.warn(`${TAG} dropped ${name}: ${parsed.error}`, args);
    return undefined;
  }
  const { to, handle } = routes[name];
  try {
    const reply = await handle(parsed.args);
    if (reply === undefined) {
      console.info(`${TAG} ${name} -> ${to}`, parsed.args);
    } else {
      console.info(`${TAG} ${name} -> ${to}`, parsed.args, "reply:", reply);
    }
    return reply;
  } catch (error) {
    console.error(`${TAG} ${name} -> ${to} failed; call dropped`, error);
    return undefined;
  }
}
