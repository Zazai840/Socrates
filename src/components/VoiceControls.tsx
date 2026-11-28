"use client";

import { useVoice, voiceBridge } from "@/voice/voice-bridge";

const STATUS_LABEL = {
  disconnected: "",
  connecting: "Connecting...",
  connected: "Listening",
  disconnecting: "Ending...",
} as const;

/**
 * Start and End for the live voice session, with its status and any error.
 * A placeholder until Builder B's start screen and stage UI land. A denied
 * microphone shows a short message here; the text box fallback (#14) reads
 * `useVoice().error.kind === "mic-denied"`.
 */
export function VoiceControls() {
  const { status, isSpeaking, error } = useVoice();
  const live = status === "connected" || status === "connecting";
  const label = status === "connected" && isSpeaking ? "Socrates is speaking" : STATUS_LABEL[status];

  return (
    <div className="voice-controls">
      {error ? (
        <span className="voice-error" role="alert" data-testid="voice-error">
          {error.message}
        </span>
      ) : (
        <span className="voice-status" aria-live="polite" data-testid="voice-status">
          {label}
        </span>
      )}
      <button
        type="button"
        className={live ? "secondary" : undefined}
        disabled={status === "disconnecting"}
        onClick={() => (live ? voiceBridge.end() : voiceBridge.start())}
      >
        {live ? "End session" : "Start session"}
      </button>
    </div>
  );
}
