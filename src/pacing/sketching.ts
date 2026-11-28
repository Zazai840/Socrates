/**
 * When the sketching pencil shows: from the moment the Student stops talking
 * until Socrates' first audio, and while the reveal queue still has elements
 * to draw in.
 *
 *   useSketching()                  true while the pencil should show
 *   sketching.studentStoppedTalking()  the Student's turn ended
 *   sketching.socratesStarted()        Socrates' reply began (sound or text)
 *   sketching.setRevealing(busy)       the reveal queue is (not) empty
 *
 * The live session drives the first two through the voice bridge; the fake
 * session calls them from its Student and Socrates lines. A safety timeout
 * hides the "waiting for Socrates" part if no reply ever comes.
 */
import { useSyncExternalStore } from "react";
import { voiceBridge } from "@/voice/voice-bridge";

/** Give up waiting for Socrates after this long. */
const WAIT_TIMEOUT_MS = 10_000;

let waiting = false;
let revealing = false;
let visible = false;
let waitTimer: ReturnType<typeof setTimeout> | null = null;
const listeners = new Set<() => void>();

function refresh() {
  const next = waiting || revealing;
  if (next === visible) return;
  visible = next;
  for (const listener of listeners) listener();
}

function setWaiting(next: boolean) {
  if (waitTimer !== null) clearTimeout(waitTimer);
  waitTimer = null;
  waiting = next;
  if (next) {
    waitTimer = setTimeout(() => {
      console.warn("[sketching] no reply from Socrates; hiding the pencil");
      setWaiting(false);
    }, WAIT_TIMEOUT_MS);
  }
  refresh();
}

export const sketching = {
  studentStoppedTalking: () => setWaiting(true),
  socratesStarted: () => {
    if (waiting) setWaiting(false);
  },
  setRevealing(busy: boolean) {
    revealing = busy;
    refresh();
  },
  /** Stop waiting, e.g. when a session ends or the fake session restarts. */
  reset: () => setWaiting(false),
  isVisible: () => visible,
  subscribe(listener: () => void): () => void {
    listeners.add(listener);
    return () => listeners.delete(listener);
  },
};

// The live session. Module-level, like the bridge itself.
if (typeof window !== "undefined") {
  voiceBridge.onUserStoppedTalking(sketching.studentStoppedTalking);
  voiceBridge.onAudioTiming(sketching.socratesStarted);
  voiceBridge.onSocratesLine(() => {
    // With audio, his first sound ends the wait; text-only has only the line.
    if (voiceBridge.getState().textOnly) sketching.socratesStarted();
  });
  voiceBridge.subscribe(() => {
    const { status, isSpeaking } = voiceBridge.getState();
    if (isSpeaking) sketching.socratesStarted();
    if (status === "disconnected") sketching.reset();
  });
}

export function useSketching(): boolean {
  return useSyncExternalStore(sketching.subscribe, sketching.isVisible, () => false);
}
