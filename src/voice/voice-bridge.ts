/**
 * The voice bridge: a thin wrapper over the ElevenLabs browser SDK that runs
 * the live session with Socrates, outside React so anything can use it.
 *
 *   voiceBridge.start()                  ask the session route for a signed
 *                                        URL, open the mic, connect; if the
 *                                        mic is denied, reconnect with a
 *                                        silent microphone (Socrates still
 *                                        speaks; the Student types)
 *   voiceBridge.end()
 *   voiceBridge.sendUserMessage(text)    typed Student text or a Multiple
 *                                        Choice pick; the agent replies
 *   voiceBridge.sendContextualUpdate(t)  state the agent should know, no reply
 *
 * Observable:
 *   useVoice() / voiceBridge.getState()  connection status, isSpeaking, error
 *   voiceBridge.getOutputVolume()        Socrates' live volume 0..1; poll it
 *                                        per frame (or use useOutputVolume())
 *   voiceBridge.onAudioTiming(fn)        a chunk of Socrates' speech started
 *                                        playing, with per-character timings
 *   voiceBridge.onStudentStoppedTalking(fn)
 *                                        the Student's turn ended: final
 *                                        transcript, or a typed line or
 *                                        Multiple Choice pick sent with
 *                                        sendUserMessage; for the sketching
 *                                        indicator
 *   voiceBridge.onSocratesLine(fn)       Socrates' finished reply text
 *   voiceBridge.onInterruption(fn)       the Student cut Socrates off
 *
 * Every client-tool call goes to the dispatcher; reply tools send its answer
 * back to the agent. The connection is a websocket (signed URL), because
 * WebRTC does not deliver the audio timing events. Interruptions are handled
 * by the SDK and the agent config; nothing is needed here.
 */
import { useEffect, useState, useSyncExternalStore } from "react";
import type {
  AudioAlignmentEvent,
  Conversation,
  Status,
} from "@elevenlabs/client";
import type { SessionError, SessionResponse } from "@/app/api/session/route";
import { TOOL_NAMES, type ToolName } from "@/contract";
import { Declined, dispatch } from "@/dispatcher";
import { stageStore } from "@/stage/stage-store";
import { whiteboard } from "@/whiteboard";
import { withSilentMicrophone } from "./silent-microphone";

export type VoiceStatus = Status;

export type VoiceError = {
  /**
   * "mic-denied": the Student refused the microphone (or has none). The
   * bridge then reconnects with a silent microphone, so Socrates still
   * speaks, and keeps this error as the notice pointing to the text box. "setup": the session route could not give
   * a signed URL (missing env, bad key). "connection": the session failed to
   * start or dropped with an error.
   */
  kind: "mic-denied" | "setup" | "connection";
  message: string;
};

export type VoiceState = {
  status: VoiceStatus;
  /** Socrates' current reply, including streamed text before the final message. */
  replyText: string;
  /** Text aligned with the most recent audio chunk to start playback. */
  spokenChunk: string;
  replyStreaming: boolean;
  /** Socrates' audio is playing. */
  isSpeaking: boolean;
  /** The Student muted their microphone: Socrates hears nothing until unmuted. Typing still works. */
  micMuted: boolean;
  /** The last thing that went wrong, cleared on the next start. */
  error: VoiceError | null;
};

/** A chunk of Socrates' speech that just started playing. */
export type AudioTiming = {
  /** Performance.now() when the chunk started playing. */
  startedAt: number;
  /** The characters spoken in this chunk with start times and durations (ms, relative to startedAt). */
  alignment: AudioAlignmentEvent;
  /** The agent event this chunk belongs to; chunks of one reply share it. */
  eventId: number;
};

/** Tools whose reply the agent waits for. */
const REPLY_TOOLS: ReadonlySet<ToolName> = new Set([
  "set_goal",
  "report_answer",
  "mark_gap",
]);

const TAG = "[voice]";

const initialState: VoiceState = {
  status: "disconnected",
  replyText: "",
  spokenChunk: "",
  replyStreaming: false,
  isSpeaking: false,
  micMuted: false,
  error: null,
};

