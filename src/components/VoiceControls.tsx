"use client";

import { useVoice, voiceBridge } from "@/voice/voice-bridge";

const statusLabels = {
  disconnected: "",
  connecting: "Connecting…",
  connected: "Listening",
  disconnecting: "Ending…",
} as const;

export function VoiceControls() {
  const { status, isSpeaking } = useVoice();
  const label = status === "connected" && isSpeaking ? "Socrates is speaking" : statusLabels[status];

  return (
    <>
      <span aria-live="polite" data-testid="voice-status">{label}</span>
      <button type="button" disabled={status === "disconnecting"} onClick={() => void voiceBridge.end()}>
        End session
      </button>
    </>
  );
}
