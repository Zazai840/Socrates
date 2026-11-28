"use client";

import { useVoice, voiceBridge } from "@/voice/voice-bridge";

const statusLabels = {
  disconnected: "",
  connecting: "Connecting…",
  connected: "Listening",
  disconnecting: "Ending…",
} as const;

export function VoiceControls() {
  const { status, isSpeaking, textOnly } = useVoice();
  let label: string = statusLabels[status];
  if (status === "connected" && textOnly) label = "Typing";
  else if (isSpeaking) label = "Socrates is speaking";

  return (
    <>
      <span aria-live="polite" data-testid="voice-status">{label}</span>
      <button type="button" disabled={status === "disconnecting"} onClick={() => void voiceBridge.end()}>
        End session
      </button>
    </>
  );
}
