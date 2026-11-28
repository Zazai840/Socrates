"use client";

import { useVoice, voiceBridge } from "@/voice/voice-bridge";
import { TextBox } from "./TextBox";

const statusLabels = {
  disconnected: "Mic off",
  connecting: "Connecting…",
  connected: "Listening",
  disconnecting: "Ending…",
} as const;

export function VoiceControls({ endReplay }: { endReplay?: () => void }) {
  const { status, error } = useVoice();
  const textOnly = error?.kind === "mic-denied";
  const micOn = status === "connected" && !textOnly && !endReplay;
  const label = endReplay ? "Replay" : textOnly && status === "connected" ? "Typing" : statusLabels[status];

  return (
    <div className="typing-bar">
      <span className="mic-status" data-on={micOn} role="status" data-testid="voice-status">{label}</span>
      <TextBox />
      <button type="button" className="end-button" disabled={status === "disconnecting"}
        onClick={endReplay ?? (() => void voiceBridge.end())}>
        End
      </button>
    </div>
  );
}
