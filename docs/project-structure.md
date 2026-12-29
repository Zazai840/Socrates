# Project structure

Paths are relative to the repository root.

| Path | What |
|---|---|
| `src/contract.ts` | The Contract: the seven client tools, `Diagram` and `Move`. The source of truth for every message between the agent and the app. |
| `src/dispatcher/` | The single entry point for every client-tool call. `index.ts` wires each tool to its handler. The dispatcher logs and drops a bad call instead of throwing. A handler drops a call it cannot act on by throwing `DroppedCall`. For `set_goal`, `report_answer` and `mark_gap`, a call that gets no reply returns an error that asks the agent to call again. The other tools never send an error back. |
| `src/help-ladder.ts` | The pure Teaching Loop. Each Goal or reported answer returns the next state and Move. |
| `src/stage/` | What the stage shows (Help Ladder progress, Active Persona, Thought Bubble, Multiple Choice), read in React with `useStage()`, plus `playHm()` for the Thought Bubble sound. |
| `src/whiteboard/` | Merges incremental drawings by ID, lays them out with dagre and pins each Gap to its node or edge. |
| `src/pacing/` | Times new drawing elements to speech or a timer, and shows the sketching pencil. |
| `src/voice/` | The voice bridge over the ElevenLabs browser SDK (`useVoice()`), the silent stand-in microphone for when the Student blocks the real one, and helpers for typed lines, Multiple Choice picks and context updates. |
| `src/teaching/words.json` | The live session's prompt and the teaching words for each Move. |
| `src/fake-session/` | The recorded demo (`fake-session.json`) and the player that replays it into the dispatcher. The player's header comment documents the event format. |
| `src/components/` | The stage, start screen, Whiteboard (Excalidraw), Goal card, tutor ledge and controls. |
| `src/app/api/session/route.ts` | Returns a signed ElevenLabs session URL, the system prompt and the first message. |
| `public/sfx/` | The "hm" sounds that play with each Thought Bubble. |
| `docs/` | Design decisions (`adr/`), build plans (`briefs/`), mockups, screenshots and the demo rehearsal script. |
