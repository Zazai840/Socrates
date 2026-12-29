# How it works

```mermaid
flowchart LR
    S((Student)) -- voice or text --> A[ElevenLabs agent<br/>speaks as Socrates]
    A -- client-tool calls --> D[Dispatcher]
    D --> H[Help Ladder<br/>state machine]
    D --> W[Whiteboard<br/>layout and drawing]
    D --> T[Stage<br/>Goal card, Thought Bubbles,<br/>Multiple Choice]
    H -- next Move --> A
```

The voice agent decides **what** to say and draw. The app decides **how**. Two design decisions split the work:

- **The app steers the Help Ladder, not the prompt.** The agent judges each answer and reports it. A state machine in the app picks the next step. The rungs always climb in order, and tests can check them without voice. See [ADR 0001](adr/0001-app-steers-the-help-ladder.md).
- **One model describes diagrams. Code lays them out.** The agent sends a short description of things, links and Gaps. The app lays it out and draws it piece by piece. No second model means no extra lag. See [ADR 0002](adr/0002-one-model-deterministic-diagrams.md).

[GLOSSARY.md](../GLOSSARY.md) defines the project's terms: Student, Goal, Concept, Gap, Help Ladder, Teach-back and the rest.
