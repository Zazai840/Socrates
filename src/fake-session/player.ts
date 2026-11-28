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
 * close the `gap_id` that `mark_gap` returned). `note` is a comment.
 */
import type { Dispatch, ToolReply } from "@/dispatcher";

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

export async function playFakeSession(
  session: FakeSession,
  { dispatch, speed = 1, signal, onLine }: PlayOptions,
): Promise<void> {
  const replies: Record<string, ToolReply | undefined> = {};
  console.info(`${TAG} playing "${session.topic}" at ${speed}x`);

  for (const event of session.events) {
    await sleep(event.wait / speed, signal);
    if (signal?.aborted) break;

    if ("student" in event) {
      console.info(`${TAG} Student: ${event.student}`);
      onLine?.({ who: "student", text: event.student });
    } else if ("socrates" in event) {
      console.info(`${TAG} Socrates: ${event.socrates}`);
      onLine?.({ who: "socrates", text: event.socrates });
    } else {
      const reply = await dispatch(event.call, withReplies(event.args, replies));
      if (event.saveReplyAs) replies[event.saveReplyAs] = reply;
    }
  }

  console.info(`${TAG} ${signal?.aborted ? "stopped" : "finished"}`);
}

const REPLY_REF = /^\$(\w+)\.(\w+)$/;

/** Replace "$name.key" strings with the saved reply's value. */
function withReplies(
  value: unknown,
  replies: Record<string, ToolReply | undefined>,
): unknown {
  if (typeof value === "string") {
    const ref = REPLY_REF.exec(value);
    if (!ref) return value;
    const reply = replies[ref[1]] as Record<string, unknown> | undefined;
    return reply?.[ref[2]] ?? value;
  }
  if (Array.isArray(value)) return value.map((v) => withReplies(v, replies));
  if (typeof value === "object" && value !== null) {
    return Object.fromEntries(
      Object.entries(value).map(([k, v]) => [k, withReplies(v, replies)]),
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
