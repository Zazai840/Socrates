import { useEffect, useRef } from "react";
import type { Persona } from "@/contract";
import { useVoice, voiceBridge } from "@/voice/voice-bridge";

function Egg({ persona }: { persona: Persona }) {
  const glasses = persona === "socrates";
  return (
    <svg viewBox="0 0 100 102" aria-hidden="true">
      <path
        d="M50 3C75 3 96 29 96 57C96 82 77 99 50 99S4 82 4 57C4 29 25 3 50 3Z"
        fill={glasses ? "var(--socrates-blue)" : "var(--jr)"}
        stroke={glasses ? "none" : "var(--jr-edge)"}
        strokeWidth="1.5"
      />
      {glasses && (
        <g fill="none" stroke="var(--ink)" strokeWidth="3.2">
          <circle cx="34" cy="54" r="12" />
          <circle cx="66" cy="54" r="12" />
          <path d="M46 53Q50 50 54 53" />
        </g>
      )}
      <g fill="var(--ink)">
        <circle cx={glasses ? 34 : 37} cy="54" r="3.4" />
        <circle cx={glasses ? 66 : 63} cy="54" r="3.4" />
      </g>
    </svg>
  );
}

export function TutorLedge({ active, recordedSpeech }: { active: Persona; recordedSpeech: boolean }) {
  const { isSpeaking } = useVoice();
  const bob = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const body = bob.current;
    if (!body || !isSpeaking || active !== "socrates") return;
    let frame = requestAnimationFrame(function tick() {
      body.style.setProperty("--volume", String(voiceBridge.getOutputVolume()));
      frame = requestAnimationFrame(tick);
    });
    return () => {
      cancelAnimationFrame(frame);
      body.style.removeProperty("--volume");
    };
  }, [active, isSpeaking]);

  return (
    <aside className="tutor-ledge" aria-label="Tutors">
      <div className="tutor" data-active={active === "socrates"} role="img"
        aria-label={active === "socrates" ? "Socrates, active tutor" : "Socrates"}>
        <div className="tutor-drift">
          <div className="tutor-bob" ref={bob} data-recorded-speech={active === "socrates" && recordedSpeech}>
            <Egg persona="socrates" />
          </div>
        </div>
      </div>
      <div className="tutor tutor-jr" data-active={active === "jr"} role="img"
        aria-label={active === "jr" ? "Socrates Jr., active tutor" : "Socrates Jr."}>
        <div className="tutor-drift"><Egg persona="jr" /></div>
      </div>
    </aside>
  );
}
