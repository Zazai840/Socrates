# Socratic Whiteboard Tutor

**A voice tutor that teaches by asking, not telling, while a shared Whiteboard sketches your thinking as you explain it.**

Tell Socrates what you want to understand. He asks what you already know, draws your answer on the Whiteboard and flags each gap with a question mark. When you go wrong, he gives a bigger hint on each try until you get there. Then you prove you understand by teaching the idea to Socrates Jr., a curious child who only follows plain words.

![A finished session: the Goal card on the left, the Whiteboard diagrams in the middle, and Socrates speaking on the right](docs/images/session.png)

## Contents

- [Features](#features)
- [Quick start](#quick-start)
- [Usage](#usage)
- [Configuration](#configuration)
- [How it works](#how-it-works)
- [Project structure](#project-structure)
- [Development](#development)

## Features

- **Talk or type.** Speak to Socrates, or type whenever you like. If you block the microphone, he still answers out loud.
- **A Goal you agree on.** Socrates pins down your topic, who you want to explain it to and how deep to go. The Goal card fills in as you talk, then lists the Concepts ahead.
- **A Whiteboard that draws along.** Boxes and arrows appear in a hand-drawn style, in step with the speech. A question mark marks each Gap; a tick replaces it once you close the Gap.
- **The Help Ladder.** Each wrong answer earns a bigger hint: a Challenge ("Are you sure?"), then a Nudge with a sketch, then a Multiple Choice, then a Reveal.
- **Teach-back.** Once you have the answer, you explain it to Socrates Jr., who replies in Thought Bubbles with a small "hm".
- **A recorded demo.** A full session plays in about three minutes, with no API keys.

## Quick start

You need Node.js 20.9 or newer.

```sh
git clone https://github.com/Zazai840/build-circuit.git
cd build-circuit
npm install
npm run dev
```

Open <http://localhost:3000> and click **Play fake session** to watch the recorded demo. The demo needs no API keys.

To talk to Socrates yourself, set up an ElevenLabs agent (see [Configuration](#configuration)) and click **Start talking**.

## Usage

### A session, screen by screen

The screenshots below come from the recorded demo, in which the Student wants to explain to a friend how a large language model writes a reply.

**1. Start.** Click **Start talking** and allow the microphone, or click **Play fake session** to watch the demo.

<img src="docs/images/start.png" alt="Start screen asking 'What would you like to understand today?' with a Start talking button" width="720">

**2. Agree the Goal.** Say what you want to understand, for whom and how deeply, for example *"I want to explain photosynthesis to a ten-year-old, just the basics."* The Goal card fills in as Socrates hears each part, so the more you say up front, the fewer questions he asks.

<img src="docs/images/goal.png" alt="The Goal card reads 'Agreeing the goal' with topic, audience and depth filled in, and the Student's line captioned below" width="720">

**3. Explain, and watch the Whiteboard.** Socrates asks what you already know and draws your answer. A red question mark flags each Gap in it, and Socrates asks about the Gap.

<img src="docs/images/gap.png" alt="A diagram of 'Your question, LLM, Answer' with a red question mark asking 'What about a new word?'" width="720">

**4. Climb the Help Ladder.** If you're stuck, each try brings a bigger hint. On the third rung, options appear beside the tutors: click one, or say it.

<img src="docs/images/multiple-choice.png" alt="Socrates asks 'What does the model actually read?' with options A to D beside him" width="720">

**5. Teach it back.** Once you have the answer, Socrates Jr. steps forward and asks you to explain it simply. His questions appear in yellow Thought Bubbles, and the caption shows that Socrates is listening.

<img src="docs/images/teach-back.png" alt="Socrates Jr. asks in a yellow Thought Bubble 'Why can floor come up if mat is more likely?'" width="720">

**6. Finish.** Each Concept gets a tick on the Goal card as you finish it, and the Whiteboard keeps the whole picture you built (see the screenshot at the top).

### Controls

| Control | What it does |
|---|---|
| **Start talking** | Starts a live voice session with Socrates. |
| **Mute** / **Unmute** | Cuts your microphone off from Socrates without ending the session. |
| Text box and **Send** | Types to Socrates instead of speaking, with the microphone on or off. |
| **End** | Ends the session, or stops the demo. |
| **Play fake session** | Replays the recorded demo. |
| **Session details** | Opens a panel with the current step, the Active Persona, the last line, the Thought Bubble and the Multiple Choice. |
| **−** / **+** | Zooms the Whiteboard. You can also pan and zoom on the board itself. |

<img src="docs/images/session-details.png" alt="The Session details panel showing step, Active Persona, last line, Thought Bubble and Multiple Choice" width="720">

### URL options

| Option | Example | What it does |
|---|---|---|
| `speed` | `/?speed=10` | Plays the recorded demo ten times faster. |
| `jr-handoff` | `/?jr-handoff=1` | Runs the developer check for the Socrates Jr. handoff. See [Development](#development). |

## Configuration

A live session needs an [ElevenLabs Conversational AI](https://elevenlabs.io/conversational-ai) agent. The recorded demo needs none of this.

### Environment variables

Copy `.env.local.example` to `.env.local` (git ignores it), fill it in and restart `npm run dev`.

| Variable | Description |
|---|---|
| `ELEVENLABS_API_KEY` | Your ElevenLabs API key. It never leaves the server; the browser gets only a signed session URL. |
| `ELEVENLABS_AGENT_ID` | The ID of the ElevenLabs agent to talk to. |

If either is missing, clicking **Start talking** shows which one.

### ElevenLabs agent settings

Without these dashboard settings, the session fails or loses features:

- **Security tab: authentication on**, with no allowlist. The app connects with a signed URL.
- **Security tab: overrides for "System prompt" and "First message" on.** The app sends both from `src/teaching/words.json` at the start of every session, and ElevenLabs refuses the connection if the overrides are off.
- **Client events on:** `audio` (times the drawing to speech), `user_transcript` (signals that the Student stopped talking), `interruption`, `agent_response`, and `agent_chat_response_part` and `agent_response_correction` for live captions.
- **All seven client tools**, named exactly as in `src/contract.ts`, with "Wait for response" on for `set_goal`, `report_answer` and `mark_gap` only.

### Changing what Socrates says

`src/teaching/words.json` holds the system prompt and the teaching words for each step. The server rereads it at every **Start talking**, so edits take effect without a restart.

## How it works

```mermaid
flowchart LR
    S((Student)) -- voice or text --> A[ElevenLabs agent<br/>speaks as Socrates]
    A -- client-tool calls --> D[Dispatcher]
    D --> H[Help Ladder<br/>state machine]
    D --> W[Whiteboard<br/>layout and drawing]
    D --> T[Stage<br/>Goal card, Thought Bubbles,<br/>Multiple Choice]
    H -- next Move --> A
```

The voice agent decides **what** to say and draw; the app decides **how**. Two design decisions split the work:

- **The app steers the Help Ladder, not the prompt.** The agent judges each answer and reports it, and a state machine in the app picks the next step. The rungs always climb in order, and tests can check them without voice. See [ADR 0001](docs/adr/0001-app-steers-the-help-ladder.md).
- **One model describes diagrams; code lays them out.** The agent sends a short description of things, links and Gaps, and the app lays it out and draws it piece by piece. No second model means no extra lag. See [ADR 0002](docs/adr/0002-one-model-deterministic-diagrams.md).

[GLOSSARY.md](GLOSSARY.md) defines the project's terms: Student, Goal, Concept, Gap, Help Ladder, Teach-back and the rest.

## Project structure

| Path | What |
|---|---|
| `src/contract.ts` | The Contract: the seven client tools, `Diagram` and `Move`. The source of truth for every message between the agent and the app. |
| `src/dispatcher/` | The single entry point for every client-tool call; `index.ts` wires each tool to its handler. The dispatcher logs and drops bad calls rather than throwing. A handler drops a call it can't act on by throwing `DroppedCall`, and a malformed call goes back to the agent as an error asking it to try again. |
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

## Development

```sh
npm run dev         # start the dev server on http://localhost:3000
npm run typecheck   # check types
npm run build       # production build
npm start           # serve the production build
```

During a session, the browser console logs every client-tool call and where the dispatcher sent it, prefixed `[dispatcher]`.

### Checking the silent Socrates Jr. handoff

This check confirms that when a `report_answer` reply hands over to Socrates Jr., the agent stays silent and speaks only through a `jr_says` Thought Bubble. It needs the live session setup above.

1. Open `http://localhost:3000/?jr-handoff=1` and the browser console. The flag makes the Help Ladder answer every `report_answer` with a Socrates Jr. Move whose instruction reads "Respond only with a jr_says call and say nothing".
2. Click **Start talking**, allow the microphone and let Socrates greet you.
3. Answer his question with something short and checkable, for example "A token is a small piece of a word."
4. Watch the console for these, in order:
   - `[dispatcher] report_answer -> help ladder` with `active_persona: "jr"` in the reply.
   - `[dispatcher] jr_says -> stage store` with a short line, then `[hm] playing /sfx/hm-N.mp3`. The Thought Bubble appears and you hear an "hm".
   - No `[voice] Socrates: ...` line and no Socrates audio between the `report_answer` and the `jr_says`.
5. A try passes only if all three hold. Give another answer for the next try, and reload the page between tries if the agent gets confused. Record pass or fail for 5 tries.
6. If any try fails, repeat steps 1 to 5 with `?jr-handoff=a`, fallback (a) from issue #7.

If fallback (a) also fails, move to fallback (b) from issue #7: a server route that asks Claude for the Thought Bubble text. Record the outcome on issue #10.
