# Configuration

A live session needs an [ElevenLabs Conversational AI](https://elevenlabs.io/conversational-ai) agent. The recorded demo needs none of this.

## Environment variables

Copy `.env.local.example` to `.env.local`. Git ignores that file. Fill it in, then restart `npm run dev`.

| Variable | Description |
|---|---|
| `ELEVENLABS_API_KEY` | Your ElevenLabs API key. It never leaves the server. The browser gets only a signed session URL. |
| `ELEVENLABS_AGENT_ID` | The ID of the ElevenLabs agent to talk to. |

If either is missing, clicking **Start talking** shows which one.

## ElevenLabs agent settings

Without these dashboard settings, the session fails or loses features:

- **Security tab: authentication on**, with no allowlist. The app connects with a signed URL.
- **Security tab: overrides for "System prompt" and "First message" on.** The app sends both from `src/teaching/words.json` at the start of every session. ElevenLabs refuses the connection if the overrides are off.
- **Client events on:** `audio` (times the drawing to speech), `user_transcript` (signals that the Student stopped talking), `interruption`, `agent_response`, and `agent_chat_response_part` and `agent_response_correction` for live captions.
- **All seven client tools**, named exactly as in `src/contract.ts`. Turn on "Wait for response" for `set_goal`, `report_answer` and `mark_gap` only.

## Changing what Socrates says

`src/teaching/words.json` holds the system prompt and the teaching words for each step. The server reads it again at every **Start talking**. Edits take effect without a restart.
