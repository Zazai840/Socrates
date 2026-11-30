/**
 * Speech-bubble text that keeps pace with the voice.
 *
 *   useSpokenText()            live: the current reply's words, each revealed
 *                              as Socrates speaks it, from the audio alignment
 *   useTypedOut(text, msPerChar)
 *                              the replay (no audio): types a line out at
 *                              about speaking pace
 */
import { useEffect, useState } from "react";
import { voiceBridge, type AudioTiming } from "./voice-bridge";

/** When the chunk's last character finishes, in ms after it starts. */
function endOf({ alignment }: AudioTiming): number {
  const last = alignment.chars.length - 1;
  return (alignment.char_start_times_ms[last] ?? 0) + (alignment.char_durations_ms[last] ?? 0);
}

/** Characters of `chunks` whose spoken start time has passed. */
function spokenSoFar(chunks: AudioTiming[], now: number): string {
  return chunks.map(({ startedAt, alignment }) => {
    const starts = alignment.char_start_times_ms;
    let count = 0;
    while (count < alignment.chars.length && startedAt + (starts[count] ?? 0) <= now) count++;
    return alignment.chars.slice(0, count).join("");
  }).join("");
}

export function useSpokenText(): string {
  const [text, setText] = useState("");

  useEffect(() => {
    /** Audio chunks of the reply being spoken; a new reply or an interruption clears them. */
    let chunks: AudioTiming[] = [];
    const offTiming = voiceBridge.onAudioTiming((timing) => {
      if (!timing.alignment.chars.length) return;
      if (timing.eventId !== chunks[0]?.eventId) chunks = [];
      // Chunk events can fire before the previous chunk has finished; keep the words in order.
      const previous = chunks.at(-1);
      const startedAt = Math.max(timing.startedAt, previous ? previous.startedAt + endOf(previous) : 0);
      chunks.push({ ...timing, startedAt });
    });
    const offInterruption = voiceBridge.onInterruption(() => { chunks = []; });
    let frame = requestAnimationFrame(function tick() {
      const next = spokenSoFar(chunks, performance.now()).trim();
      setText((previous) => (previous === next ? previous : next));
      frame = requestAnimationFrame(tick);
    });
    return () => {
      offTiming();
      offInterruption();
      cancelAnimationFrame(frame);
    };
  }, []);

  return text;
}

export function useTypedOut(text: string, msPerChar: number): string {
  const [count, setCount] = useState(0);

  useEffect(() => {
    setCount(0);
    if (!text) return;
    const startedAt = performance.now();
    let frame = requestAnimationFrame(function tick() {
      const next = Math.min(text.length, Math.floor((performance.now() - startedAt) / msPerChar) + 1);
      setCount(next);
      if (next < text.length) frame = requestAnimationFrame(tick);
    });
    return () => cancelAnimationFrame(frame);
  }, [text, msPerChar]);

  return text.slice(0, count);
}
