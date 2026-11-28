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
| `src/dispatcher/` | The single entry point for every client-tool call. `index.ts` wires each tool to its handler; swap a route there when its real handler lands. Bad calls are logged and dropped, never thrown; a handler drops a call it cannot act on (a Gap on a missing node, an unknown Gap id) by throwing `DroppedCall`. A malformed reply-tool call goes back to the agent as an error asking it to call again; a `DroppedCall` with a note (a Gap on a missing node or edge) goes back as that plain note instead, so the agent carries on. `jr-handoff.ts` is the `?jr-handoff` switch for the silent Socrates Jr. spike (below). |
| `src/stage/stage-store.ts` | What the stage shows (Thought Bubble, Multiple Choice). Read it in React with `useStage()`. |
| `src/stage/hm-sound.ts` | `playHm()`: plays one of the "hm" sounds from `public/sfx/` with each Thought Bubble, never the same one twice in a row. |
| `src/fake-session/` | The recorded demo session (`fake-session.json`) and the player that replays it into the dispatcher. The player's header comment describes the event format. |
| `src/app/api/session/route.ts` | Session route: returns a signed ElevenLabs session URL plus the system prompt and first message. The API key stays on the server. |
| `src/voice/voice-bridge.ts` | Voice bridge over the ElevenLabs browser SDK: start, end, send a Student message, send contextual update; `useVoice()` for status, speaking and errors; output volume, audio timing, "Student stopped talking" and interruption events. Every client-tool call goes to the dispatcher. |
| `src/voice/silent-microphone.ts` | The silent stand-in microphone the bridge uses when the Student denies the real one, so Socrates still speaks. The one place that swaps `getUserMedia`, only while the session starts. |
| `src/voice/student-input.ts` | What the Student sends without speaking: `sendTypedLine(text)` (the text box), `pickMultipleChoice(option)` (sends "I pick B: <label>" and clears the Multiple Choice), and `sendContext(text)`, the contextual update helper for the stage UI: state the agent should know without replying. Each returns `false` when no session is connected. |
| `src/prompts/` | `system-prompt.md` and `first-message.md`, sent as session overrides. Read on every Start, so an edit changes the next session (placeholder text from #5 until Builder B's wording lands). |
| `public/sfx/` | The three "hm" sounds played with each Thought Bubble (see the README there). |
| `src/whiteboard/` | The diagram renderer. `model.ts` (`whiteboard`) keeps every Diagram by id and merges repeat `draw` calls; `layout.ts` places nodes with dagre (left to right, existing nodes kept in place where that looks clean), routes arrows around nodes and arranges Diagrams in newspaper columns (they stack down a column, and the next one starts a new column to the right when that lets the Diagrams show clearly larger on the Whiteboard's shape; a Diagram keeps its column, and the columns are chosen afresh only when the Whiteboard's shape changes a lot); `gaps.ts` places each Gap mark (red "?" and label, a green tick once closed) beside its node or edge in free space, closer to its target than to other nodes or with a leader line to it, again on every layout so it follows its target; `to-excalidraw.ts` turns the Whiteboard into Excalidraw elements with stable ids, and `revealGroupOf(id)` says which elements appear together; `look.ts` holds the colours and strokes (tutor drawings: dashed, Socrates blue; emphasis: a heavier stroke, an underline on a `text` node); `measure.ts` measures text in Excalidraw's font; `fit.ts` gives the Whiteboard's aspect ratio and zooms Excalidraw to fit every Diagram. |
| `src/pacing/` | What makes the session feel live. `reveal-queue.ts` sits between the converted Whiteboard and Excalidraw: new elements (by id) fade in one at a time, arrows only after both their shapes, changed ones update in place; while Socrates speaks each reveal lands on one of his word starts (audio timing), otherwise every 150 ms. `sketching.ts` decides when the sketching pencil shows: from "Student stopped talking" (spoken, typed or a Multiple Choice pick) until Socrates' first audio, and while the reveal queue is busy, with a 10 s safety timeout. |
| `src/components/` | The page: Whiteboard (Excalidraw, redrawn and zoomed to fit every Diagram on every change, with the sketching pencil in its corner; the pencil's look lives only in `SketchingPencil.module.css`), the live session and fake session buttons, the text box (`TextBox.tsx`: typed answers, for a Student without a microphone), and a debug line. |

## Live session setup

1. Copy `.env.local.example` to `.env.local` (gitignored) and fill in `ELEVENLABS_API_KEY` and `ELEVENLABS_AGENT_ID` (from #5, delivered privately). Restart the server.
2. Click **Start session** and allow the microphone. Without the variables, the page shows what is missing instead. If the microphone is denied, the page says so and the session reconnects with a silent stand-in microphone: type in the box under the Whiteboard, and Socrates still answers out loud.

The ElevenLabs agent needs these dashboard settings, or the session fails or loses features:

- **Security tab: authentication on**, no allowlist (the app connects with a signed URL).
- **Security tab: overrides for "System prompt" and "First message" enabled.** The app sends both from `src/prompts/` on every session; with the overrides off, the connection is refused.
- **Client events** on: `audio` (audio timing for draw-in pacing), `user_transcript` (the "Student stopped talking" signal), `interruption`, `agent_response`, plus `agent_chat_response_part` and `agent_response_correction` for live captions.
- **All seven client tools**, names exactly as in `src/contract.ts`, with "Wait for response" on for `set_goal`, `report_answer` and `mark_gap` only.

## Silent Socrates Jr. spike (5 of 5 live tries)

Checks that when a `report_answer` reply hands off to Socrates Jr., the agent stays silent and speaks only through a `jr_says` Thought Bubble. Needs the live session setup above and the "hm" files in `public/sfx/`.

1. Open `http://localhost:3000/?jr-handoff=1` and the browser console. The flag makes the stand-in Help Ladder answer every `report_answer` with a plain Socrates Jr. Move: the instruction asks for a `jr_says` call and says nothing about staying silent. Without the flag, nothing changes.
2. Click **Start session**, allow the microphone, and let Socrates greet you.
3. Answer his question with something short and checkable, e.g. "A token is a small piece of a word." (any answer works; the agent only has to judge it and call `report_answer`).
4. Watch the console, in this order:
   - `[dispatcher] report_answer -> help ladder (stand-in)` with `active_persona: "jr"` in the reply.
   - `[dispatcher] jr_says -> stage store` with a short line, then `[hm] playing /sfx/hm-N.mp3`. The Thought Bubble row of the debug line shows the text and you hear an "hm".
   - No `[voice] Socrates: ...` line and no Socrates audio between the `report_answer` and the `jr_says`.
5. A try passes only if all three hold. Say another answer to trigger the next try; reload the page between tries if the agent gets confused. Record pass or fail for 5 tries.
6. If any try fails (Socrates speaks, or no `jr_says` arrives), repeat steps 1 to 5 with `?jr-handoff=a`: fallback (a) from issue #7, where the instruction reads "Respond only with a jr_says call and say nothing".

If fallback (a) also fails, the next step is fallback (b) from issue #7: a server route that asks Claude for the Thought Bubble text. Note the outcome on issue #10, including which wording passed (tell Builder B if a fallback was used).
