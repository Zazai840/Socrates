"use client";

import { useState, type FormEvent } from "react";
import { sendTypedLine } from "@/voice/student-input";
import { useVoice } from "@/voice/voice-bridge";

/**
 * The text box: type to Socrates instead of speaking (noisy venue, or the
 * microphone was denied). Enter sends. A working box until Builder B places
 * it on the stage (#24).
 */
export function TextBox() {
  const { status } = useVoice();
  const [text, setText] = useState("");
  const connected = status === "connected";

  function submit(event: FormEvent) {
    event.preventDefault();
    if (sendTypedLine(text)) setText("");
  }

  return (
    <form className="text-box" onSubmit={submit}>
      <input
        type="text"
        aria-label="Type to Socrates"
        data-testid="text-box"
        placeholder={connected ? "Type to Socrates and press Enter" : "Start a session to type to Socrates"}
        value={text}
        onChange={(event) => setText(event.target.value)}
        disabled={!connected}
        autoComplete="off"
      />
      <button type="submit" disabled={!connected || !text.trim()}>
        Send
      </button>
    </form>
  );
}
