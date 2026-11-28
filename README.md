# Socratic Whiteboard Tutor

A voiced tutor that teaches by questioning, while a shared Whiteboard draws the Student's thinking. Vocabulary: [GLOSSARY.md](GLOSSARY.md). Plans: [docs/briefs](docs/briefs).

## Run it

```sh
npm install
npm run dev        # http://localhost:3000
npm run typecheck
npm run build
```

Click **Play fake session** to replay the recorded demo session through the dispatcher; the browser console shows every call and where it was routed. Add `?speed=10` to the URL to play it ten times faster.

## Where things live

| Path | What |
|---|---|
| `src/contract.ts` | The Contract: the seven client tools, `Diagram` and `Move`. The source of truth; change it only by agreement between both builders. |
| `src/dispatcher/` | The single entry point for every client-tool call. `index.ts` wires each tool to its handler; swap a route there when its real handler lands. Bad calls are logged and dropped, never thrown. |
| `src/stage/stage-store.ts` | What the stage shows (Thought Bubble, Choice options). Read it in React with `useStage()`. |
| `src/fake-session/` | The recorded demo session (`fake-session.json`) and the player that replays it into the dispatcher. The player's header comment describes the event format. |
| `src/app/api/session/route.ts` | Session route: returns a signed ElevenLabs session URL plus the system prompt and first message. The API key stays on the server. |
| `src/voice/voice-bridge.ts` | Voice bridge over the ElevenLabs browser SDK: start, end, send user message, send contextual update; `useVoice()` for status, speaking and errors; output volume, audio timing, "Student stopped talking" and interruption events. Every client-tool call goes to the dispatcher. |
| `src/voice/student-input.ts` | What the Student sends without speaking: `sendTypedLine(text)` (the text box), `pickChoice(option)` (sends "I pick B: <label>" and clears the choices), and `sendContext(text)`, the contextual update helper for the stage UI: state the agent should know without replying. Each returns `false` when no session is connected. |
| `src/prompts/` | `system-prompt.md` and `first-message.md`, sent as session overrides. Read on every Start, so an edit changes the next session (placeholder text from #5 until Builder B's wording lands). |
| `src/components/` | The page: Whiteboard (Excalidraw), the live session and fake session buttons, and a debug line. |

## Live session setup

1. Copy `.env.local.example` to `.env.local` (gitignored) and fill in `ELEVENLABS_API_KEY` and `ELEVENLABS_AGENT_ID` (from #5, delivered privately). Restart the server.
2. Click **Start session** and allow the microphone. Without the variables, the page shows what is missing instead. If the microphone is denied, the page says so and the session reconnects text-only: type in the box under the Whiteboard.

The ElevenLabs agent needs these dashboard settings, or the session fails or loses features:

- **Security tab: authentication on**, no allowlist (the app connects with a signed URL).
- **Security tab: overrides for "System prompt" and "First message" enabled.** The app sends both from `src/prompts/` on every session; with the overrides off, the connection is refused. Also enable the **text-only** override: a denied microphone reconnects the session text-only, and that connection is refused without it.
- **Client events** on: `audio` (audio timing for draw-in pacing), `user_transcript` (the "Student stopped talking" signal), `interruption`, `agent_response`, plus `agent_chat_response_part` and `agent_response_correction` for live captions.
- **All seven client tools**, names exactly as in `src/contract.ts`, with "Wait for response" on for `set_goal`, `report_answer` and `mark_gap` only.
