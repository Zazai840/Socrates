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
  const { status, error, micMuted } = useVoice();
  const textOnly = error?.kind === "mic-denied";
  const canMute = status === "connected" && !textOnly && !endReplay;
  const micOn = canMute && !micMuted;
  const label = endReplay ? "Replay"
    : textOnly && status === "connected" ? "Typing"
    : canMute && micMuted ? "Muted"
    : statusLabels[status];

  return (
    <div className="typing-bar">
      <span className="mic-status" data-on={micOn} data-muted={(canMute && micMuted) || undefined} role="status" data-testid="voice-status">{label}</span>
      {canMute && (
        <button type="button" className="end-button mute-button" aria-pressed={micMuted}
          onClick={() => voiceBridge.setMicMuted(!micMuted)}>
          {micMuted ? "Unmute" : "Mute"}
        </button>
      )}
      <TextBox />
      <button type="button" className="end-button" disabled={status === "disconnecting"}
        onClick={endReplay ?? (() => void voiceBridge.end())}>
        End
      </button>
    </div>
  );
}
