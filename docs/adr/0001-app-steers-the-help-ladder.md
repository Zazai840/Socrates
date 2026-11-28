# The app steers the Help Ladder; the voice agent only speaks

The Help Ladder (Diagnose, Challenge, Nudge, Multiple Choice, Reveal, then Teach-back and Stretch Question) lives as a state machine in our web app, not in the voice agent's system prompt. The ElevenLabs voice agent (Claude) judges each Student answer and reports it through a client tool; the tool's reply tells the agent the next move and which Persona is active. We chose this because the Ladder is the product: a prompt-only ladder can skip or repeat rungs live on stage, whereas code always climbs in order, can be tested without voice, and gives the two builders a clean seam (the client-tool messages) to build against in parallel.

## Considered Options

- **Prompt steers**: whole Ladder in the agent's system prompt. Fastest to start, but unreliable live and both builders would edit the same prompt.
- **Own server steers**: our server runs Claude plus ElevenLabs speech-to-text and text-to-speech directly. Full control, but we would build turn-taking and interruption handling ourselves.

## Consequences

- Each Student answer costs one extra client-tool round trip (roughly half a second).
- Socrates Jr. never speaks aloud (it uses Thought Bubbles), so the single agent has one voice, Socrates.
