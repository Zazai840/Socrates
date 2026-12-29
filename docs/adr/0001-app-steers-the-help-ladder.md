# The app steers the Help Ladder; the voice agent only speaks

The Help Ladder (Diagnose, Challenge, Nudge, Multiple Choice, Reveal, then Teach-back and Stretch Question) runs as a state machine in our web app. It does not run in the voice agent's system prompt. The ElevenLabs voice agent (Claude) judges each Student answer and reports it through a client tool. The tool's reply gives the agent the next move and the Active Persona.

We chose this because the Help Ladder is the product. A prompt-only ladder can skip or repeat rungs live on stage. Code always climbs in order, and tests can run without voice. The two builders also get one clear seam, the client-tool messages, to build against in parallel.

## Considered Options

- **Prompt steers**: The whole Help Ladder sits in the agent's system prompt. It is the fastest to start, but it is unreliable live, and both builders would edit the same prompt.
- **Own server steers**: Our server runs Claude, plus ElevenLabs speech-to-text and text-to-speech, directly. It gives full control, but we would build turn-taking and interruption handling ourselves.

## Consequences

- Each Student answer costs one extra client-tool round trip, about half a second.
- Socrates Jr. never speaks aloud. It uses Thought Bubbles, so the single agent has one voice, Socrates.
