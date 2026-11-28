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
 * microphone shows a message pointing to the text box while the bridge
 * carries on text-only.
 */
export function VoiceControls() {
  const { status, isSpeaking, error, textOnly } = useVoice();
  // While ending, the button stays "End session", disabled.
  const live = status !== "disconnected";
  const label =
    status === "connected" && textOnly
      ? "Connected by text"
      : status === "connected" && isSpeaking
        ? "Socrates is speaking"
        : STATUS_LABEL[status];

  return (
    <div className="voice-controls">
      {error ? (
        <span
          className={error.kind === "mic-denied" ? "voice-error voice-notice" : "voice-error"}
          role="alert"
          data-testid="voice-error"
        >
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
