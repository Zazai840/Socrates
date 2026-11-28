import type { Persona } from "@/contract";

function Socrates() {
  return (
    <svg viewBox="0 0 100 130" aria-hidden="true">
      <path d="M50 4 C78 4 96 52 96 82 C96 110 76 127 50 127 C24 127 4 110 4 82 C4 52 22 4 50 4Z" fill="var(--socrates-blue)"/>
      <ellipse cx="34" cy="38" rx="9" ry="15" fill="#fff" opacity=".18" transform="rotate(20 34 38)"/>
      <circle cx="35" cy="66" r="12" fill="rgba(255,255,255,.22)" stroke="var(--ink)" strokeWidth="3"/>
      <circle cx="65" cy="66" r="12" fill="rgba(255,255,255,.22)" stroke="var(--ink)" strokeWidth="3"/>
      <path d="M47 65 Q50 62 53 65" stroke="var(--ink)" strokeWidth="3" fill="none"/>
      <circle cx="36" cy="67" r="3" fill="var(--ink)"/><circle cx="64" cy="67" r="3" fill="var(--ink)"/>
      <path d="M42 92 Q50 98 58 92" stroke="var(--ink)" strokeWidth="3" fill="none" strokeLinecap="round"/>
    </svg>
  );
}

function Junior() {
  return (
    <svg viewBox="0 0 100 130" aria-hidden="true">
      <path d="M50 11 C47 0 58 -4 62 3 C65 9 57 13 55 7" stroke="var(--ink)" strokeWidth="3.5" fill="none" strokeLinecap="round"/>
      <path d="M50 10 C76 10 94 54 94 84 C94 110 75 127 50 127 C25 127 6 110 6 84 C6 54 24 10 50 10Z" fill="var(--jr)" stroke="var(--jr-edge)" strokeWidth="3"/>
      <circle cx="39" cy="72" r="5" fill="var(--ink)"/><circle cx="61" cy="72" r="5" fill="var(--ink)"/>
      <ellipse cx="50" cy="94" rx="5" ry="6" fill="var(--ink)" opacity=".85"/>
    </svg>
  );
}

export function TutorLedge({ active }: { active: Persona }) {
  return (
    <aside className="tutor-ledge" aria-label="Tutors">
      <div className="tutor" data-active={active === "socrates"} role="img"
        aria-label={active === "socrates" ? "Socrates, active tutor" : "Socrates"}>
        <Socrates />
      </div>
      <div className="tutor" data-active={active === "jr"} role="img"
        aria-label={active === "jr" ? "Socrates Jr., active tutor" : "Socrates Jr."}>
        <Junior />
      </div>
    </aside>
  );
}