let state = initialState;
const stateListeners = new Set<() => void>();

function update(patch: Partial<VoiceState>) {
  state = { ...state, ...patch };
  for (const listener of stateListeners) listener();
}

function emitter<T>() {
  const listeners = new Set<(value: T) => void>();
  return {
    emit(value: T) {
      for (const listener of listeners) listener(value);
    },
    subscribe(listener: (value: T) => void): () => void {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
  };
}

const audioTiming = emitter<AudioTiming>();
const studentStoppedTalking = emitter<{ transcript: string }>();
const interruption = emitter<void>();
const socratesLine = emitter<{ text: string }>();

let conversation: Conversation | null = null;
/** Increases on every start and end, so an end during connecting wins. */
let sessionToken = 0;
/** Audio events at or below this id were interrupted; drop their timings. */
let lastInterruptedEventId = -1;

/**
 * Lines sent with sendUserMessage, already announced as "Student stopped
 * talking". If the SDK echoes one back as a "user" message, that echo is
 * dropped so the event fires once per turn. Stale entries expire.
 */
let pendingEchoes: { text: string; sentAt: number }[] = [];
const ECHO_WINDOW_MS = 10_000;

/** True (and forgets the line) when `message` is the echo of a line we sent. */
function consumeEcho(message: string): boolean {
  const now = performance.now();
  pendingEchoes = pendingEchoes.filter((e) => now - e.sentAt < ECHO_WINDOW_MS);
  const index = pendingEchoes.findIndex((e) => e.text === message.trim());
  if (index < 0) return false;
  pendingEchoes.splice(index, 1);
  return true;
}

async function fetchSession(): Promise<SessionResponse> {
  let res: Response;
  try {
    res = await fetch("/api/session", { cache: "no-store" });
  } catch {
    throw voiceError("setup", "Could not reach the session route.");
  }
  const body = (await res.json().catch(() => null)) as
    | SessionResponse
    | SessionError
    | null;
  if (!res.ok || !body || !("signedUrl" in body)) {
    const message =
      body && "message" in body
        ? body.message
        : `The session route failed (HTTP ${res.status}).`;
    throw voiceError("setup", message);
  }
  return body;
}

class VoiceStartError extends Error {
  constructor(readonly voiceError: VoiceError) {
    super(voiceError.message);
  }
}

function voiceError(kind: VoiceError["kind"], message: string) {
  return new VoiceStartError({ kind, message });
}

function toVoiceError(error: unknown): VoiceError {
  if (error instanceof VoiceStartError) return error.voiceError;
  const name = error instanceof DOMException ? error.name : "";
  if (name === "NotAllowedError" || name === "SecurityError") {
    return {
      kind: "mic-denied",
      message: "Microphone access was blocked, so Socrates can't hear you. Type your answers in the box below instead.",
    };
  }
  if (name === "NotFoundError") {
    return {
      kind: "mic-denied",
      message: "No microphone was found, so Socrates can't hear you. Type your answers in the box below instead.",
    };
  }
  return {
    kind: "connection",
    message: `Could not start the session: ${error instanceof Error ? error.message : String(error)}`,
  };
}

/** One client tool: forward to the dispatcher, return its reply to the agent. */
function clientTool(name: ToolName, isActive: () => boolean) {
  return async (parameters: unknown) => {
    if (!isActive()) return;
    const reply = await dispatch(name, parameters);
    // Well-formed, but the app could not act on it: a plain note, not an error.
    if (reply instanceof Declined) return reply.note;
    if (reply === undefined && REPLY_TOOLS.has(name)) {
      // The dispatcher dropped the call (it logged why). Tell the agent so it
      // can correct the arguments instead of waiting on a reply.
      throw new Error(`${name} was rejected: check the arguments against the tool's parameters and call it again.`);
    }
    // Objects go back as JSON text; fire-and-forget tools return nothing.
    return reply === undefined ? undefined : JSON.stringify(reply);
  };
}

function resetSession(error: VoiceError | null = null) {
  stageStore.reset();
  whiteboard.reset();
  update({ ...initialState, error });
}

async function start(): Promise<void> {
  if (conversation || state.status === "connecting") return;
  await connect(null);
}

/**
 * Open one voice session. `micDenied` is the notice from a first try whose
 * microphone was refused: this try then uses a silent microphone and keeps
 * showing the notice.
 */
async function connect(micDenied: VoiceError | null): Promise<void> {
  const token = ++sessionToken;
  let disconnected = false;
  let disconnectError: VoiceError | null = null;
  let spokenEventId = -1;
  const isActive = () => token === sessionToken && !disconnected;
  let replyEventId = -1;
  let replyId: string | undefined;
  update({ ...initialState, status: "connecting", error: micDenied });
  lastInterruptedEventId = -1;
  pendingEchoes = [];

  try {
    const [session, { Conversation }] = await Promise.all([
      fetchSession(),
      // The SDK touches window and audio APIs at import, so load it on demand.
      import("@elevenlabs/client"),
    ]);
    if (token !== sessionToken) return; // ended while fetching
    let closeMic = () => {};
    const startSession = () => Conversation.startSession({
      signedUrl: session.signedUrl,
      connectionType: "websocket",
      overrides: {
        agent: {
          prompt: { prompt: session.systemPrompt },
          firstMessage: session.firstMessage,
        },
      },
      clientTools: Object.fromEntries(TOOL_NAMES.map((name) => [name, clientTool(name, isActive)])),
      onStatusChange: ({ status }) => {
        if (isActive() && status !== "disconnected") update({ status });
      },
      onModeChange: ({ mode }) => {
        if (isActive()) update({ isSpeaking: mode === "speaking" });
      },
      onConnect: ({ conversationId }) =>
        console.info(`${TAG} connected`, conversationId),
      onDisconnect: (details) => {
        console.info(`${TAG} disconnected`, details);
        closeMic();
        if (!isActive()) return;
        disconnected = true;
        disconnectError = details.reason === "error" ? {
          kind: "connection",
          message: `The session dropped: ${details.message}`,
        } : null;
        if (conversation) {
          conversation = null;
          resetSession(disconnectError);
        }
      },
      onError: (message, context) => console.error(`${TAG} ${message}`, context),
      onAgentChatResponsePart: ({ event_id, response_id, type, text }) => {
        if (!isActive() || event_id <= lastInterruptedEventId || event_id < replyEventId) return;
        const sameReply = response_id ? response_id === replyId : event_id === replyEventId;
        if (sameReply && !state.replyStreaming && type !== "start") return;
        const prefix = sameReply && type !== "start" ? state.replyText : "";
        replyId = response_id;
        replyEventId = event_id;
        update({ ...(event_id > spokenEventId && { spokenChunk: "" }), replyText: prefix + text, replyStreaming: type !== "stop" });
      },
      onAgentResponseCorrection: ({ event_id, corrected_agent_response }) => {
        if (!isActive() || event_id <= lastInterruptedEventId || event_id < replyEventId) return;
        replyEventId = event_id;
        update({ replyText: corrected_agent_response, replyStreaming: false });
      },
      onMessage: ({ role, message, event_id, response_id }) => {
        if (!isActive()) return;
        console.info(`${TAG} ${role === "user" ? "Student" : "Socrates"}: ${message}`);
        if (role === "user") {
          if (!consumeEcho(message)) studentStoppedTalking.emit({ transcript: message });
        } else if (event_id > lastInterruptedEventId && event_id >= replyEventId) {
          replyId = response_id;
          replyEventId = event_id;
          update({ ...(event_id > spokenEventId && { spokenChunk: "" }), replyText: message, replyStreaming: false });
          socratesLine.emit({ text: message });
        }
      },
      onInterruption: ({ event_id }) => {
        if (!isActive()) return;
        lastInterruptedEventId = Math.max(lastInterruptedEventId, event_id);
        update({
          ...(spokenEventId <= lastInterruptedEventId && { spokenChunk: "" }),
          ...(replyEventId <= lastInterruptedEventId && { replyText: "", replyStreaming: false }),
        });
        interruption.emit();
      },
      onAudioAlignmentPlayback: ({ event_id, alignment }) => {
        if (!isActive() || event_id <= lastInterruptedEventId) return;
        spokenEventId = event_id;
        update({ spokenChunk: alignment.chars.join("") });
        audioTiming.emit({ startedAt: performance.now(), alignment, eventId: event_id });
      },
    });
    let started: Conversation;
    if (micDenied) {
      const silent = await withSilentMicrophone(startSession);
      started = silent.result;
      closeMic = silent.close;
    } else {
      started = await startSession();
    }
    if (!isActive()) {
      await started.endSession(); // ended while connecting
      closeMic();
      if (token === sessionToken) resetSession(disconnectError);
      return;
    }
    conversation = started;
  } catch (error) {
    if (token !== sessionToken) return;
    disconnected = true;
    conversation = null;
    const voiceErr = toVoiceError(error);
    if (voiceErr.kind === "mic-denied" && !micDenied) {
      // Keep the session going by typing, with Socrates still speaking.
      // A signed URL serves one conversation, so this fetches a fresh one.
      console.warn(`${TAG} microphone unavailable, retrying with a silent microphone`, error);
      stageStore.reset();
      whiteboard.reset();
      await connect(voiceErr);
      return;
    }
    console.error(`${TAG} start failed (${voiceErr.kind})`, error);
    resetSession(voiceErr);
  }
}

async function end(): Promise<void> {
  const token = ++sessionToken;
  update({ status: "disconnecting", replyText: "", replyStreaming: false });
  const current = conversation;
  conversation = null;
  pendingEchoes = [];
  try {
    await current?.endSession();
  } catch (error) {
    console.warn(`${TAG} ending session`, error);
  } finally {
    if (token === sessionToken) resetSession();
  }
}

export const voiceBridge = {
  start,
  end,

  /**
   * A Student turn the agent replies to. Dropped (returns false) with no session.
   * Counts as the Student stopping talking, exactly like a spoken turn.
   */
  sendUserMessage(text: string): boolean {
    if (!conversation) return false;
    conversation.sendUserMessage(text);
    pendingEchoes.push({ text: text.trim(), sentAt: performance.now() });
    studentStoppedTalking.emit({ transcript: text });
    return true;
  },

  /** Stop (or resume) sending the microphone to the agent. Dropped (returns false) with no session. */
  setMicMuted(muted: boolean): boolean {
    if (!conversation) return false;
    conversation.setMicMuted(muted);
    update({ micMuted: muted });
    return true;
  },

  /** Background state for the agent, no reply. Dropped (returns false) with no session. */
  sendContextualUpdate(text: string): boolean {
    if (!conversation) return false;
    conversation.sendContextualUpdate(text);
    return true;
  },

  getState: (): VoiceState => state,

  subscribe(listener: () => void): () => void {
    stateListeners.add(listener);
    return () => stateListeners.delete(listener);
  },

  /** Socrates' output volume, 0 (silent) to 1. Cheap; call it every frame. */
  getOutputVolume: (): number => conversation?.getOutputVolume() ?? 0,

  onAudioTiming: audioTiming.subscribe,
  onStudentStoppedTalking: studentStoppedTalking.subscribe,
  onInterruption: interruption.subscribe,
  onSocratesLine: socratesLine.subscribe,
};

export function useVoice(): VoiceState {
  return useSyncExternalStore(
    voiceBridge.subscribe,
    voiceBridge.getState,
    () => initialState,
  );
}

/** Socrates' live output volume, polled once per animation frame. */
export function useOutputVolume(): number {
  const [volume, setVolume] = useState(0);
  useEffect(() => {
    let frame = requestAnimationFrame(function poll() {
      setVolume(voiceBridge.getOutputVolume());
      frame = requestAnimationFrame(poll);
    });
    return () => cancelAnimationFrame(frame);
  }, []);
  return volume;
}
