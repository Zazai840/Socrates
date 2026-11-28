export function StartScreen({ onStart }: { onStart: () => void }) {
  return (
    <section className="start-screen">
      <h1>What would you like to understand today?</h1>
      <p>Socrates asks, you explain out loud, and the Whiteboard draws your thinking as you go.</p>
      <button className="start-button" type="button" onClick={onStart} aria-describedby="start-note">
        <svg width="20" height="20" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round">
          <rect x="9" y="2.5" width="6" height="12" rx="3" />
          <path d="M5.5 11a6.5 6.5 0 0 0 13 0M12 17.5V21m-3 0h6" />
        </svg>
        Start talking
      </button>
      <small id="start-note">Preview plays a recorded session. Live sessions will support microphone and typing.</small>
    </section>
  );
}
