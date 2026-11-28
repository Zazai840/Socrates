# Socratic Whiteboard Tutor

A voiced tutor that teaches by questioning, while a shared Whiteboard draws the Student's thinking. Vocabulary: [GLOSSARY.md](GLOSSARY.md). Plans: [docs/briefs](docs/briefs).

## Run it

```sh
npm install
npm run dev        # http://localhost:3000
npm run typecheck
npm run build
```

Click **Start talking** for live voice. Click **Play fake session** to preview the recorded session through the dispatcher; the browser console shows every call and where it was routed. Add `?speed=10` to the URL to play it ten times faster.

## Where things live

| Path | What |
|---|---|
| `src/contract.ts` | The Contract: the seven client tools, `Diagram` and `Move`. The source of truth; change it only by agreement between both builders. |
| `src/dispatcher/` | The single entry point for every client-tool call. `index.ts` wires each tool to its handler; swap a route there when its real handler lands. Bad calls are logged and dropped, never thrown. |
| `src/help-ladder.ts` | The pure Teaching Loop. Each Goal or reported answer returns the next state and Move. |
| `src/stage/stage-store.ts` | What the stage shows (Help Ladder progress, Active Persona, Thought Bubble, Choice options). Read it in React with `useStage()`. |
| `src/fake-session/` | The recorded demo session (`fake-session.json`) and the player that replays it into the dispatcher. The player's header comment describes the event format. |
| `src/components/` | The stage, start screen, Whiteboard (Excalidraw), tutor ledge and playback controls. |
| `src/app/api/session/route.ts` | Session route: returns a signed ElevenLabs session URL plus the system prompt and first message. The API key stays on the server. |
| `src/voice/voice-bridge.ts` | Voice bridge over the ElevenLabs browser SDK: start, end, send user message, send contextual update; `useVoice()` for status, speaking and errors; output volume, audio timing, "Student stopped talking" and interruption events. Every client-tool call goes to the dispatcher. |
| `src/teaching/words.json` | Teaching words for each Move and the live session overrides. The session route reads the latest wording on every Start. |

## Live session setup

1. Copy `.env.local.example` to `.env.local` (gitignored) and fill in `ELEVENLABS_API_KEY` and `ELEVENLABS_AGENT_ID` (from #5, delivered privately). Restart the server.
2. Click **Start talking** and allow the microphone. Without the variables, the page shows what is missing instead.

The ElevenLabs agent needs these dashboard settings, or the session fails or loses features:

- **Security tab: authentication on**, no allowlist (the app connects with a signed URL).
- **Security tab: overrides for "System prompt" and "First message" enabled.** The app sends both from `src/teaching/words.json` on every session; with the overrides off, the connection is refused. If the text box fallback (#14) uses a text-only session, the text-only override must be enabled too.
- **Client events** on: `audio` (audio timing for draw-in pacing), `user_transcript` (the "Student stopped talking" signal), `interruption`, `agent_response`, plus `agent_chat_response_part` and `agent_response_correction` for live captions.
- **All seven client tools**, names exactly as in `src/contract.ts`, with "Wait for response" on for `set_goal`, `report_answer` and `mark_gap` only.
