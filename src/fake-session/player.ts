/**
 * The fake-session player: replays a recorded session into the dispatcher, as
 * if a live voice agent were calling the client tools.
 *
 * A session is a list of timed events. Each waits `wait` ms after the one
 * before, then is one of:
 *   { student: "..." }   a Student line (logged, shown on the page)
 *   { socrates: "..." }  a Socrates line (logged, shown on the page)
 *   { call, args }       a client-tool call, sent through the dispatcher and
 *                        awaited like the agent awaits a reply
 *
 * A call can keep its reply with `saveReplyAs: "name"`; a later call's string
 * argument "$name.key" is replaced with that reply's `key` (so `close_gap` can
 * close the `gap_id` that `mark_gap` returned); if that reply is missing
 * because its call was dropped, the later call is logged and skipped too.
 * `note` is a comment.
 */
import { Declined, type Dispatch, type ToolReply } from "@/dispatcher";

export type FakeSessionEvent = { wait: number; note?: string } & (
  | { student: string }
  | { socrates: string }
  | { call: string; args: unknown; saveReplyAs?: string }
);

export type FakeSession = { topic: string; events: FakeSessionEvent[] };

export type Line = { who: "student" | "socrates"; text: string };

export type PlayOptions = {
  dispatch: Dispatch;
  /** Playback speed: 2 plays twice as fast. Default 1. */
  speed?: number;
  /** Abort to stop playback early. */
  signal?: AbortSignal;
  /** Called with each Student or Socrates line as it plays. */
  onLine?: (line: Line) => void;
};

const TAG = "[fake session]";

export const SPEAKER: Record<Line["who"], string> = {
  student: "Student",
  socrates: "Socrates",
};

export async function playFakeSession(
  session: FakeSession,
  { dispatch, speed = 1, signal, onLine }: PlayOptions,
): Promise<void> {
  const replies: Record<string, ToolReply | undefined> = {};
  console.info(`${TAG} playing "${session.topic}" at ${speed}x`);

  for (const event of session.events) {
    await sleep(event.wait / speed, signal);
    if (signal?.aborted) break;

    if (!("call" in event)) {
      const line: Line =
        "student" in event
          ? { who: "student", text: event.student }
          : { who: "socrates", text: event.socrates };
      console.info(`${TAG} ${SPEAKER[line.who]}: ${line.text}`);
      onLine?.(line);
      continue;
    }

    const missing: string[] = [];
    const args = withReplies(event.args, replies, missing);
    if (missing.length > 0) {
      console.warn(
        `${TAG} skipped ${event.call}: no saved reply for ${missing.join(", ")}`,
      );
      continue;
    }
    const reply = await dispatch(event.call, args);
    if (event.saveReplyAs) replies[event.saveReplyAs] = reply instanceof Declined ? undefined : reply;
  }

  console.info(`${TAG} ${signal?.aborted ? "stopped" : "finished"}`);
}

const REPLY_REF = /^\$(\w+)\.(\w+)$/;

/**
 * Replace "$name.key" strings with the saved reply's value. A reference with
 * no saved value (its call was dropped) is added to `missing`.
 */
function withReplies(
  value: unknown,
  replies: Record<string, ToolReply | undefined>,
  missing: string[],
): unknown {
  if (typeof value === "string") {
    const ref = REPLY_REF.exec(value);
    if (!ref) return value;
    const reply = replies[ref[1]] as Record<string, unknown> | undefined;
    const resolved = reply?.[ref[2]];
    if (resolved === undefined) missing.push(value);
    return resolved;
  }
  if (Array.isArray(value)) {
    return value.map((v) => withReplies(v, replies, missing));
  }
  if (typeof value === "object" && value !== null) {
    return Object.fromEntries(
      Object.entries(value).map(([k, v]) => [k, withReplies(v, replies, missing)]),
    );
  }
  return value;
}

function sleep(ms: number, signal?: AbortSignal): Promise<void> {
  return new Promise((resolve) => {
    if (signal?.aborted) return resolve();
    const timer = setTimeout(done, ms);
    signal?.addEventListener("abort", done, { once: true });
    function done() {
      clearTimeout(timer);
      signal?.removeEventListener("abort", done);
      resolve();
    }
  });
}
